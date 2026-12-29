# Building the ZenitBrowser Android Tester APK

No precompiled `.apk` binary is generated inside the AI Studio web container because **Java JDK**, **Gradle**, and the **Android SDK** are not installed there. Use either option below to compile a real debug tester APK.

## Option 1 — Build Locally with Android Studio (Recommended)

1. Copy or clone the `ZenitBrowser/apps/android` folder onto your computer.
2. Open `ZenitBrowser/apps/android` in **Android Studio** (Ladybug or newer).
3. Wait for Gradle Sync to download AndroidX WebKit and Material dependencies.
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Find the tester APK at:
   ```text
   ZenitBrowser/apps/android/app/build/outputs/apk/debug/app-debug.apk
   ```
6. Install on a connected Android 10+ phone/emulator:
   ```bash
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```

## Option 2 — Build Automatically on GitHub Actions

Push this repository to GitHub. The included workflow `.github/workflows/build-android-apk.yml` runs automatically on Ubuntu with JDK 17 and Gradle, executes unit tests, compiles `app-debug.apk`, and uploads it as a downloadable workflow artifact named **`zenitbrowser-android-tester-apk`**.

## Option 3 — Local Gradle CLI

If you already have JDK 17 + Android SDK (`ANDROID_HOME`) + Gradle 8.9 installed:

```bash
cd ZenitBrowser/apps/android
gradle testDebugUnitTest assembleDebug
```

## Notes

- Target baseline: **Android 10 (API 29)** through **Android 15 (API 35)**.
- The APK intentionally does **not** bundle Chromium; it displays the device's installed **Android System WebView** package and version in the top strip.
