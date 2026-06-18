const STORAGE_KEY = "yellowPomodoroState";
const FOCUS_COMPLETE_AUDIO = "assets/focus-complete-music.mp3";

const modes = {
  focus: { label: "專注", inputId: "focusInput", nextText: "短休息" },
  short: { label: "短休息", inputId: "shortInput", nextText: "專注" },
  long: { label: "長休息", inputId: "longInput", nextText: "專注" },
};

const state = {
  mode: "focus",
  running: false,
  remaining: 25 * 60,
  total: 25 * 60,
  completed: 0,
  round: 1,
  timerId: null,
  lastTick: Date.now(),
};

const els = {
  statusText: document.querySelector("#statusText"),
  completedCount: document.querySelector("#completedCount"),
  nextMode: document.querySelector("#nextMode"),
  modeLabel: document.querySelector("#modeLabel"),
  timeDisplay: document.querySelector("#timeDisplay"),
  roundDisplay: document.querySelector("#roundDisplay"),
  startPauseBtn: document.querySelector("#startPauseBtn"),
  resetBtn: document.querySelector("#resetBtn"),
  skipBtn: document.querySelector("#skipBtn"),
  progress: document.querySelector(".ring-progress"),
  tabs: [...document.querySelectorAll(".mode-tab")],
  settingsForm: document.querySelector("#settingsForm"),
  focusInput: document.querySelector("#focusInput"),
  shortInput: document.querySelector("#shortInput"),
  longInput: document.querySelector("#longInput"),
  longEveryInput: document.querySelector("#longEveryInput"),
  autoStartInput: document.querySelector("#autoStartInput"),
  soundInput: document.querySelector("#soundInput"),
  installBtn: document.querySelector("#installBtn"),
};

const radius = 128;
const circumference = 2 * Math.PI * radius;
let installPrompt = null;
let focusCompleteAudio = null;
els.progress.style.strokeDasharray = `${circumference}`;

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, number));
}

function getMinutes(mode) {
  const input = document.querySelector(`#${modes[mode].inputId}`);
  return clampNumber(input.value, Number(input.min), Number(input.max), Number(input.defaultValue));
}

function getLongEvery() {
  return clampNumber(els.longEveryInput.value, 2, 12, 4);
}

function getNextMode() {
  if (state.mode !== "focus") return "focus";
  return state.round % getLongEvery() === 0 ? "long" : "short";
}

function getNextModeLabel() {
  return modes[getNextMode()].label;
}

function setMode(mode, keepRunning = false) {
  state.mode = mode;
  state.total = getMinutes(mode) * 60;
  state.remaining = state.total;
  state.lastTick = Date.now();
  if (!keepRunning) stopTimer(false);
  render();
}

function render() {
  const minutes = Math.floor(state.remaining / 60).toString().padStart(2, "0");
  const seconds = Math.floor(state.remaining % 60).toString().padStart(2, "0");
  const elapsedRatio = state.total ? 1 - state.remaining / state.total : 0;

  els.timeDisplay.textContent = `${minutes}:${seconds}`;
  els.modeLabel.textContent = modes[state.mode].label;
  els.completedCount.textContent = String(state.completed);
  els.roundDisplay.textContent = `第 ${state.round} 顆黃色番茄`;
  els.nextMode.textContent = getNextModeLabel();
  els.progress.style.strokeDashoffset = `${circumference * elapsedRatio}`;

  els.tabs.forEach((tab) => {
    const selected = tab.dataset.mode === state.mode;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
  });

  document.body.classList.toggle("short-mode", state.mode === "short");
  document.body.classList.toggle("long-mode", state.mode === "long");

  if (state.running) {
    els.statusText.textContent = state.mode === "focus" ? "正在專注，保持明亮" : "休息一下，慢慢呼吸";
  } else {
    els.statusText.textContent = state.remaining === state.total ? "準備開始專注" : "已暫停";
  }

  updateStartButton();
  persistState();
  document.title = `${minutes}:${seconds} - ${modes[state.mode].label} | 黃色番茄時鐘`;
}

function updateStartButton() {
  const icon = els.startPauseBtn.querySelector("svg");
  const label = els.startPauseBtn.querySelector("span:last-child");
  if (state.running) {
    icon.innerHTML = '<path d="M8 5h3v14H8z" /><path d="M13 5h3v14h-3z" />';
    label.textContent = "暫停";
  } else {
    icon.innerHTML = '<path d="M8 5v14l11-7z" />';
    label.textContent = "開始";
  }
}

function startTimer() {
  if (state.running) return;
  prepareFocusMusic();
  state.running = true;
  state.lastTick = Date.now();
  state.timerId = window.setInterval(tick, 250);
  render();
}

function stopTimer(shouldRender = true) {
  state.running = false;
  window.clearInterval(state.timerId);
  state.timerId = null;
  if (shouldRender) render();
}

function tick() {
  const now = Date.now();
  const diff = Math.floor((now - state.lastTick) / 1000);
  if (diff < 1) return;

  state.remaining = Math.max(0, state.remaining - diff);
  state.lastTick = now;
  if (state.remaining === 0) {
    completeMode();
    return;
  }
  render();
}

function completeMode() {
  const completedMode = state.mode;
  const nextMode = completedMode === "focus" ? getNextMode() : "focus";
  stopTimer(false);
  playCompletionSound(completedMode);

  if (completedMode === "focus") {
    state.completed += 1;
    state.round += 1;
  }

  setMode(nextMode, els.autoStartInput.checked);
  if (els.autoStartInput.checked) startTimer();
}

function resetCurrent() {
  setMode(state.mode);
}

function skipCurrent() {
  completeMode();
}

function prepareFocusMusic() {
  if (focusCompleteAudio) return focusCompleteAudio;
  focusCompleteAudio = new Audio(FOCUS_COMPLETE_AUDIO);
  focusCompleteAudio.preload = "auto";
  focusCompleteAudio.volume = 0.76;
  return focusCompleteAudio;
}

function playCompletionSound(completedMode) {
  if (!els.soundInput.checked) return;
  if (completedMode === "focus") {
    const audio = prepareFocusMusic();
    audio.currentTime = 0;
    audio.play().catch(() => playChime());
    return;
  }

  playChime();
}

function playChime() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  const ctx = new AudioContext();
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((frequency, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + index * 0.11;
    osc.frequency.value = frequency;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.17);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.18);
  });
}

function persistState() {
  const payload = {
    completed: state.completed,
    round: state.round,
    settings: {
      focus: els.focusInput.value,
      short: els.shortInput.value,
      long: els.longInput.value,
      longEvery: els.longEveryInput.value,
      autoStart: els.autoStartInput.checked,
      sound: els.soundInput.checked,
    },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function restoreState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    state.completed = clampNumber(saved.completed, 0, 9999, 0);
    state.round = clampNumber(saved.round, 1, 9999, 1);
    if (saved.settings) {
      if (saved.settings.focus) els.focusInput.value = saved.settings.focus;
      if (saved.settings.short) els.shortInput.value = saved.settings.short;
      if (saved.settings.long) els.longInput.value = saved.settings.long;
      if (saved.settings.longEvery) els.longEveryInput.value = saved.settings.longEvery;
      if (typeof saved.settings.autoStart === "boolean") els.autoStartInput.checked = saved.settings.autoStart;
      if (typeof saved.settings.sound === "boolean") els.soundInput.checked = saved.settings.sound;
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  els.installBtn.hidden = false;
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  els.installBtn.hidden = true;
});

els.startPauseBtn.addEventListener("click", () => {
  state.running ? stopTimer() : startTimer();
});

els.resetBtn.addEventListener("click", resetCurrent);
els.skipBtn.addEventListener("click", skipCurrent);

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

els.settingsForm.addEventListener("input", () => {
  if (!state.running) setMode(state.mode);
  render();
});

els.autoStartInput.addEventListener("change", render);
els.soundInput.addEventListener("change", render);

els.installBtn.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  els.installBtn.hidden = true;
});

restoreState();
registerServiceWorker();
setMode("focus");
