export type SearchEngineId = 'startpage' | 'google' | 'duckduckgo' | 'brave' | 'ecosia';

export type VendorId =
  | 'webkitgtk'
  | 'android-webview'
  | 'webview2'
  | 'wkwebview-macos'
  | 'wkwebview-ios'
  | 'geckoview';

export type PermissionDecision = 'allow' | 'deny' | 'prompt';

export type PermissionKey =
  | 'camera'
  | 'microphone'
  | 'geolocation'
  | 'notifications'
  | 'javascript'
  | 'cookies';

export type AppSection =
  | 'browser'
  | 'runtime'
  | 'architecture'
  | 'repository'
  | 'security';

export interface SecurityPolicy {
  httpsFirst: boolean;
  blockTrackers: boolean;
  blockAds: boolean;
  blockThirdPartyCookies: boolean;
  enforceSandbox: boolean;
  warnExecutableDownloads: boolean;
}

export interface Userscript {
  id: string;
  name: string;
  matchPattern: string;
  code: string;
  enabled: boolean;
}

export type MenuPlatform = 'web' | 'linux' | 'windows' | 'macos' | 'android' | 'ios';

export type MenuCategory = 'basic' | 'webpage' | 'advanced';

export interface MenuItemCustomization {
  id: string;
  page: 0 | 1 | 2;
  order: number;
  enabled: boolean;
}

export interface MenuStateSettings {
  lastPage: 0 | 1 | 2;
  items: MenuItemCustomization[];
}

export interface SavedPageItem {
  id: string;
  title: string;
  url: string;
  html: string;
  bytes: number;
  savedAt: number;
}

export interface NetworkLogEntry {
  id: string;
  timestamp: number;
  method: 'GET' | 'NAV';
  url: string;
  status: number | null;
  type: 'inspect' | 'source' | 'navigation';
  note: string;
}

export interface BrowserSettings {
  homepage: string;
  searchEngine: SearchEngineId;
  darkMode: boolean;
  mobileUserAgent: boolean;
  customUserAgent: string;
  javascriptEnabled: boolean;
  showImages: boolean;
  zoomPercent: number;
  customCss: string;
  blockedBypassOrigins: string[];
  customAdBlockRules: string[];
  menuState: MenuStateSettings;
  security: SecurityPolicy;
  userscripts: Userscript[];
}

export type TabLifecycleState = 'idle' | 'loading' | 'loaded' | 'frame-blocked' | 'error';

export interface UrlInspectResponse {
  ok: boolean;
  reachable?: boolean;
  finalUrl?: string;
  status?: number | null;
  contentType?: string;
  title?: string | null;
  https?: boolean;
  xFrameOptions?: string | null;
  cspFrameAncestors?: string | null;
  embeddable?: boolean;
  frameReason?: string | null;
  error?: string | null;
}

export interface PageSourceResponse {
  ok: boolean;
  url?: string;
  finalUrl?: string;
  status?: number | null;
  contentType?: string;
  title?: string | null;
  bytes?: number;
  truncated?: boolean;
  html?: string;
  error?: string | null;
}

export interface TabRecord {
  id: string;
  title: string;
  url: string;
  historyStack: string[];
  historyIndex: number;
  privateMode: boolean;
  upgradedFromHttp: boolean;
  lifecycle: TabLifecycleState;
  loadProgress: number;
  lastHttpStatus: number | null;
  frameBlockedReason: string | null;
  xFrameOptions: string | null;
  cspFrameAncestors: string | null;
  blockedRequestsVerified: number | null;
  lastActiveAt: number;
  createdAt: number;
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  folder: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export type DownloadStatus =
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'cancelled'
  | 'quarantined';

export interface DownloadEntry {
  id: string;
  filename: string;
  url: string;
  totalBytes: number;
  receivedBytes: number;
  status: DownloadStatus;
  riskFlagged: boolean;
  createdAt: number;
}

export interface SitePermissionRow {
  origin: string;
  camera: PermissionDecision;
  microphone: PermissionDecision;
  geolocation: PermissionDecision;
  notifications: PermissionDecision;
  javascript: PermissionDecision;
  cookies: PermissionDecision;
}

export interface VendorCapabilities {
  hardwareSandboxing: boolean;
  privateEphemeralContexts: boolean;
  customUserAgent: boolean;
  javascriptExecution: boolean;
  javascriptDisableToggle: boolean;
  contentBlockerRules: boolean;
  customCssInjection: boolean;
  userscriptInjection: boolean;
  cookieManagement: boolean;
  cacheClearing: boolean;
  certificateErrorIntercept: boolean;
  permissionPromptsApi: boolean;
  nativeDownloadIntercept: boolean;
  processIsolation: boolean;
  waylandSupport: boolean;
  x11Support: boolean;
}

export interface DetectedRuntime {
  vendor: VendorId;
  displayName: string;
  available: boolean;
  version: string | null;
  minimumVersion: string;
  apiCompatible: boolean;
  capabilities: VendorCapabilities;
  missingDependencies: string[];
  installInstructions: string;
}

export interface DetectionReport {
  hostOs: string;
  arch: string;
  valApiVersion: string;
  selectedVendor: VendorId | null;
  selectionReason: string;
  candidates: DetectedRuntime[];
}

export interface HostProbeResponse {
  probedAt: string;
  osPlatform: string;
  osType: string;
  osRelease: string;
  arch: string;
  hostname: string;
  display: {
    wayland: boolean;
    x11: boolean;
  };
  runtimes: {
    webkitgtkPath: string | null;
    gtk4Path: string | null;
  };
  toolchains: {
    rustc: { present: boolean; path: string | null };
    cargo: { present: boolean; path: string | null };
    pkgConfig: { present: boolean; path: string | null };
    sqlite3: { present: boolean; path: string | null };
    node: { present: boolean; path: string | null };
  };
}

export interface RepoNode {
  name: string;
  path: string;
  type: 'dir' | 'file';
  size?: number;
  children?: RepoNode[];
}
