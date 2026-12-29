# Installing Host Rendering Runtimes

ZenitBrowser never silently downloads or bundles Chromium, Blink, Gecko, or WebKit. Install your operating system's native runtime if `zenit-runtime-detector` reports missing dependencies.

## Linux (WebKitGTK)

- **Debian / Ubuntu**:
  ```bash
  sudo apt update && sudo apt install libgtk-4-dev libwebkitgtk-6.0-dev
  ```
- **Fedora**:
  ```bash
  sudo dnf install gtk4-devel webkitgtk6.0-devel
  ```
- **Arch Linux**:
  ```bash
  sudo pacman -S gtk4 webkitgtk-6.0
  ```

## Windows (Edge WebView2)

```powershell
winget install Microsoft.EdgeWebView2Runtime
```

## Android (System WebView)

Update **Android System WebView** from Google Play or your AOSP system provider (Android 10 / API 29+ recommended).

## macOS & iOS (WKWebView)

`WKWebView` ships natively with macOS 13+ and iOS 16+. For local macOS builds, install Xcode Command Line Tools:

```bash
xcode-select --install
```
