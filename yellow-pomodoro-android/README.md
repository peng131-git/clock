# 黃色番茄時鐘 Android App

這是一個獨立 Android WebView 包裝專案，會載入本 repo 的黃色番茄鐘靜態 app：

`app/src/main/assets/yellow-pomodoro-app/index.html`

## 功能

- 離線載入黃色番茄時鐘
- 啟用 JavaScript 與 localStorage
- 專注時間結束時可播放內建 MP3 音樂
- 保持螢幕開啟，適合實際計時

## 用 Android Studio 打包

1. 安裝 Android Studio。
2. 使用 Android Studio 開啟 `yellow-pomodoro-android` 資料夾。
3. 等 Gradle sync 完成。
4. 選擇 `Build > Build Bundle(s) / APK(s) > Build APK(s)`。
5. APK 會輸出到 `app/build/outputs/apk/debug/`。

## 命令列打包

如果已安裝 Android SDK 與 Gradle：

```bash
cd yellow-pomodoro-android
gradle assembleDebug
```

## 更新網頁內容

如果 `yellow-pomodoro-app/` 有更新，重新複製到 Android assets：

```bash
rm -rf yellow-pomodoro-android/app/src/main/assets/yellow-pomodoro-app
cp -R yellow-pomodoro-app yellow-pomodoro-android/app/src/main/assets/yellow-pomodoro-app
```
