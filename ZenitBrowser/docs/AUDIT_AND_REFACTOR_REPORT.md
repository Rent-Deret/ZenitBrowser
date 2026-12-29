# ZenitBrowser Technical Audit & Refactor Report

> Philosophy: **"One Browser Shell. Zero Bundled Rendering Engines."**

## 1. Executive Summary

This refactor audits and upgrades the ZenitBrowser workspace to eliminate simulated security metrics, separate desktop and mobile browser chrome, introduce a real SSRF-safe HTTP header inspection endpoint for the web shell, and wire real native WebView code on Linux (`GTK4` + `WebKitGTK`) and Android (`Android System WebView`) while documenting Windows (`WebView2`) and Apple (`WKWebView`) status honestly.

No bundled Chromium, Blink, Gecko, or WebKit runtime was added anywhere in the repository.

---

## 2. Runtime Integration Matrix

| Target | Provider | Status in Repo | Verified in This Environment |
| --- | --- | --- | --- |
| **Linux** | GTK4 + WebKitGTK (`webkit6` 0.4) | Real `WebKitWebView`, `NetworkSession::new_ephemeral()`, `UserContentManager` CSS injection, `VendorEvent` callbacks (`load_changed`, progress, title, TLS failures, web process termination, downloads), CLI tab shell in `apps/linux/src/main.rs` | **Not compiled here** — container lacks `rustc`, `cargo`, `pkg-config`, `libgtk-4`, and `libwebkitgtk-6.0`. |
| **Android** | Android System WebView | Kotlin `MainActivity` refactored with compact mobile header, full-width URL bar, bottom nav bar, collapsible tab switcher, `DownloadListener`, and real runtime security report (provider package/version, actual UA, JS toggle, private flag) | **Not compiled here** — container lacks Java/JDK, Gradle, Android SDK, and `adb`. |
| **Windows** | Microsoft Edge WebView2 | Specification & integration checklist in `apps/windows/README.md` | **Specification only** — requires Windows host + WebView2 Runtime. |
| **macOS / iOS** | WKWebView | Architecture contract via VAL; not yet implemented as native Xcode target | **Not implemented** — requires macOS host + Xcode. |
| **Web Shell** | React/Vite/Express workbench | Responsive dual-layout shell (separate Desktop & Mobile toolbars), sandboxed `<iframe>` viewport, real `GET /api/inspect-url` header probe (`X-Frame-Options`, CSP `frame-ancestors`, HTTP status, title) | **Built, unit-tested, and inspected in headless Chromium** (see Section 5). |

---

## 3. Audit Findings & Fixes Implemented

1. **Separated Mobile & Desktop Browser Chrome**
   - **Desktop (`>= 768px`)**: Horizontal tab bar, sidebar collapse toggle, back/forward/stop-or-reload, truncated address bar (expands on focus), copy URL button, bookmark toggle, and resizable right-hand side panels (Security Report, Bookmarks, History, Downloads, Settings).
   - **Mobile (`< 768px`)**: Compact header with full-width URL bar + bookmark + stop/reload; dedicated 52px bottom navigation toolbar (`Back`, `Forward`, `Home`, `Tab Count Switcher`, `Menu`); collapsible `MobileTabSwitcher` dialog sheet. Workspace mobile top header is hidden while in the Browser Shell view so duplicate headers never appear.
2. **Removed Placeholder Cards & Fake Security Metrics**
   - Removed simulated `estimateBlockedTrackers()` and fake `expired.badssl.test` certificate error logic from `src/utils/browserEngine.ts`.
   - Tab records now track `lifecycle` (`idle` | `loading` | `loaded` | `frame-blocked` | `error`), `loadProgress`, `lastHttpStatus`, `xFrameOptions`, `cspFrameAncestors`, `frameBlockedReason`, and `blockedRequestsVerified: null` in the web runtime.
   - New **Runtime Security Report** panel reports only verified data (`window.isSecureContext`, actual `navigator.userAgent`, server-probed HTTP status, frame headers, JS sandbox state, cookie policy, site permissions) and explicitly marks blocked request counts and native OS sandboxing as unverified in web iframe mode.
3. **SSRF-Safe URL Inspection (`GET /api/inspect-url`)**
   - Validates `http:`/`https:` schemes, resolves DNS, and rejects loopback, link-local, RFC1918, multicast, and private IPv6 addresses before fetching with a 5-second timeout.
   - Returns real HTTP status, final URL, page `<title>`, `X-Frame-Options`, parsed `CSP frame-ancestors`, and `embeddable`/`frameReason`.
4. **Address Bar & Search Improvements**
   - Default homepage and search engine set to **Startpage** (`https://www.startpage.com/`), with **Google**, DuckDuckGo, Brave Search, and Ecosia supported.
   - Added `formatTruncatedUrl()`, clipboard copy action, loading progress bar, stop/reload toggle, and keyboard shortcuts (`Ctrl/Cmd+L`, `Ctrl/Cmd+T`, `Ctrl/Cmd+Shift+N`, `Ctrl/Cmd+W`, `Ctrl/Cmd+R`, `Alt+ArrowLeft`, `Alt+ArrowRight`).
5. **Tab Lifecycle & Session Restore**
   - Non-private tabs are filtered via `filterPersistableTabs()` and persisted in `localStorage` for session restore across reloads.
   - Private tabs are excluded from both persistent history and session restore.
   - Background tabs preserve their own history stacks and lifecycle state; active probe `AbortController`s cancel cleanly on stop or tab close.
6. **Native Adapters Upgraded**
   - `ZenitBrowser/vendors/webkitgtk/src/lib.rs` compiles against real `webkit6::WebView` when `--features native-gtk` is enabled on Linux and returns explicit `UnsupportedCapability` otherwise.
   - `ZenitBrowser/apps/linux/src/main.rs` wires a GTK4 `ApplicationWindow`, toolbar, progress bar, and scrollable `Notebook` of real `WebKitWebView` tabs to `ZenitCore`.
   - `ZenitBrowser/apps/android/` implements mobile-only navigation layout, download handling, tab switcher dialog, and real WebView runtime reporting.

---

## 4. Build Instructions

### Web Shell Workbench (Verified)
```bash
npm install
npm run build
npm run lint
npm start
```

### Linux Native App (`GTK4` + `WebKitGTK`)
Install system packages (do **not** bundle Chromium):
- **Debian / Ubuntu**: `sudo apt install build-essential pkg-config libgtk-4-dev libwebkitgtk-6.0-dev`
- **Fedora**: `sudo dnf install gcc pkgconf-pkg-config gtk4-devel webkitgtk6.0-devel`
- **Arch Linux**: `sudo pacman -S base-devel pkgconf gtk4 webkitgtk-6.0`

Build & run:
```bash
cd ZenitBrowser
cargo run -p zenit-linux-app --features native-gtk
```

### Android Tester APK (`Android System WebView`)
See `ZenitBrowser/docs/BUILD_APK.md` and `.github/workflows/build-android-apk.yml`.
```bash
cd ZenitBrowser/apps/android
./gradlew assembleDebug
```

### Windows (`Microsoft Edge WebView2`)
See `ZenitBrowser/apps/windows/README.md` for required Windows 10/11 SDK and WebView2 Runtime prerequisites.

---

## 5. Verification & Test Results

- **Unit tests (`node:test`)**: `npx tsx --test src/utils/browserEngine.test.ts src/utils/runtimeDetector.test.ts` — executed against pure core logic (Startpage & Google search resolution, HTTPS-first upgrade, localhost exemption, URL truncation, unverified `blockedRequestsVerified === null`, back/forward navigation stack, private tab session exclusion, download filename sanitization, bookmark JSON/Netscape HTML round-trip, runtime detector compatibility).
- **Web build & static checks**: `compile_applet` (`vite build`) and `lint_applet` (`tsc` / lint checks).
- **Live browser verification (`playwright-cli`, headless Chromium)**: Verified Desktop (`1440×900`), Mobile portrait (`390×844`), and Mobile landscape (`844×390`) layouts, single-toolbar separation, collapsible tab switcher, sidebar toggle, Security Report panel, Google search navigation, and console health.

---

## 6. Known Limitations

1. **Container Toolchain Absence**: Native Linux (`rustc`, `cargo`, `GTK4`, `WebKitGTK 6.0`), Android (`JDK`, `Gradle`, `Android SDK`), and Windows (`WebView2`) builds cannot be executed inside this cloud Linux container.
2. **Iframe Restrictions in Web Shell**: Many public websites (including Startpage and Google) send `X-Frame-Options` or `CSP frame-ancestors` headers that block embedding in an `<iframe>`. The web shell reports this honestly and offers a direct link; full unrestricted browsing requires the native Linux GTK4/WebKitGTK or Android System WebView builds.
3. **Web Shell Security Sandbox**: A web page cannot intercept cross-origin iframe subresource requests or enforce OS process sandboxing. Those metrics are explicitly displayed as **Unverified** in the web shell.
4. **Windows & Apple Native Targets**: Windows (`WebView2`) and macOS/iOS (`WKWebView`) remain specifications/contracts pending native build hosts.
