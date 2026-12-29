//! ZenitBrowser Security Crate.
//!
//! # Responsibility
//! - HTTPS-first navigation upgrades (with explicit localhost exemptions)
//! - Certificate error policy enforcement
//! - Tracker and ad blocking domain rules
//! - Per-site permission isolation
//! - Download filename & extension safety validation

use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use url::Url;
use zenit_vendor_api::{PermissionDecision, PermissionKind};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SecurityPolicy {
    pub https_first: bool,
    pub block_trackers: bool,
    pub block_ads: bool,
    pub block_third_party_cookies: bool,
    pub enforce_sandbox: bool,
    pub warn_executable_downloads: bool,
}

impl Default for SecurityPolicy {
    fn default() -> Self {
        Self {
            https_first: true,
            block_trackers: true,
            block_ads: true,
            block_third_party_cookies: true,
            enforce_sandbox: true,
            warn_executable_downloads: true,
        }
    }
}

/// Upgrades plain HTTP URLs to HTTPS when `https_first` is enabled.
/// Local loopback addresses remain HTTP for developer ergonomics.
pub fn apply_https_first(raw: &Url, policy: &SecurityPolicy) -> Url {
    if !policy.https_first || raw.scheme() != "http" {
        return raw.clone();
    }

    if let Some(host) = raw.host_str() {
        if host == "localhost" || host == "127.0.0.1" || host == "::1" {
            return raw.clone();
        }
    }

    let mut upgraded = raw.clone();
    let _ = upgraded.set_scheme("https");
    upgraded
}

/// Minimal deterministic blocklist rules for baseline tracker/ad protection.
const DEFAULT_TRACKER_DOMAINS: &[&str] = &[
    "doubleclick.net",
    "googlesyndication.com",
    "google-analytics.com",
    "connect.facebook.net",
    "scorecardresearch.com",
    "hotjar.com",
    "ads-twitter.com",
];

/// Returns true if a request URL matches a blocked tracker or advertising host.
pub fn should_block_request(url: &Url, policy: &SecurityPolicy) -> bool {
    if !policy.block_trackers && !policy.block_ads {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    let lower = host.to_ascii_lowercase();
    DEFAULT_TRACKER_DOMAINS
        .iter()
        .any(|rule| lower == *rule || lower.ends_with(&format!(".{rule}")))
}

/// Classifies whether a downloaded filename requires an explicit user safety warning.
pub fn is_high_risk_download_filename(filename: &str) -> bool {
    let lower = filename.to_ascii_lowercase();
    [
        ".exe", ".msi", ".bat", ".cmd", ".ps1", ".sh", ".appimage", ".dmg", ".pkg", ".apk", ".scr",
    ]
    .iter()
    .any(|ext| lower.ends_with(ext))
}

/// Per-origin permission store isolated from rendering engines.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct PermissionStore {
    entries: HashMap<(String, PermissionKind), PermissionDecision>,
}

impl PermissionStore {
    pub fn set(&mut self, origin: impl Into<String>, kind: PermissionKind, decision: PermissionDecision) {
        self.entries.insert((origin.into(), kind), decision);
    }

    pub fn get(&self, origin: &str, kind: PermissionKind) -> PermissionDecision {
        self.entries
            .get(&(origin.to_string(), kind))
            .copied()
            .unwrap_or(PermissionDecision::Prompt)
    }

    pub fn clear_origin(&mut self, origin: &str) {
        self.entries.retain(|(o, _), _| o != origin);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn upgrades_public_http_but_skips_localhost() {
        let policy = SecurityPolicy::default();
        let public = Url::parse("http://example.org/docs").unwrap();
        assert_eq!(apply_https_first(&public, &policy).scheme(), "https");

        let local = Url::parse("http://localhost:3000/test").unwrap();
        assert_eq!(apply_https_first(&local, &policy).scheme(), "http");
    }

    #[test]
    fn blocks_known_tracker_subdomains() {
        let policy = SecurityPolicy::default();
        let tracker = Url::parse("https://metrics.doubleclick.net/pixel").unwrap();
        assert!(should_block_request(&tracker, &policy));
    }

    #[test]
    fn flags_executable_downloads() {
        assert!(is_high_risk_download_filename("installer.AppImage"));
        assert!(!is_high_risk_download_filename("architecture-spec.pdf"));
    }
}
