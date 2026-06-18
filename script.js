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
  completed: Number(localStorage.getItem("pomodoroCompleted") || 0),
  round: Number(localStorage.getItem("pomodoroRound") || 1),
  timerId: null,
  lastTick: null,
};

const els = {
  timeDisplay: document.querySelector("#timeDisplay"),
  modeLabel: document.querySelector("#modeLabel"),
  roundDisplay: document.querySelector("#roundDisplay"),
  statusText: document.querySelector("#statusText"),
  completedCount: document.querySelector("#completedCount"),
  nextMode: document.querySelector("#nextMode"),
  startPauseBtn: document.querySelector("#startPauseBtn"),
  resetBtn: document.querySelector("#resetBtn"),
  skipBtn: document.querySelector("#skipBtn"),
  progress: document.querySelector(".ring-progress"),
  tabs: [...document.querySelectorAll(".mode-tab")],
  settings: document.querySelector("#settingsForm"),
  focusInput: document.querySelector("#focusInput"),
  shortInput: document.querySelector("#shortInput"),
  longInput: document.querySelector("#longInput"),
  longEveryInput: document.querySelector("#longEveryInput"),
  autoStartInput: document.querySelector("#autoStartInput"),
  soundInput: document.querySelector("#soundInput"),
  installBtn: document.querySelector("#installBtn"),
};

const circumference = 2 * Math.PI * 112;
let installPrompt = null;
els.progress.style.strokeDasharray = `${circumference}`;

function getMinutes(mode) {
  const input = document.querySelector(`#${modes[mode].inputId}`);
  return Math.max(1, Math.min(Number(input.max), Number(input.value) || 1));
}

function setMode(mode, preserveRunning = false) {
  state.mode = mode;
  state.total = getMinutes(mode) * 60;
  state.remaining = state.total;
  state.lastTick = Date.now();
  if (!preserveRunning) stopTimer();
  render();
}

function render() {
  const minutes = Math.floor(state.remaining / 60).toString().padStart(2, "0");
  const seconds = Math.floor(state.remaining % 60).toString().padStart(2, "0");
  const elapsedRatio = state.total === 0 ? 0 : 1 - state.remaining / state.total;

  els.timeDisplay.textContent = `${minutes}:${seconds}`;
  els.modeLabel.textContent = modes[state.mode].label;
  els.completedCount.textContent = state.completed;
  els.roundDisplay.textContent = `第 ${state.round} 顆番茄`;
  els.nextMode.textContent = getNextModeLabel();
  setStartButtonState();
  els.progress.style.strokeDashoffset = `${circumference * elapsedRatio}`;

  els.tabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.mode === state.mode);
  });

  document.body.classList.toggle("break-mode", state.mode === "short");
  document.body.classList.toggle("long-mode", state.mode === "long");

  if (state.running) {
    els.statusText.textContent = state.mode === "focus" ? "正在專注，先讓世界等一下" : "休息中，呼吸一下";
  } else {
    els.statusText.textContent = state.remaining === state.total ? "準備開始一段專注時間" : "已暫停";
  }

  document.title = `${minutes}:${seconds} - ${modes[state.mode].label} | 小番茄時鐘`;
  persistSettings();
}

function setStartButtonState() {
  const icon = els.startPauseBtn.querySelector(".button-icon");
  const label = els.startPauseBtn.querySelector("span:last-child");
  if (icon) icon.textContent = state.running ? "Ⅱ" : "▶";
  if (label) label.textContent = state.running ? "暫停" : "開始";
}

function getNextMode() {
  if (state.mode !== "focus") return "focus";
  return state.round % Number(els.longEveryInput.value) === 0 ? "long" : "short";
}

function getNextModeLabel() {
  return modes[getNextMode()].label;
}

function startTimer() {
  if (state.running) return;
  state.running = true;
  state.lastTick = Date.now();
  state.timerId = window.setInterval(tick, 250);
  render();
}

function stopTimer() {
  state.running = false;
  window.clearInterval(state.timerId);
  state.timerId = null;
  render();
}

function tick() {
  const now = Date.now();
  const diff = Math.floor((now - state.lastTick) / 1000);
  if (diff < 1) return;

  state.remaining = Math.max(0, state.remaining - diff);
  state.lastTick = now;
  if (state.remaining === 0) completeMode();
  render();
}

function completeMode() {
  const completedMode = state.mode;
  const nextMode = completedMode === "focus" ? getNextMode() : "focus";
  stopTimer();
  playChime();

  if (completedMode === "focus") {
    state.completed += 1;
    state.round += 1;
    localStorage.setItem("pomodoroCompleted", String(state.completed));
    localStorage.setItem("pomodoroRound", String(state.round));
  }

  setMode(nextMode, Boolean(els.autoStartInput.checked));
  if (els.autoStartInput.checked) startTimer();
}

function resetCurrent() {
  setMode(state.mode);
}

function skipCurrent() {
  completeMode();
}

function playChime() {
  if (!els.soundInput.checked) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  const ctx = new AudioContext();
  const notes = [660, 880, 990];
  notes.forEach((frequency, index) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + index * 0.12;
    osc.frequency.value = frequency;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.16);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.18);
  });
}

function persistSettings() {
  const settings = {
    focus: els.focusInput.value,
    short: els.shortInput.value,
    long: els.longInput.value,
    longEvery: els.longEveryInput.value,
    autoStart: els.autoStartInput.checked,
    sound: els.soundInput.checked,
  };
  localStorage.setItem("pomodoroSettings", JSON.stringify(settings));
}

function restoreSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem("pomodoroSettings") || "{}");
    if (settings.focus) els.focusInput.value = settings.focus;
    if (settings.short) els.shortInput.value = settings.short;
    if (settings.long) els.longInput.value = settings.long;
    if (settings.longEvery) els.longEveryInput.value = settings.longEvery;
    if (typeof settings.autoStart === "boolean") els.autoStartInput.checked = settings.autoStart;
    if (typeof settings.sound === "boolean") els.soundInput.checked = settings.sound;
  } catch {
    localStorage.removeItem("pomodoroSettings");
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
els.installBtn.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  els.installBtn.hidden = true;
});

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => setMode(tab.dataset.mode));
});

els.settings.addEventListener("input", () => {
  if (!state.running) setMode(state.mode);
  render();
});

restoreSettings();
registerServiceWorker();
setMode("focus");
