# Android Shell — Tester Build (Phase 3 Prototype)

Uses **Android System WebView** installed on the device (`WebViewCompat.getCurrentWebViewPackage`). Never bundles Chromium, Blink, or Gecko.

## Features Included in Tester Project

- Multi-tab browsing and tab switcher dialog
- Private tab mode (`LOAD_NO_CACHE`, DOM storage disabled, history cleared on finish & close)
- HTTPS-first URL resolution (`ZenitUrlPolicy.kt`) and untrusted TLS certificate blocking
- Tracker domain blocking via `shouldInterceptRequest`
- Mobile / Desktop User-Agent toggle
- JavaScript enable / disable toggle
- Safe Browsing enabled when supported by the system WebView provider
- One-tap Clear Data (cache, history, cookies)

## Build the Tester APK

See [../../docs/BUILD_APK.md](../../docs/BUILD_APK.md) for:
1. Local build with Android Studio or Gradle (`assembleDebug`)
2. Automated cloud APK build via `.github/workflows/build-android-apk.yml`

Note: No precompiled `.apk` is committed because JDK 17 and Android SDK are not present in the generator environment.
