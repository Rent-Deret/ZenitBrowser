//! ZenitBrowser Download Manager Crate.
//!
//! # Responsibility
//! Tracks downloads independently of rendering providers and enforces filename
//! safety validation via `zenit-security`.

use serde::{Deserialize, Serialize};
use uuid::Uuid;
use zenit_security::is_high_risk_download_filename;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum DownloadStatus {
    Queued,
    Downloading,
    Paused,
    Completed,
    Cancelled,
    Quarantined,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadItem {
    pub id: Uuid,
    pub url: String,
    pub filename: String,
    pub total_bytes: u64,
    pub received_bytes: u64,
    pub status: DownloadStatus,
    pub requires_safety_prompt: bool,
}

impl DownloadItem {
    pub fn new(url: impl Into<String>, filename: impl Into<String>, total_bytes: u64) -> Self {
        let safe_name = sanitize_filename(&filename.into());
        let requires_safety_prompt = is_high_risk_download_filename(&safe_name);
        Self {
            id: Uuid::new_v4(),
            url: url.into(),
            filename: safe_name,
            total_bytes,
            received_bytes: 0,
            status: DownloadStatus::Queued,
            requires_safety_prompt,
        }
    }

    pub fn progress(&self) -> f32 {
        if self.total_bytes == 0 {
            return 0.0;
        }
        (self.received_bytes as f32 / self.total_bytes as f32).clamp(0.0, 1.0)
    }
}

/// Strips directory traversal components from download filenames.
pub fn sanitize_filename(raw: &str) -> String {
    let base = raw.rsplit(['/', '\\']).next().unwrap_or("download.bin");
    let cleaned: String = base
        .chars()
        .filter(|c| !matches!(c, '\0' | ':' | '*' | '?' | '"' | '<' | '>' | '|'))
        .collect();
    if cleaned.trim().is_empty() {
        "download.bin".to_string()
    } else {
        cleaned.trim().to_string()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sanitizes_traversal_paths() {
        assert_eq!(sanitize_filename("../../evil/payload.exe"), "payload.exe");
    }
}
