# ZenitBrowser Architecture

> **One Browser Shell. Zero Bundled Rendering Engines.**

## 5-Layer Architecture

1. **Zenit Shell** (`apps/*`)
   - Renders tabs, omnibox/address bar, navigation buttons, bookmarks, history, downloads, settings, and customization surfaces.
2. **Zenit Core** (`crates/zenit-core`)
   - Platform-independent Rust coordinator managing tab lifecycles, session persistence, search engines, closed-tab restoration, private session isolation, and event dispatch.
3. **Vendor Abstraction Layer** (`crates/zenit-vendor-api`, v1.0.0)
   - Defines the `BrowserVendor` async trait and `VendorCapabilities`.
   - Zero platform-specific types may cross this boundary.
4. **Native Rendering Adapter** (`vendors/*`)
   - Translates VAL calls to OS-native WebView APIs (`webkitgtk`, `android-webview`, `webview2`, `wkwebview`, future `gecko`).
5. **Operating System Runtime**
   - Dynamically bound system runtime already installed on the host device.

## Capability Negotiation

ZenitBrowser never selects a rendering engine based solely on the OS name. `zenit-runtime-detector` probes installed runtimes, verifies version floors and baseline security requirements (`hardware_sandboxing`, `private_ephemeral_contexts`, `cookie_management`, `cache_clearing`), scores verified capabilities, and produces actionable installation commands if no compatible runtime is present.

## Security Guarantees

- Native WebView sandboxing is never disabled to simplify integration.
- Private sessions run in ephemeral contexts (`NetworkSession::new_ephemeral` + SQLite in-memory database) and never record history or closed-tab snapshots.
- Unrestricted native APIs are never exposed to website JavaScript.
- Downloads are sanitized against directory traversal and flagged for high-risk executable extensions.
