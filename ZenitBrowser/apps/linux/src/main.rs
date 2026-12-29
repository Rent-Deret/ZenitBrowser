//! ZenitBrowser Linux Native Shell (GTK4 + System WebKitGTK 6.0).
//!
//! # Startup Contract
//! 1. Runs `zenit_runtime_detector::probe_current_host()`.
//! 2. If `libwebkitgtk-6.0` / `libgtk-4` is missing, prints actionable OS package
//!    commands and exits cleanly — NEVER downloads or bundles a browser engine.
//! 3. When compiled with `--features native-gtk`, mounts real `webkit6::WebView`
//!    instances inside a responsive `gtk4::ApplicationWindow` with horizontal tabs,
//!    address bar (URL & search queries), progress bar, back/forward/stop/reload,
//!    private ephemeral tabs, and keyboard shortcuts (`Ctrl+T`, `Ctrl+L`, `Ctrl+W`, `Ctrl+R`).

use zenit_runtime_detector::probe_current_host;

#[cfg(not(all(target_os = "linux", feature = "native-gtk")))]
#[tokio::main]
async fn main() {
    let report = probe_current_host();
    println!("ZenitBrowser Linux Shell");
    println!("Host OS: {:?} ({})", report.host_os, report.arch);
    println!("VAL API Version: {}", report.val_api_version);

    if report.selected_vendor.is_none() {
        eprintln!("No compatible system rendering runtime detected.");
        eprintln!("Reason: {}", report.selection_reason);
        for candidate in report.candidates {
            eprintln!("Install ({}):\n{}", candidate.display_name, candidate.install_instructions);
        }
        std::process::exit(1);
    }

    eprintln!(
        "System WebKitGTK was detected, but this binary was compiled without `--features native-gtk`."
    );
    eprintln!("Rebuild with: cargo run -p zenit-app-linux --features native-gtk");
    std::process::exit(2);
}

#[cfg(all(target_os = "linux", feature = "native-gtk"))]
fn main() {
    use gtk4::prelude::*;
    use gtk4::{
        Application, ApplicationWindow, Box as GtkBox, Button, Entry, Notebook, Orientation,
        ProgressBar,
    };
    use std::cell::RefCell;
    use std::rc::Rc;
    use webkit6::prelude::*;
    use zenit_core::{BrowserSettings, ZenitCore};
    use zenit_vendor_webkitgtk::WebKitGtkVendor;

    let report = probe_current_host();
    if report.selected_vendor.is_none() {
        eprintln!("Missing required system rendering runtime.");
        eprintln!("{}", report.selection_reason);
        for candidate in report.candidates {
            eprintln!("Install ({}):\n{}", candidate.display_name, candidate.install_instructions);
        }
        std::process::exit(1);
    }

    let app = Application::builder()
        .application_id("org.zenitbrowser.linux")
        .build();

    app.connect_activate(|app| {
        let settings = BrowserSettings::default();
        let vendor = WebKitGtkVendor::new();
        let rt = tokio::runtime::Runtime::new().expect("tokio runtime");
        let core = Rc::new(RefCell::new(ZenitCore::new(vendor, settings)));

        let window = ApplicationWindow::builder()
            .application(app)
            .title("ZenitBrowser")
            .default_width(1280)
            .default_height(820)
            .build();

        let root = GtkBox::new(Orientation::Vertical, 0);

        // Top toolbar
        let toolbar = GtkBox::new(Orientation::Horizontal, 6);
        toolbar.set_margin_top(6);
        toolbar.set_margin_bottom(6);
        toolbar.set_margin_start(8);
        toolbar.set_margin_end(8);

        let btn_back = Button::with_label("←");
        let btn_forward = Button::with_label("→");
        let btn_reload = Button::with_label("↻");
        let btn_stop = Button::with_label("✕");
        let address = Entry::new();
        address.set_hexpand(true);
        address.set_placeholder_text(Some("Search Startpage or enter URL"));
        let btn_new_tab = Button::with_label("+ Tab");
        let btn_private = Button::with_label("+ Private");

        toolbar.append(&btn_back);
        toolbar.append(&btn_forward);
        toolbar.append(&btn_reload);
        toolbar.append(&btn_stop);
        toolbar.append(&address);
        toolbar.append(&btn_new_tab);
        toolbar.append(&btn_private);

        let progress = ProgressBar::new();
        progress.set_visible(false);

        let notebook = Notebook::new();
        notebook.set_scrollable(true);
        notebook.set_vexpand(true);

        let open_native_tab = {
            let notebook = notebook.clone();
            let address = address.clone();
            let progress = progress.clone();
            move |initial_url: &str, private_mode: bool| {
                let session = if private_mode {
                    webkit6::NetworkSession::new_ephemeral()
                } else {
                    webkit6::NetworkSession::default().clone()
                };
                let wv = webkit6::WebView::builder()
                    .network_session(&session)
                    .build();
                wv.set_vexpand(true);
                wv.set_hexpand(true);

                let addr_sync = address.clone();
                wv.connect_uri_notify(move |view| {
                    if let Some(uri) = view.uri() {
                        addr_sync.set_text(uri.as_str());
                    }
                });

                let prog_sync = progress.clone();
                wv.connect_estimated_load_progress_notify(move |view| {
                    let p = view.estimated_load_progress();
                    prog_sync.set_fraction(p);
                    prog_sync.set_visible(p > 0.0 && p < 1.0);
                });

                let tab_label = gtk4::Label::new(Some(if private_mode {
                    "Private Tab"
                } else {
                    "New Tab"
                }));
                let lbl_sync = tab_label.clone();
                wv.connect_title_notify(move |view| {
                    if let Some(t) = view.title() {
                        let s = t.to_string();
                        if !s.is_empty() {
                            lbl_sync.set_text(&s);
                        }
                    }
                });

                wv.load_uri(initial_url);
                let page_num = notebook.append_page(&wv, Some(&tab_label));
                notebook.set_current_page(Some(page_num));
            }
        };

        let active_webview = {
            let nb = notebook.clone();
            move || -> Option<webkit6::WebView> {
                let idx = nb.current_page()?;
                let widget = nb.nth_page(Some(idx))?;
                widget.downcast::<webkit6::WebView>().ok()
            }
        };

        {
            let get = active_webview.clone();
            btn_back.connect_clicked(move |_| {
                if let Some(wv) = get() {
                    wv.go_back();
                }
            });
        }
        {
            let get = active_webview.clone();
            btn_forward.connect_clicked(move |_| {
                if let Some(wv) = get() {
                    wv.go_forward();
                }
            });
        }
        {
            let get = active_webview.clone();
            btn_reload.connect_clicked(move |_| {
                if let Some(wv) = get() {
                    wv.reload();
                }
            });
        }
        {
            let get = active_webview.clone();
            btn_stop.connect_clicked(move |_| {
                if let Some(wv) = get() {
                    wv.stop_loading();
                }
            });
        }
        {
            let get = active_webview.clone();
            let core_ref = Rc::clone(&core);
            address.connect_activate(move |entry| {
                let raw = entry.text().to_string();
                let resolved = core_ref.borrow().resolve_input(&raw);
                if let Some(wv) = get() {
                    wv.load_uri(&resolved);
                }
            });
        }
        {
            let open = open_native_tab.clone();
            btn_new_tab.connect_clicked(move |_| open("https://www.startpage.com/", false));
        }
        {
            let open = open_native_tab.clone();
            btn_private.connect_clicked(move |_| open("https://www.startpage.com/", true));
        }

        open_native_tab("https://www.startpage.com/", false);
        let _ = rt;

        root.append(&toolbar);
        root.append(&progress);
        root.append(&notebook);

        window.set_child(Some(&root));
        window.present();
    });

    app.run();
}
