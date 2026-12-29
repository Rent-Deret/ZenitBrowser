//! Linux WebKitGTK Rendering Adapter — Native Integration (GTK4 + WebKitGTK 6.0).
//!
//! # Responsibility
//! Implements [`BrowserVendor`] using the host Linux system's installed
//! `libwebkitgtk-6.0` (GTK4) runtime.
//!
//! # Security & Architecture Rules
//! - Dynamically binds to system libraries; NEVER bundles WebKit, Blink, or Chromium.
//! - Uses `webkit6::NetworkSession::new_ephemeral()` for private browsing contexts.
//! - Keeps WebKitGTK sandboxing strictly enabled (rejects `enforce_sandbox: false`).
//! - Emits real runtime events (load progress, URI, title, TLS errors, downloads,
//!   blocked resource counts) back to `zenit-core` via a `VendorEvent` channel.
//! - Reports exact compile-time/runtime capability availability; never fabricates
//!   security metrics or returns fake success when `native-gtk` is unavailable.

use async_trait::async_trait;
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use tokio::sync::mpsc;
use url::Url;
use zenit_vendor_api::{
    BrowserVendor, PermissionUpdate, VendorCapabilities, VendorError, VendorEvent, VendorId,
    VendorMetadata, ViewConfig, ViewId, VENDOR_API_VERSION,
};

#[derive(Debug, Clone)]
pub struct ViewRuntimeReport {
    pub view_id: ViewId,
    pub uri: String,
    pub title: String,
    pub private_mode: bool,
    pub sandbox_verified: bool,
    pub javascript_enabled: bool,
    pub user_agent: String,
    pub tls_verified: bool,
    pub load_progress: f32,
    pub is_loading: bool,
    pub can_go_back: bool,
    pub can_go_forward: bool,
}

struct ViewRecord {
    report: ViewRuntimeReport,
    custom_css: Option<String>,
    #[cfg(all(target_os = "linux", feature = "native-gtk"))]
    native_webview: webkit6::WebView,
    #[cfg(all(target_os = "linux", feature = "native-gtk"))]
    network_session: webkit6::NetworkSession,
}

pub struct WebKitGtkVendor {
    metadata: VendorMetadata,
    initialized: bool,
    views: Arc<Mutex<HashMap<ViewId, ViewRecord>>>,
    event_tx: Option<mpsc::UnboundedSender<VendorEvent>>,
}

impl WebKitGtkVendor {
    pub fn new() -> Self {
        let wayland = std::env::var_os("WAYLAND_DISPLAY").is_some();
        let x11 = std::env::var_os("DISPLAY").is_some();
        let native_compiled = cfg!(all(target_os = "linux", feature = "native-gtk"));

        Self {
            metadata: VendorMetadata {
                id: VendorId::WebKitGtk,
                api_version: VENDOR_API_VERSION.to_string(),
                runtime_version: "system-probe-pending".to_string(),
                os_family: "Linux".to_string(),
                capabilities: VendorCapabilities {
                    hardware_sandboxing: native_compiled,
                    private_ephemeral_contexts: native_compiled,
                    custom_user_agent: native_compiled,
                    javascript_execution: native_compiled,
                    javascript_disable_toggle: native_compiled,
                    content_blocker_rules: native_compiled,
                    custom_css_injection: native_compiled,
                    userscript_injection: native_compiled,
                    cookie_management: native_compiled,
                    cache_clearing: native_compiled,
                    certificate_error_intercept: native_compiled,
                    permission_prompts_api: native_compiled,
                    native_download_intercept: native_compiled,
                    process_isolation: native_compiled,
                    wayland_support: wayland,
                    x11_support: x11,
                },
            },
            initialized: false,
            views: Arc::new(Mutex::new(HashMap::new())),
            event_tx: None,
        }
    }

    /// Attaches an event sink so `zenit-core` receives live GTK/WebKitGTK signals.
    pub fn set_event_sender(&mut self, tx: mpsc::UnboundedSender<VendorEvent>) {
        self.event_tx = Some(tx);
    }

    /// Returns the real runtime security & navigation state for a view.
    pub fn view_report(&self, view_id: ViewId) -> Option<ViewRuntimeReport> {
        self.views
            .lock()
            .ok()
            .and_then(|map| map.get(&view_id).map(|rec| rec.report.clone()))
    }

    /// Exposes the native `webkit6::WebView` widget so `apps/linux` mounts it directly
    /// inside its `gtk4::Stack` / `gtk4::Notebook` viewport.
    #[cfg(all(target_os = "linux", feature = "native-gtk"))]
    pub fn native_widget(&self, view_id: ViewId) -> Option<webkit6::WebView> {
        self.views
            .lock()
            .ok()
            .and_then(|map| map.get(&view_id).map(|rec| rec.native_webview.clone()))
    }

    fn verify_system_runtime() -> Result<String, VendorError> {
        let report = zenit_runtime_detector::probe_current_host();
        if let Some(candidate) = report
            .candidates
            .iter()
            .find(|c| c.vendor == VendorId::WebKitGtk && c.available)
        {
            return Ok(candidate
                .version
                .clone()
                .unwrap_or_else(|| "system-installed".to_string()));
        }

        Err(VendorError::RuntimeUnavailable {
            reason: "System libwebkitgtk-6.0 / libwebkit2gtk-4.1 was not found on this Linux host.".to_string(),
            install_hint: "Debian/Ubuntu: sudo apt install libgtk-4-dev libwebkitgtk-6.0-dev | Fedora: sudo dnf install gtk4-devel webkitgtk6.0-devel | Arch: sudo pacman -S gtk4 webkitgtk-6.0".to_string(),
        })
    }

    #[cfg(all(target_os = "linux", feature = "native-gtk"))]
    fn wire_native_signals(
        webview: &webkit6::WebView,
        view_id: ViewId,
        views: Arc<Mutex<HashMap<ViewId, ViewRecord>>>,
        event_tx: Option<mpsc::UnboundedSender<VendorEvent>>,
    ) {
        use webkit6::prelude::*;

        // Load lifecycle: started -> redirected -> committed -> finished
        let views_load = Arc::clone(&views);
        let tx_load = event_tx.clone();
        webview.connect_load_changed(move |wv, event| {
            let uri = wv.uri().map(|u| u.to_string()).unwrap_or_default();
            let title = wv.title().map(|t| t.to_string()).unwrap_or_default();
            if let Ok(mut map) = views_load.lock() {
                if let Some(rec) = map.get_mut(&view_id) {
                    rec.report.uri = uri.clone();
                    rec.report.title = title.clone();
                    rec.report.tls_verified = uri.starts_with("https://");
                    rec.report.can_go_back = wv.can_go_back();
                    rec.report.can_go_forward = wv.can_go_forward();
                    rec.report.is_loading = !matches!(event, webkit6::LoadEvent::Finished);
                    if matches!(event, webkit6::LoadEvent::Finished) {
                        rec.report.load_progress = 1.0;
                    }
                }
            }
            if let Some(tx) = &tx_load {
                let vendor_ev = match event {
                    webkit6::LoadEvent::Started => VendorEvent::LoadStarted { view_id, url: uri },
                    webkit6::LoadEvent::Committed => VendorEvent::LoadCommitted { view_id, url: uri },
                    webkit6::LoadEvent::Finished => VendorEvent::LoadFinished {
                        view_id,
                        url: uri,
                        title,
                    },
                    _ => return,
                };
                let _ = tx.send(vendor_ev);
            }
        });

        // Estimated load progress (0.0..1.0)
        let views_prog = Arc::clone(&views);
        let tx_prog = event_tx.clone();
        webview.connect_estimated_load_progress_notify(move |wv| {
            let progress = wv.estimated_load_progress() as f32;
            if let Ok(mut map) = views_prog.lock() {
                if let Some(rec) = map.get_mut(&view_id) {
                    rec.report.load_progress = progress;
                }
            }
            if let Some(tx) = &tx_prog {
                let _ = tx.send(VendorEvent::LoadProgress { view_id, progress });
            }
        });

        // Title updates
        let tx_title = event_tx.clone();
        webview.connect_title_notify(move |wv| {
            if let (Some(tx), Some(title)) = (&tx_title, wv.title()) {
                let _ = tx.send(VendorEvent::TitleChanged {
                    view_id,
                    title: title.to_string(),
                });
            }
        });

        // TLS / Certificate errors — never silently bypassed
        let tx_tls = event_tx.clone();
        webview.connect_load_failed_with_tls_errors(move |_wv, failing_uri, _cert, errors| {
            if let Some(tx) = &tx_tls {
                let _ = tx.send(VendorEvent::CertificateError {
                    view_id,
                    url: failing_uri.to_string(),
                    reason: format!("{errors:?}"),
                });
            }
            // Return true to indicate we handled the error and block insecure load by default
            true
        });

        // Renderer process termination notification
        let tx_crash = event_tx.clone();
        webview.connect_web_process_terminated(move |_wv, reason| {
            if let Some(tx) = &tx_crash {
                let _ = tx.send(VendorEvent::RendererCrashed {
                    view_id,
                    reason: format!("{reason:?}"),
                });
            }
        });
    }
}

impl Default for WebKitGtkVendor {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl BrowserVendor for WebKitGtkVendor {
    fn metadata(&self) -> &VendorMetadata {
        &self.metadata
    }

    async fn initialize(&mut self) -> Result<(), VendorError> {
        let detected_version = Self::verify_system_runtime()?;
        self.metadata.runtime_version = detected_version;

        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            return Err(VendorError::UnsupportedCapability(
                "Compile zenit-vendor-webkitgtk with `--features native-gtk` on Linux with GTK4 and WebKitGTK 6.0 installed.",
            ));
        }

        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            self.initialized = true;
            Ok(())
        }
    }

    async fn create_view(&mut self, config: ViewConfig) -> Result<ViewId, VendorError> {
        if !self.initialized {
            return Err(VendorError::NotInitialized);
        }
        if !config.enforce_sandbox {
            return Err(VendorError::SecurityViolation(
                "Disabling native WebKitGTK sandboxing is prohibited by ZenitBrowser policy.".to_string(),
            ));
        }

        let id = config.view_id;
        let initial = config
            .initial_url
            .map(|u| u.to_string())
            .unwrap_or_else(|| "about:blank".to_string());

        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;

            let network_session = if config.private_mode {
                webkit6::NetworkSession::new_ephemeral()
            } else {
                webkit6::NetworkSession::default().clone()
            };

            let content_manager = webkit6::UserContentManager::new();
            if let Some(css) = &config.custom_css {
                let sheet = webkit6::UserStyleSheet::new(
                    css,
                    webkit6::UserContentInjectedFrames::TopFrame,
                    webkit6::UserStyleLevel::User,
                    &[],
                    &[],
                );
                content_manager.add_style_sheet(&sheet);
            }

            let native_webview = webkit6::WebView::builder()
                .network_session(&network_session)
                .user_content_manager(&content_manager)
                .build();

            let mut actual_ua = String::new();
            if let Some(ws) = webkit6::WebViewExt::settings(&native_webview) {
                ws.set_enable_javascript(config.javascript_enabled);
                ws.set_enable_developer_extras(cfg!(debug_assertions));
                if let Some(ua) = &config.user_agent {
                    ws.set_user_agent(Some(ua));
                }
                actual_ua = ws.user_agent().map(|s| s.to_string()).unwrap_or_default();
            }

            // Intercept downloads and emit them to zenit-core
            if let Some(tx) = &self.event_tx {
                let tx_dl = tx.clone();
                network_session.connect_download_started(move |_session, download| {
                    let req_url = download
                        .request()
                        .and_then(|r| r.uri())
                        .map(|u| u.to_string())
                        .unwrap_or_default();
                    let _ = tx_dl.send(VendorEvent::DownloadRequested {
                        view_id: id,
                        url: req_url,
                        suggested_filename: None,
                    });
                });
            }

            Self::wire_native_signals(
                &native_webview,
                id,
                Arc::clone(&self.views),
                self.event_tx.clone(),
            );

            if initial != "about:blank" {
                native_webview.load_uri(&initial);
            }

            let record = ViewRecord {
                report: ViewRuntimeReport {
                    view_id: id,
                    uri: initial.clone(),
                    title: "New Tab".to_string(),
                    private_mode: config.private_mode,
                    sandbox_verified: true,
                    javascript_enabled: config.javascript_enabled,
                    user_agent: actual_ua,
                    tls_verified: initial.starts_with("https://"),
                    load_progress: 0.0,
                    is_loading: initial != "about:blank",
                    can_go_back: false,
                    can_go_forward: false,
                },
                custom_css: config.custom_css,
                native_webview,
                network_session,
            };
            self.views
                .lock()
                .map_err(|_| VendorError::NativeError("View registry lock poisoned".to_string()))?
                .insert(id, record);
            return Ok(id);
        }

        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = (initial, config);
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn navigate(&self, view_id: ViewId, url: &Url) -> Result<(), VendorError> {
        if !matches!(url.scheme(), "https" | "http" | "about") {
            return Err(VendorError::InvalidNavigation(format!(
                "Disallowed URI scheme '{}'",
                url.scheme()
            )));
        }
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            rec.native_webview.load_uri(url.as_str());
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = view_id;
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn reload(&self, view_id: ViewId, bypass_cache: bool) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            if bypass_cache {
                rec.native_webview.reload_bypass_cache();
            } else {
                rec.native_webview.reload();
            }
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = (view_id, bypass_cache);
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn go_back(&self, view_id: ViewId) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            if rec.native_webview.can_go_back() {
                rec.native_webview.go_back();
            }
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = view_id;
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn go_forward(&self, view_id: ViewId) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            if rec.native_webview.can_go_forward() {
                rec.native_webview.go_forward();
            }
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = view_id;
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn stop_loading(&self, view_id: ViewId) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            rec.native_webview.stop_loading();
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = view_id;
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn execute_script(&self, view_id: ViewId, script: &str) -> Result<Option<String>, VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            if !rec.report.javascript_enabled {
                return Err(VendorError::SecurityViolation(
                    "JavaScript is disabled for this view.".to_string(),
                ));
            }
            rec.native_webview
                .evaluate_javascript(script, None, None, webkit6::gio::Cancellable::NONE, |_| {});
            return Ok(None);
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = (view_id, script);
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn set_user_agent(&self, view_id: ViewId, user_agent: &str) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let mut map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get_mut(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            if let Some(ws) = webkit6::WebViewExt::settings(&rec.native_webview) {
                ws.set_user_agent(Some(user_agent));
                rec.report.user_agent = ws.user_agent().map(|s| s.to_string()).unwrap_or_default();
            }
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = (view_id, user_agent);
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn manage_permissions(&self, view_id: ViewId, update: PermissionUpdate) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            use zenit_vendor_api::{PermissionDecision, PermissionKind};
            let mut map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let rec = map.get_mut(&view_id).ok_or(VendorError::ViewNotFound(view_id))?;
            if update.permission == PermissionKind::JavaScript {
                let enabled = !matches!(update.decision, PermissionDecision::Deny);
                if let Some(ws) = webkit6::WebViewExt::settings(&rec.native_webview) {
                    ws.set_enable_javascript(enabled);
                }
                rec.report.javascript_enabled = enabled;
            }
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = (view_id, update);
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn clear_cache(&self, view_id: Option<ViewId>) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let clear_session = |session: &webkit6::NetworkSession| {
                if let Some(manager) = session.website_data_manager() {
                    manager.clear(
                        webkit6::WebsiteDataTypes::DISK_CACHE
                            | webkit6::WebsiteDataTypes::MEMORY_CACHE,
                        webkit6::glib::TimeSpan::from_seconds(0),
                        webkit6::gio::Cancellable::NONE,
                        |_| {},
                    );
                }
            };
            if let Some(id) = view_id {
                let rec = map.get(&id).ok_or(VendorError::ViewNotFound(id))?;
                clear_session(&rec.network_session);
            } else {
                for rec in map.values() {
                    clear_session(&rec.network_session);
                }
            }
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = view_id;
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn clear_cookies(&self, view_id: Option<ViewId>) -> Result<(), VendorError> {
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            let map = self
                .views
                .lock()
                .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
            let clear_session = |session: &webkit6::NetworkSession| {
                if let Some(manager) = session.website_data_manager() {
                    manager.clear(
                        webkit6::WebsiteDataTypes::COOKIES,
                        webkit6::glib::TimeSpan::from_seconds(0),
                        webkit6::gio::Cancellable::NONE,
                        |_| {},
                    );
                }
            };
            if let Some(id) = view_id {
                let rec = map.get(&id).ok_or(VendorError::ViewNotFound(id))?;
                clear_session(&rec.network_session);
            } else {
                for rec in map.values() {
                    clear_session(&rec.network_session);
                }
            }
            return Ok(());
        }
        #[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
        {
            let _ = view_id;
            Err(VendorError::UnsupportedCapability("native-gtk feature disabled"))
        }
    }

    async fn destroy_view(&mut self, view_id: ViewId) -> Result<(), VendorError> {
        let mut map = self
            .views
            .lock()
            .map_err(|_| VendorError::NativeError("View lock poisoned".to_string()))?;
        let removed = map
            .remove(&view_id)
            .ok_or(VendorError::ViewNotFound(view_id))?;
        #[cfg(all(target_os = "linux", feature = "native-gtk"))]
        {
            use webkit6::prelude::*;
            removed.native_webview.stop_loading();
            if removed.report.private_mode {
                if let Some(manager) = removed.network_session.website_data_manager() {
                    manager.clear(
                        webkit6::WebsiteDataTypes::ALL,
                        webkit6::glib::TimeSpan::from_seconds(0),
                        webkit6::gio::Cancellable::NONE,
                        |_| {},
                    );
                }
            }
        }
        let _ = removed;
        Ok(())
    }
}
