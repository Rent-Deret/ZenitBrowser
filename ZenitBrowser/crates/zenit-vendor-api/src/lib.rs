//! ZenitBrowser Vendor Abstraction Layer (VAL) — API v1.
//!
//! # Responsibility
//! Defines the standardized, platform-independent contract between `zenit-core`
//! and host OS rendering adapters (`webkitgtk`, `android-webview`, `webview2`,
//! `wkwebview`, and future `gecko` adapters).
//!
//! # Design Invariants
//! - Zero platform-specific WebView types may leak into this crate.
//! - API compatibility is preserved via [`VENDOR_API_VERSION`].
//! - Unsupported operations must return [`VendorError::UnsupportedCapability`]
//!   instead of silent no-ops or fake success.

use async_trait::async_trait;
use serde::{Deserialize, Serialize};
use thiserror::Error;
use url::Url;
use uuid::Uuid;

/// Current semantic version of the Vendor Abstraction Layer contract.
pub const VENDOR_API_VERSION: &str = "1.0.0";

/// Opaque handle representing a native rendering view owned by a vendor adapter.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct ViewId(pub Uuid);

impl ViewId {
    pub fn new() -> Self {
        Self(Uuid::new_v4())
    }
}

impl Default for ViewId {
    fn default() -> Self {
        Self::new()
    }
}

/// Supported vendor identifiers (explicitly enumerated — no fake adapters).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum VendorId {
    WebKitGtk,
    AndroidWebView,
    EdgeWebView2,
    WkWebViewMacOs,
    WkWebViewIos,
    GeckoView,
}

impl VendorId {
    pub fn display_name(&self) -> &'static str {
        match self {
            Self::WebKitGtk => "WebKitGTK (System)",
            Self::AndroidWebView => "Android System WebView",
            Self::EdgeWebView2 => "Microsoft Edge WebView2",
            Self::WkWebViewMacOs => "WKWebView (macOS)",
            Self::WkWebViewIos => "WKWebView (iOS)",
            Self::GeckoView => "GeckoView (Planned)",
        }
    }
}

/// Granular capability negotiation so `zenit-core` never assumes parity
/// across heterogeneous native OS rendering providers.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct VendorCapabilities {
    pub hardware_sandboxing: bool,
    pub private_ephemeral_contexts: bool,
    pub custom_user_agent: bool,
    pub javascript_execution: bool,
    pub javascript_disable_toggle: bool,
    pub content_blocker_rules: bool,
    pub custom_css_injection: bool,
    pub userscript_injection: bool,
    pub cookie_management: bool,
    pub cache_clearing: bool,
    pub certificate_error_intercept: bool,
    pub permission_prompts_api: bool,
    pub native_download_intercept: bool,
    pub process_isolation: bool,
    pub wayland_support: bool,
    pub x11_support: bool,
}

impl VendorCapabilities {
    /// Returns true if all mandatory baseline capabilities for Zenit Core are satisfied.
    pub fn meets_minimum_baseline(&self) -> bool {
        self.hardware_sandboxing
            && self.private_ephemeral_contexts
            && self.cookie_management
            && self.cache_clearing
    }
}

/// Version metadata reported by a native vendor runtime.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct VendorMetadata {
    pub id: VendorId,
    pub api_version: String,
    pub runtime_version: String,
    pub os_family: String,
    pub capabilities: VendorCapabilities,
}

/// Configuration used when creating a new isolated native rendering view.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ViewConfig {
    pub view_id: ViewId,
    pub initial_url: Option<Url>,
    pub private_mode: bool,
    pub user_agent: Option<String>,
    pub javascript_enabled: bool,
    pub enforce_sandbox: bool,
    pub dark_mode_hint: bool,
    pub custom_css: Option<String>,
}

impl ViewConfig {
    pub fn standard(initial_url: Option<Url>) -> Self {
        Self {
            view_id: ViewId::new(),
            initial_url,
            private_mode: false,
            user_agent: None,
            javascript_enabled: true,
            enforce_sandbox: true,
            dark_mode_hint: false,
            custom_css: None,
        }
    }
}

/// Site permission types managed through the vendor abstraction layer.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum PermissionKind {
    Camera,
    Microphone,
    Geolocation,
    Notifications,
    ClipboardRead,
    PersistentStorage,
    JavaScript,
}

/// Decision for a site permission prompt or policy update.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PermissionDecision {
    Allow,
    Deny,
    Prompt,
}

/// Policy mutation issued to a rendering view.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PermissionUpdate {
    pub origin: String,
    pub permission: PermissionKind,
    pub decision: PermissionDecision,
}

/// Events emitted asynchronously from a native adapter back to `zenit-core`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum VendorEvent {
    LoadStarted { view_id: ViewId, url: String },
    LoadCommitted { view_id: ViewId, url: String },
    LoadProgress { view_id: ViewId, progress: f32 },
    LoadFinished { view_id: ViewId, url: String, title: String },
    TitleChanged { view_id: ViewId, title: String },
    HistoryStateChanged { view_id: ViewId, can_go_back: bool, can_go_forward: bool },
    CertificateError { view_id: ViewId, url: String, reason: String },
    PermissionRequested { view_id: ViewId, origin: String, permission: PermissionKind },
    DownloadRequested { view_id: ViewId, url: String, suggested_filename: Option<String> },
    RendererCrashed { view_id: ViewId, reason: String },
}

/// Structured errors returned by native vendor adapters.
#[derive(Debug, Error)]
pub enum VendorError {
    #[error("Vendor adapter is not initialized")]
    NotInitialized,
    #[error("Host runtime unavailable: {reason}. Install hint: {install_hint}")]
    RuntimeUnavailable { reason: String, install_hint: String },
    #[error("Capability '{0}' is not supported by this rendering provider")]
    UnsupportedCapability(&'static str),
    #[error("View {0:?} not found")]
    ViewNotFound(ViewId),
    #[error("Navigation rejected: {0}")]
    InvalidNavigation(String),
    #[error("Security policy violation: {0}")]
    SecurityViolation(String),
    #[error("Native runtime error: {0}")]
    NativeError(String),
}

/// Primary cross-platform rendering provider contract (VAL v1).
///
/// Every native adapter (`webkitgtk`, `android-webview`, `webview2`,
/// `wkwebview`) implements this trait without leaking platform types.
#[async_trait]
pub trait BrowserVendor: Send + Sync {
    /// Returns metadata and negotiated capability flags for this provider.
    fn metadata(&self) -> &VendorMetadata;

    /// Initializes the underlying system runtime. Never downloads or bundles an engine.
    async fn initialize(&mut self) -> Result<(), VendorError>;

    /// Creates a sandboxed native rendering view isolated according to [`ViewConfig`].
    async fn create_view(&mut self, config: ViewConfig) -> Result<ViewId, VendorError>;

    /// Navigates the specified view to a validated URL.
    async fn navigate(&self, view_id: ViewId, url: &Url) -> Result<(), VendorError>;

    /// Reloads the active document in the specified view.
    async fn reload(&self, view_id: ViewId, bypass_cache: bool) -> Result<(), VendorError>;

    /// Moves backward in the view's navigation stack.
    async fn go_back(&self, view_id: ViewId) -> Result<(), VendorError>;

    /// Moves forward in the view's navigation stack.
    async fn go_forward(&self, view_id: ViewId) -> Result<(), VendorError>;

    /// Cancels an active load in the specified view.
    async fn stop_loading(&self, view_id: ViewId) -> Result<(), VendorError>;

    /// Executes user/extension script in an isolated world (never exposes native APIs directly).
    async fn execute_script(&self, view_id: ViewId, script: &str) -> Result<Option<String>, VendorError>;

    /// Overrides the view User-Agent header if supported by the vendor.
    async fn set_user_agent(&self, view_id: ViewId, user_agent: &str) -> Result<(), VendorError>;

    /// Applies a per-site permission policy update.
    async fn manage_permissions(&self, view_id: ViewId, update: PermissionUpdate) -> Result<(), VendorError>;

    /// Clears HTTP and disk caches for the target view context (or all non-private contexts if `None`).
    async fn clear_cache(&self, view_id: Option<ViewId>) -> Result<(), VendorError>;

    /// Clears cookies for the target view context (or all non-private contexts if `None`).
    async fn clear_cookies(&self, view_id: Option<ViewId>) -> Result<(), VendorError>;

    /// Releases native view resources and wipes ephemeral private data if applicable.
    async fn destroy_view(&mut self, view_id: ViewId) -> Result<(), VendorError>;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn baseline_requires_sandboxing_and_private_contexts() {
        let mut caps = VendorCapabilities {
            hardware_sandboxing: true,
            private_ephemeral_contexts: true,
            custom_user_agent: true,
            javascript_execution: true,
            javascript_disable_toggle: true,
            content_blocker_rules: false,
            custom_css_injection: false,
            userscript_injection: false,
            cookie_management: true,
            cache_clearing: true,
            certificate_error_intercept: false,
            permission_prompts_api: true,
            native_download_intercept: true,
            process_isolation: true,
            wayland_support: true,
            x11_support: true,
        };
        assert!(caps.meets_minimum_baseline());
        caps.hardware_sandboxing = false;
        assert!(!caps.meets_minimum_baseline());
    }
}
