//! Android System WebView Adapter — Phase 3 Specification (Not Yet Implemented).
//!
//! Deliberately contains no fake or mock `BrowserVendor` implementation.
//! Planned architecture:
//! - Kotlin native shell hosts `android.webkit.WebView` from the OS provider.
//! - Rust `zenit-core` communicates through a strict JNI bridge.
//! - Chromium is NEVER bundled into the APK.

pub const STATUS: &str = "TESTER_PROJECT_READY_UNCOMPILED";
pub const REQUIRED_RUNTIME: &str = "Android System WebView (API 29+)";
