# ZenitBrowser

> **One Browser Shell. Zero Bundled Rendering Engines.**

ZenitBrowser is a lightweight, modular, cross-platform browser shell and framework written in Rust. Instead of bundling Chromium, Blink, Gecko, or a private WebKit build, ZenitBrowser consumes the native rendering runtime already installed on the host operating system through a capability-based Vendor Abstraction Layer (VAL).

## Layered Architecture

1. **Zenit Shell** (`apps/*`) — Browser UI: tabs, address bar, navigation, settings, bookmarks, history, downloads, customization.
2. **Zenit Core** (`crates/zenit-core`) — Shared Rust logic: tab/session state, navigation lifecycle, events, runtime coordination.
3. **Vendor Abstraction Layer** (`crates/zenit-vendor-api`) — Versioned `BrowserVendor` trait, capability flags, zero platform leakage.
4. **Native Rendering Adapter** (`vendors/*`) — Platform-specific bridges using system runtimes only.
5. **Operating System Runtime** — Android System WebView, Linux WebKitGTK, Windows Edge WebView2, macOS/iOS WKWebView.

## Repository Layout

```text
ZenitBrowser/
├── crates/
│   ├── zenit-core/
│   ├── zenit-vendor-api/
│   ├── zenit-runtime-detector/
│   ├── zenit-security/
│   ├── zenit-storage/
│   └── zenit-download/
├── vendors/
│   ├── android-webview/
│   ├── webkitgtk/
│   ├── webview2/
│   ├── wkwebview/
│   └── gecko/
├── apps/
│   ├── android/
│   ├── linux/
│   ├── windows/
│   ├── macos/
│   └── ios/
├── shared/
│   ├── assets/
│   ├── themes/
│   └── configuration/
├── tests/
│   ├── core/
│   ├── vendors/
│   ├── security/
│   └── integration/
├── docs/
├── Cargo.toml
├── README.md
└── LICENSE
```

## Current Phase Status

- **Phase 1 (Implemented — Source Complete)**: Repository layout, Cargo workspace, `zenit-vendor-api` v1, `zenit-runtime-detector`, `zenit-security`, `zenit-storage` (SQLite schema v1), `zenit-download`, and Linux WebKitGTK adapter prototype source.
- **Phase 2 (Implemented — Prototype Source & Web Shell)**: Shared browser core coordinator, tab/session management, bookmarks, history, downloads, navigation, and Linux GTK4 + WebKitGTK shell prototype (`apps/linux`).
- **Phase 3–5 (Interface Specs & Scaffolds Only)**: Android WebView, Windows WebView2, macOS/iOS WKWebView, and GeckoView are intentionally **not** marked supported and contain no fake adapters.
- **Phase 6 (Pending)**: Security hardening audit, crash recovery testing, memory profiling, and hardware runtime compatibility testing.

## Engineering Rules

1. Never bundle Chromium, Blink, Gecko, or WebKit.
2. Never silently download or install a rendering engine.
3. Always prefer host OS-provided rendering runtimes.
4. Keep `zenit-core` 100% independent of platform-specific WebView APIs.
5. Do not claim a platform is supported until its adapter passes real integration tests.

## Quick Start (Linux with Rust + GTK4 + WebKitGTK)

See [docs/BUILD.md](docs/BUILD.md) and [docs/INSTALL.md](docs/INSTALL.md).

```bash
cargo test --workspace --exclude zenit-vendor-webkitgtk --exclude zenit-app-linux
# With GTK4 and libwebkitgtk-6.0/4.1 installed:
cargo run -p zenit-app-linux
```

## License

Apache License 2.0 — see [LICENSE](LICENSE).
