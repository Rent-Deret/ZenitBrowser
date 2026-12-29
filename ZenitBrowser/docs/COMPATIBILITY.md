# Platform Compatibility Matrix

Status is reported conservatively. No platform is marked **Supported** until its native adapter passes real hardware/runtime integration tests.

| Platform | Vendor Adapter | Host Runtime | Minimum Version | Phase | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Linux (Wayland / X11) | `vendors/webkitgtk` | System WebKitGTK 6.0 / 4.1 | 2.40.0 / ABI 6.0 | Phase 1–2 | Prototype Source (Unverified without GTK4/Rust host) |
| Android | `apps/android` + `vendors/android-webview` | Android System WebView | Android 10 (API 29) | Phase 3 | Tester Source (Uncompiled — needs Android SDK / CI) |
| Windows 10 / 11 | `vendors/webview2` | Edge WebView2 Evergreen | 110.0.0 | Phase 4 | Planned (Interface Spec Only) |
| macOS | `vendors/wkwebview` | Apple WKWebView | macOS 13.0 | Phase 5 | Planned (Interface Spec Only) |
| iOS | `vendors/wkwebview` | Apple WKWebView | iOS 16.0 | Phase 5 | Planned (Interface Spec Only) |
| Cross-Platform (Future) | `vendors/gecko` | GeckoView / Gecko | TBD | Future | Extensibility Slot Only |

## Known Limitations

- Wayland vs. X11 runtime capabilities depend on host environment variables (`WAYLAND_DISPLAY`, `DISPLAY`).
- Content blocking rule fidelity varies between WebKitGTK `UserContentFilter`, Edge WebView2 `WebResourceRequested`, Android `shouldInterceptRequest`, and WKWebView `WKContentRuleList`.
