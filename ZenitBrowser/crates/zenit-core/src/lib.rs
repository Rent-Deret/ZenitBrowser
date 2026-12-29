//! Zenit Core — Shared Cross-Platform Browser Engine Coordinator.
//!
//! # Responsibility
//! - Multi-tab lifecycle, closed-tab restoration stack, and private session isolation
//! - Search engine query resolution & HTTPS-first navigation pipeline
//! - Event dispatch between `BrowserVendor` adapters and Zenit Shell UIs
//! - Strictly ZERO imports from GTK, WebKitGTK, WebView2, WKWebView, or Android JNI.

use serde::{Deserialize, Serialize};
use url::Url;
use uuid::Uuid;
use zenit_security::{apply_https_first, SecurityPolicy};
use zenit_vendor_api::{BrowserVendor, VendorError, ViewConfig, ViewId};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SearchEngine {
    DuckDuckGo,
    Startpage,
    BraveSearch,
    Ecosia,
}

impl SearchEngine {
    pub fn build_query_url(&self, query: &str) -> String {
        let encoded = url::form_urlencoded::byte_serialize(query.as_bytes()).collect::<String>();
        match self {
            Self::DuckDuckGo => format!("https://duckduckgo.com/?q={encoded}"),
            Self::Startpage => format!("https://www.startpage.com/do/search?q={encoded}"),
            Self::BraveSearch => format!("https://search.brave.com/search?q={encoded}"),
            Self::Ecosia => format!("https://www.ecosia.org/search?q={encoded}"),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BrowserSettings {
    pub homepage: String,
    pub search_engine: SearchEngine,
    pub dark_mode: bool,
    pub custom_user_agent: Option<String>,
    pub mobile_ua_mode: bool,
    pub javascript_enabled: bool,
    pub custom_css: String,
    pub security: SecurityPolicy,
}

impl Default for BrowserSettings {
    fn default() -> Self {
        Self {
            homepage: "zenit://home".to_string(),
            search_engine: SearchEngine::DuckDuckGo,
            dark_mode: false,
            custom_user_agent: None,
            mobile_ua_mode: false,
            javascript_enabled: true,
            custom_css: String::new(),
            security: SecurityPolicy::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TabState {
    pub id: Uuid,
    pub view_id: ViewId,
    pub title: String,
    pub url: String,
    pub private_mode: bool,
    pub loading: bool,
    pub can_go_back: bool,
    pub can_go_forward: bool,
}

pub struct ZenitCore<V: BrowserVendor> {
    vendor: V,
    settings: BrowserSettings,
    tabs: Vec<TabState>,
    closed_tabs: Vec<TabState>,
    active_tab_id: Option<Uuid>,
}

impl<V: BrowserVendor> ZenitCore<V> {
    pub fn new(vendor: V, settings: BrowserSettings) -> Self {
        Self {
            vendor,
            settings,
            tabs: Vec::new(),
            closed_tabs: Vec::new(),
            active_tab_id: None,
        }
    }

    pub fn tabs(&self) -> &[TabState] {
        &self.tabs
    }

    pub fn active_tab(&self) -> Option<&TabState> {
        self.active_tab_id
            .and_then(|id| self.tabs.iter().find(|t| t.id == id))
    }

    pub fn settings(&self) -> &BrowserSettings {
        &self.settings
    }

    /// Resolves raw address-bar text into a safe URL using HTTPS-first rules
    /// or the configured search engine.
    pub fn resolve_input(&self, input: &str) -> String {
        let trimmed = input.trim();
        if trimmed.is_empty() {
            return self.settings.homepage.clone();
        }
        if trimmed.starts_with("zenit://") || trimmed == "about:blank" {
            return trimmed.to_string();
        }
        if let Ok(parsed) = Url::parse(trimmed) {
            return apply_https_first(&parsed, &self.settings.security).to_string();
        }
        if trimmed.contains('.') && !trimmed.contains(' ') {
            if let Ok(parsed) = Url::parse(&format!("http://{trimmed}")) {
                return apply_https_first(&parsed, &self.settings.security).to_string();
            }
        }
        self.settings.search_engine.build_query_url(trimmed)
    }

    /// Opens a new isolated tab backed by a native vendor view.
    pub async fn open_tab(&mut self, raw_url: &str, private_mode: bool) -> Result<Uuid, VendorError> {
        let resolved = self.resolve_input(raw_url);
        let parsed = Url::parse(&resolved).ok();
        let mut config = ViewConfig::standard(parsed);
        config.private_mode = private_mode;
        config.javascript_enabled = self.settings.javascript_enabled;
        config.dark_mode_hint = self.settings.dark_mode;
        config.user_agent = self.settings.custom_user_agent.clone();
        if !self.settings.custom_css.is_empty() {
            config.custom_css = Some(self.settings.custom_css.clone());
        }

        let view_id = self.vendor.create_view(config).await?;
        let tab_id = Uuid::new_v4();
        let tab = TabState {
            id: tab_id,
            view_id,
            title: "New Tab".to_string(),
            url: resolved,
            private_mode,
            loading: false,
            can_go_back: false,
            can_go_forward: false,
        };
        self.tabs.push(tab);
        self.active_tab_id = Some(tab_id);
        Ok(tab_id)
    }

    /// Closes a tab, destroys its native view, and saves non-private tabs for restoration.
    pub async fn close_tab(&mut self, tab_id: Uuid) -> Result<(), VendorError> {
        let Some(idx) = self.tabs.iter().position(|t| t.id == tab_id) else {
            return Ok(());
        };
        let tab = self.tabs.remove(idx);
        self.vendor.destroy_view(tab.view_id).await?;
        if !tab.private_mode {
            self.closed_tabs.push(tab);
            if self.closed_tabs.len() > 20 {
                self.closed_tabs.remove(0);
            }
        }
        if self.active_tab_id == Some(tab_id) {
            self.active_tab_id = self.tabs.last().map(|t| t.id);
        }
        Ok(())
    }

    /// Reopens the most recently closed non-private tab.
    pub async fn restore_closed_tab(&mut self) -> Result<Option<Uuid>, VendorError> {
        let Some(last) = self.closed_tabs.pop() else {
            return Ok(None);
        };
        let new_id = self.open_tab(&last.url, false).await?;
        Ok(Some(new_id))
    }
}
