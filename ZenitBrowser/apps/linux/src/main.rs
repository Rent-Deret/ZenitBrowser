//! ZenitBrowser Linux Shell Prototype (Phase 2).
//!
//! Runs capability-based runtime detection first. If a compatible system
//! WebKitGTK runtime is unavailable, prints actionable installation commands
//! and exits cleanly without downloading or bundling a browser engine.

use zenit_core::{BrowserSettings, ZenitCore};
use zenit_runtime_detector::probe_current_host;
use zenit_vendor_webkitgtk::WebKitGtkVendor;

#[tokio::main]
async fn main() {
    let report = probe_current_host();
    println!("ZenitBrowser Linux Shell Prototype");
    println!("Host OS: {:?} ({})", report.host_os, report.arch);
    println!("VAL API Version: {}", report.val_api_version);

    let Some(selected) = report.selected_vendor else {
        eprintln!("No compatible rendering runtime detected.");
        eprintln!("Reason: {}", report.selection_reason);
        for candidate in report.candidates {
            eprintln!("Install instructions ({}): {}", candidate.display_name, candidate.install_instructions);
        }
        std::process::exit(1);
    };

    println!("Selected vendor: {:?}", selected);
    let vendor = WebKitGtkVendor::new();
    let mut core = ZenitCore::new(vendor, BrowserSettings::default());

    match core.open_tab("zenit://home", false).await {
        Ok(tab_id) => println!("Opened initial tab {tab_id}"),
        Err(err) => eprintln!("Failed to open initial tab: {err}"),
    }
}
