# Windows Shell (Phase 4 — Edge WebView2 Specification)

Targets **Windows 10** and **Windows 11** using the system-installed **Microsoft Edge WebView2 Evergreen Runtime**.

## Integration Checklist
- Detect runtime version via `GetAvailableCoreWebView2BrowserVersionString()`.
- If missing, exit cleanly and display: `winget install Microsoft.EdgeWebView2Runtime`.
- Create isolated `CoreWebView2Environment` with `IsInPrivateModeEnabled = true` for private tabs.
- Never bundle Chromium or the Fixed Version WebView2 runtime inside the installer.
- Status: **Specification only** (not yet compiled or integration-tested on Windows).
