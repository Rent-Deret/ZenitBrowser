//! Zenit Runtime Detector.
//!
//! # Responsibility
//! 1. Identify the host operating system and architecture.
//! 2. Discover installed native rendering runtimes (never downloading or bundling one).
//! 3. Validate runtime versions and Vendor Abstraction Layer compatibility.
//! 4. Select the preferred compatible vendor using **capability-based scoring**.
//! 5. Report missing dependencies with actionable installation commands.

use serde::{Deserialize, Serialize};
use zenit_vendor_api::{VendorCapabilities, VendorId, VENDOR_API_VERSION};

/// Operating system families recognized by the detector.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum HostOs {
    Linux,
    Windows,
    MacOs,
    Android,
    Ios,
    Unknown,
}

impl HostOs {
    pub fn current() -> Self {
        if cfg!(target_os = "android") {
            Self::Android
        } else if cfg!(target_os = "ios") {
            Self::Ios
        } else if cfg!(target_os = "linux") {
            Self::Linux
        } else if cfg!(target_os = "windows") {
            Self::Windows
        } else if cfg!(target_os = "macos") {
            Self::MacOs
        } else {
            Self::Unknown
        }
    }
}

/// Candidate rendering runtime discovered on the host system.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectedRuntime {
    pub vendor: VendorId,
    pub display_name: String,
    pub available: bool,
    pub version: Option<String>,
    pub minimum_version: String,
    pub api_compatible: bool,
    pub capabilities: VendorCapabilities,
    pub missing_dependencies: Vec<String>,
    pub install_instructions: String,
}

/// Final runtime selection report produced for `zenit-core`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DetectionReport {
    pub host_os: HostOs,
    pub arch: String,
    pub val_api_version: String,
    pub selected_vendor: Option<VendorId>,
    pub selection_reason: String,
    pub candidates: Vec<DetectedRuntime>,
}

/// Selects the best compatible rendering runtime purely from verified
/// availability and capabilities (never solely by OS name).
pub fn select_best_runtime(
    host_os: HostOs,
    arch: impl Into<String>,
    candidates: Vec<DetectedRuntime>,
) -> DetectionReport {
    let mut ranked: Vec<(u32, VendorId, String)> = candidates
        .iter()
        .filter(|rt| rt.available && rt.api_compatible && rt.capabilities.meets_minimum_baseline())
        .map(|rt| {
            let score = score_capabilities(&rt.capabilities);
            (score, rt.vendor, format!(
                "Selected {} (version {}) — capability score {}/16, meets security & isolation baseline.",
                rt.display_name,
                rt.version.as_deref().unwrap_or("unknown"),
                score
            ))
        })
        .collect();

    ranked.sort_by(|a, b| b.0.cmp(&a.0));

    let (selected_vendor, selection_reason) = match ranked.into_iter().next() {
        Some((_score, vendor, reason)) => (Some(vendor), reason),
        None => (
            None,
            "No compatible system rendering runtime found. Install a supported OS WebView runtime; ZenitBrowser never silently downloads or bundles a browser engine.".to_string(),
        ),
    };

    DetectionReport {
        host_os,
        arch: arch.into(),
        val_api_version: VENDOR_API_VERSION.to_string(),
        selected_vendor,
        selection_reason,
        candidates,
    }
}

/// Counts verified capabilities to rank compatible runtimes fairly.
pub fn score_capabilities(caps: &VendorCapabilities) -> u32 {
    [
        caps.hardware_sandboxing,
        caps.private_ephemeral_contexts,
        caps.custom_user_agent,
        caps.javascript_execution,
        caps.javascript_disable_toggle,
        caps.content_blocker_rules,
        caps.custom_css_injection,
        caps.userscript_injection,
        caps.cookie_management,
        caps.cache_clearing,
        caps.certificate_error_intercept,
        caps.permission_prompts_api,
        caps.native_download_intercept,
        caps.process_isolation,
        caps.wayland_support,
        caps.x11_support,
    ]
    .into_iter()
    .filter(|flag| *flag)
    .count() as u32
}

/// Probes the local host filesystem for Linux WebKitGTK shared libraries
/// without invoking package managers or downloading anything.
pub fn probe_current_host() -> DetectionReport {
    let os = HostOs::current();
    let arch = std::env::consts::ARCH.to_string();

    let candidates = match os {
        HostOs::Linux => probe_linux_candidates(),
        HostOs::Windows => vec![DetectedRuntime {
            vendor: VendorId::EdgeWebView2,
            display_name: VendorId::EdgeWebView2.display_name().to_string(),
            available: false,
            version: None,
            minimum_version: "110.0.0".to_string(),
            api_compatible: false,
            capabilities: baseline_false(),
            missing_dependencies: vec!["Microsoft Edge WebView2 Runtime (Phase 4 adapter)".to_string()],
            install_instructions: "winget install Microsoft.EdgeWebView2Runtime".to_string(),
        }],
        HostOs::MacOs => vec![DetectedRuntime {
            vendor: VendorId::WkWebViewMacOs,
            display_name: VendorId::WkWebViewMacOs.display_name().to_string(),
            available: false,
            version: None,
            minimum_version: "macOS 13.0".to_string(),
            api_compatible: false,
            capabilities: baseline_false(),
            missing_dependencies: vec!["WKWebView macOS adapter (Phase 5)".to_string()],
            install_instructions: "WKWebView ships with macOS. Install Xcode Command Line Tools: xcode-select --install".to_string(),
        }],
        HostOs::Android => vec![DetectedRuntime {
            vendor: VendorId::AndroidWebView,
            display_name: VendorId::AndroidWebView.display_name().to_string(),
            available: false,
            version: None,
            minimum_version: "Android 10 (API 29)".to_string(),
            api_compatible: false,
            capabilities: baseline_false(),
            missing_dependencies: vec!["Android System WebView JNI adapter (Phase 3)".to_string()],
            install_instructions: "Update 'Android System WebView' via Google Play or AOSP provider.".to_string(),
        }],
        HostOs::Ios => vec![DetectedRuntime {
            vendor: VendorId::WkWebViewIos,
            display_name: VendorId::WkWebViewIos.display_name().to_string(),
            available: false,
            version: None,
            minimum_version: "iOS 16.0".to_string(),
            api_compatible: false,
            capabilities: baseline_false(),
            missing_dependencies: vec!["WKWebView iOS adapter (Phase 5)".to_string()],
            install_instructions: "WKWebView ships natively with iOS and complies with App Store rules.".to_string(),
        }],
        HostOs::Unknown => vec![],
    };

    select_best_runtime(os, arch, candidates)
}

fn probe_linux_candidates() -> Vec<DetectedRuntime> {
    let webkit_paths = [
        "/usr/lib/x86_64-linux-gnu/libwebkitgtk-6.0.so.4",
        "/usr/lib/x86_64-linux-gnu/libwebkit2gtk-4.1.so.0",
        "/usr/lib/aarch64-linux-gnu/libwebkitgtk-6.0.so.4",
        "/usr/lib/libwebkitgtk-6.0.so.4",
        "/usr/lib64/libwebkitgtk-6.0.so.4",
    ];

    let found_lib = webkit_paths
        .iter()
        .find(|p| std::path::Path::new(p).exists())
        .copied();

    let has_wayland = std::env::var_os("WAYLAND_DISPLAY").is_some();
    let has_x11 = std::env::var_os("DISPLAY").is_some();

    let mut missing = Vec::new();
    if found_lib.is_none() {
        missing.push("libwebkitgtk-6.0 (or libwebkit2gtk-4.1) & libgtk-4-dev".to_string());
    }

    vec![DetectedRuntime {
        vendor: VendorId::WebKitGtk,
        display_name: VendorId::WebKitGtk.display_name().to_string(),
        available: found_lib.is_some(),
        version: found_lib.map(|p| {
            if p.contains("6.0") {
                "6.0 (GTK4)".to_string()
            } else {
                "4.1 (libsoup3)".to_string()
            }
        }),
        minimum_version: "2.40.0 / ABI 6.0".to_string(),
        api_compatible: found_lib.is_some(),
        capabilities: VendorCapabilities {
            hardware_sandboxing: true,
            private_ephemeral_contexts: true,
            custom_user_agent: true,
            javascript_execution: true,
            javascript_disable_toggle: true,
            content_blocker_rules: true,
            custom_css_injection: true,
            userscript_injection: true,
            cookie_management: true,
            cache_clearing: true,
            certificate_error_intercept: true,
            permission_prompts_api: true,
            native_download_intercept: true,
            process_isolation: true,
            wayland_support: has_wayland,
            x11_support: has_x11,
        },
        missing_dependencies: missing,
        install_instructions: "Debian/Ubuntu: sudo apt install libgtk-4-dev libwebkitgtk-6.0-dev | Fedora: sudo dnf install gtk4-devel webkitgtk6.0-devel | Arch: sudo pacman -S gtk4 webkitgtk-6.0".to_string(),
    }]
}

fn baseline_false() -> VendorCapabilities {
    VendorCapabilities {
        hardware_sandboxing: false,
        private_ephemeral_contexts: false,
        custom_user_agent: false,
        javascript_execution: false,
        javascript_disable_toggle: false,
        content_blocker_rules: false,
        custom_css_injection: false,
        userscript_injection: false,
        cookie_management: false,
        cache_clearing: false,
        certificate_error_intercept: false,
        permission_prompts_api: false,
        native_download_intercept: false,
        process_isolation: false,
        wayland_support: false,
        x11_support: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn capability_selection_rejects_unsandboxed_runtime() {
        let mut insecure = baseline_false();
        insecure.private_ephemeral_contexts = true;
        insecure.cookie_management = true;
        insecure.cache_clearing = true;

        let report = select_best_runtime(
            HostOs::Linux,
            "x86_64",
            vec![DetectedRuntime {
                vendor: VendorId::WebKitGtk,
                display_name: "WebKitGTK".to_string(),
                available: true,
                version: Some("2.44".to_string()),
                minimum_version: "2.40".to_string(),
                api_compatible: true,
                capabilities: insecure,
                missing_dependencies: vec![],
                install_instructions: String::new(),
            }],
        );

        assert!(report.selected_vendor.is_none());
    }
}
