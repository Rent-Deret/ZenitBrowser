export interface ArchitectureLayer {
  id: string;
  order: string;
  title: string;
  path: string;
  summary: string;
  responsibilities: string[];
  dependencies: string[];
}

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    id: 'shell',
    order: 'Layer 1',
    title: 'Zenit Shell',
    path: 'apps/*',
    summary: 'Modular user interface hosting tabs, omnibox, bookmarks, history, downloads, and settings.',
    responsibilities: [
      'Tab strip with private session indicators and closed-tab restoration',
      'Address bar with HTTPS-first state and search engine routing',
      'Settings, bookmarks manager, download queue, and customization UI',
    ],
    dependencies: ['zenit-core'],
  },
  {
    id: 'core',
    order: 'Layer 2',
    title: 'Zenit Core',
    path: 'crates/zenit-core',
    summary: 'Shared Rust browser coordinator kept strictly independent of platform rendering engines.',
    responsibilities: [
      'Tab, session, and navigation lifecycle management',
      'Search engine URL resolution and HTTPS-first pipeline',
      'Private session separation and event coordination',
    ],
    dependencies: ['zenit-vendor-api', 'zenit-runtime-detector', 'zenit-security', 'zenit-storage', 'zenit-download'],
  },
  {
    id: 'val',
    order: 'Layer 3',
    title: 'Vendor Abstraction Layer',
    path: 'crates/zenit-vendor-api',
    summary: 'Versioned BrowserVendor trait (v1.0.0) with explicit capability negotiation.',
    responsibilities: [
      'Standardizes initialize, create_view, navigate, reload, go_back, go_forward, stop_loading',
      'Covers execute_script, set_user_agent, manage_permissions, clear_cache, clear_cookies, destroy_view',
      'Prevents platform WebView types from leaking into Zenit Core',
    ],
    dependencies: ['async-trait', 'serde', 'url', 'uuid'],
  },
  {
    id: 'adapter',
    order: 'Layer 4',
    title: 'Native Rendering Adapter',
    path: 'vendors/*',
    summary: 'Platform-specific bridge translating VAL calls to the host operating system WebView API.',
    responsibilities: [
      'WebKitGTK adapter prototype source for Linux (GTK4 + Wayland/X11)',
      'Interface specifications for Android WebView, Edge WebView2, WKWebView, and GeckoView',
      'Returns UnsupportedCapability explicitly rather than faking parity',
    ],
    dependencies: ['zenit-vendor-api', 'zenit-runtime-detector'],
  },
  {
    id: 'runtime',
    order: 'Layer 5',
    title: 'Operating System Runtime',
    path: 'Host OS',
    summary: 'System-installed rendering engine managed and patched by the operating system.',
    responsibilities: [
      'Zero bundled Chromium, Blink, Gecko, or private WebKit binaries',
      'Preserves native OS sandboxing and security updates',
      'Dynamically probed at launch by zenit-runtime-detector',
    ],
    dependencies: ['None (provided by OS)'],
  },
];

export interface CompatibilityRow {
  platform: string;
  adapter: string;
  runtime: string;
  minimumVersion: string;
  phase: string;
  status: string;
}

export const COMPATIBILITY_MATRIX: CompatibilityRow[] = [
  {
    platform: 'Linux (Wayland / X11)',
    adapter: 'vendors/webkitgtk',
    runtime: 'System WebKitGTK 6.0 / 4.1',
    minimumVersion: '2.40.0 / ABI 6.0',
    phase: 'Phase 1–2',
    status: 'Prototype Source',
  },
  {
    platform: 'Android',
    adapter: 'apps/android',
    runtime: 'Android System WebView',
    minimumVersion: 'Android 10 (API 29)',
    phase: 'Phase 3',
    status: 'Tester Source (Uncompiled)',
  },
  {
    platform: 'Windows 10 / 11',
    adapter: 'vendors/webview2',
    runtime: 'Edge WebView2 Evergreen',
    minimumVersion: '110.0.0',
    phase: 'Phase 4',
    status: 'Planned (Spec)',
  },
  {
    platform: 'macOS',
    adapter: 'vendors/wkwebview',
    runtime: 'Apple WKWebView',
    minimumVersion: 'macOS 13.0',
    phase: 'Phase 5',
    status: 'Planned (Spec)',
  },
  {
    platform: 'iOS',
    adapter: 'vendors/wkwebview',
    runtime: 'Apple WKWebView',
    minimumVersion: 'iOS 16.0',
    phase: 'Phase 5',
    status: 'Planned (Spec)',
  },
  {
    platform: 'Gecko Extensibility',
    adapter: 'vendors/gecko',
    runtime: 'GeckoView / Gecko',
    minimumVersion: 'TBD',
    phase: 'Future',
    status: 'Slot Only',
  },
];

export interface VendorMethodRow {
  method: string;
  purpose: string;
  webkitgtk: 'Supported' | 'Partial' | 'Unsupported' | 'Planned';
  android: 'Supported' | 'Partial' | 'Unsupported' | 'Planned';
  webview2: 'Supported' | 'Partial' | 'Unsupported' | 'Planned';
  wkwebview: 'Supported' | 'Partial' | 'Unsupported' | 'Planned';
}

export const VENDOR_API_METHODS: VendorMethodRow[] = [
  { method: 'initialize()', purpose: 'Probe & bind host OS runtime', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'create_view()', purpose: 'Spawn sandboxed WebView instance', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'navigate()', purpose: 'Load validated http/https/about URL', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'reload()', purpose: 'Reload active view (optional cache bypass)', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'go_back() / go_forward()', purpose: 'Step native history stack', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'stop_loading()', purpose: 'Abort active document load', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'execute_script()', purpose: 'Run script in isolated JS world', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'set_user_agent()', purpose: 'Switch desktop, mobile, or custom UA', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'manage_permissions()', purpose: 'Apply per-origin permission decision', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'clear_cache()', purpose: 'Wipe disk/memory HTTP cache', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'clear_cookies()', purpose: 'Delete persistent or view cookies', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
  { method: 'destroy_view()', purpose: 'Release native handle & ephemeral data', webkitgtk: 'Supported', android: 'Planned', webview2: 'Planned', wkwebview: 'Planned' },
];

export const SQLITE_SCHEMA_TABLES = [
  {
    name: 'schema_migrations',
    columns: 'version INTEGER PK, applied_at INTEGER NOT NULL',
    purpose: 'Tracks schema version for portable cross-platform upgrades (current: v1).',
  },
  {
    name: 'bookmarks',
    columns: 'id TEXT PK, title TEXT, url TEXT, folder TEXT, created_at INTEGER',
    purpose: 'Engine-independent bookmark tree supporting JSON and Netscape HTML export.',
  },
  {
    name: 'history',
    columns: 'id TEXT PK, title TEXT, url TEXT, visited_at INTEGER',
    purpose: 'Standard-session browsing history. Private sessions never write here.',
  },
  {
    name: 'sessions',
    columns: 'id TEXT PK, name TEXT, active_tab_id TEXT, updated_at INTEGER',
    purpose: 'Restorable window and session metadata.',
  },
  {
    name: 'tabs',
    columns: 'id TEXT PK, session_id TEXT FK, title TEXT, url TEXT, position INTEGER',
    purpose: 'Ordered tabs linked to a persistent session.',
  },
  {
    name: 'settings',
    columns: 'key TEXT PK, value_json TEXT',
    purpose: 'Search engine, UA mode, custom CSS, and security policies.',
  },
  {
    name: 'permissions',
    columns: 'origin TEXT, kind TEXT, decision TEXT, PK(origin, kind)',
    purpose: 'Per-site camera, microphone, geolocation, JS, and cookie isolation.',
  },
];
