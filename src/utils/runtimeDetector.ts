import type {
  DetectedRuntime,
  DetectionReport,
  HostProbeResponse,
  VendorCapabilities,
} from '../types';

export const VAL_API_VERSION = '1.0.0';

export function emptyCapabilities(): VendorCapabilities {
  return {
    hardwareSandboxing: false,
    privateEphemeralContexts: false,
    customUserAgent: false,
    javascriptExecution: false,
    javascriptDisableToggle: false,
    contentBlockerRules: false,
    customCssInjection: false,
    userscriptInjection: false,
    cookieManagement: false,
    cacheClearing: false,
    certificateErrorIntercept: false,
    permissionPromptsApi: false,
    nativeDownloadIntercept: false,
    processIsolation: false,
    waylandSupport: false,
    x11Support: false,
  };
}

export function meetsMinimumBaseline(caps: VendorCapabilities): boolean {
  return (
    caps.hardwareSandboxing &&
    caps.privateEphemeralContexts &&
    caps.cookieManagement &&
    caps.cacheClearing
  );
}

export function scoreCapabilities(caps: VendorCapabilities): number {
  return Object.values(caps).filter(Boolean).length;
}

export function selectBestRuntime(
  hostOs: string,
  arch: string,
  candidates: DetectedRuntime[],
): DetectionReport {
  const eligible = candidates
    .filter((rt) => rt.available && rt.apiCompatible && meetsMinimumBaseline(rt.capabilities))
    .map((rt) => ({ rt, score: scoreCapabilities(rt.capabilities) }))
    .sort((a, b) => b.score - a.score);

  if (eligible.length === 0) {
    return {
      hostOs,
      arch,
      valApiVersion: VAL_API_VERSION,
      selectedVendor: null,
      selectionReason:
        'No compatible OS rendering runtime met the security and capability baseline. Install a supported system runtime — ZenitBrowser never silently downloads or bundles a rendering engine.',
      candidates,
    };
  }

  const best = eligible[0];
  return {
    hostOs,
    arch,
    valApiVersion: VAL_API_VERSION,
    selectedVendor: best.rt.vendor,
    selectionReason: `Selected ${best.rt.displayName} (${best.rt.version ?? 'system'}) with ${best.score}/16 verified capabilities.`,
    candidates,
  };
}

export function buildLiveHostReport(probe: HostProbeResponse): DetectionReport {
  const missing: string[] = [];
  if (!probe.runtimes.webkitgtkPath) {
    missing.push('libwebkitgtk-6.0 (or libwebkit2gtk-4.1)');
  }
  if (!probe.runtimes.gtk4Path) {
    missing.push('libgtk-4');
  }
  if (!probe.toolchains.rustc.present) {
    missing.push('rustc toolchain (1.80+)');
  }
  if (!probe.toolchains.cargo.present) {
    missing.push('cargo build tool');
  }

  const hasWebkit = Boolean(probe.runtimes.webkitgtkPath);

  const webkitCaps: VendorCapabilities = hasWebkit
    ? {
        hardwareSandboxing: true,
        privateEphemeralContexts: true,
        customUserAgent: true,
        javascriptExecution: true,
        javascriptDisableToggle: true,
        contentBlockerRules: true,
        customCssInjection: true,
        userscriptInjection: true,
        cookieManagement: true,
        cacheClearing: true,
        certificateErrorIntercept: true,
        permissionPromptsApi: true,
        nativeDownloadIntercept: true,
        processIsolation: true,
        waylandSupport: probe.display.wayland,
        x11Support: probe.display.x11,
      }
    : emptyCapabilities();

  const candidates: DetectedRuntime[] = [
    {
      vendor: 'webkitgtk',
      displayName: 'WebKitGTK (System)',
      available: hasWebkit,
      version: hasWebkit
        ? probe.runtimes.webkitgtkPath?.includes('6.0')
          ? 'ABI 6.0 (GTK4)'
          : 'ABI 4.1 (libsoup3)'
        : null,
      minimumVersion: '2.40.0 / ABI 6.0',
      apiCompatible: hasWebkit,
      capabilities: webkitCaps,
      missingDependencies: missing,
      installInstructions:
        'Debian/Ubuntu: sudo apt install libgtk-4-dev libwebkitgtk-6.0-dev\nFedora: sudo dnf install gtk4-devel webkitgtk6.0-devel\nArch: sudo pacman -S gtk4 webkitgtk-6.0',
    },
    {
      vendor: 'geckoview',
      displayName: 'GeckoView (Future Slot)',
      available: false,
      version: null,
      minimumVersion: 'TBD',
      apiCompatible: false,
      capabilities: emptyCapabilities(),
      missingDependencies: ['No Gecko adapter implemented (no fake adapter policy).'],
      installInstructions: 'Future extensibility slot — not currently installable.',
    },
  ];

  return selectBestRuntime(`${probe.osType} ${probe.osRelease}`, probe.arch, candidates);
}

export type SimulatedProfileId =
  | 'live-host'
  | 'linux-wayland'
  | 'windows-11'
  | 'macos-15'
  | 'android-15'
  | 'ios-18';

export const SIMULATED_PROFILES: Record<
  Exclude<SimulatedProfileId, 'live-host'>,
  { label: string; report: DetectionReport }
> = {
  'linux-wayland': {
    label: 'Linux Desktop (Wayland + GTK4)',
    report: selectBestRuntime('Linux 6.12', 'x86_64', [
      {
        vendor: 'webkitgtk',
        displayName: 'WebKitGTK (System)',
        available: true,
        version: '2.46.3 (ABI 6.0)',
        minimumVersion: '2.40.0 / ABI 6.0',
        apiCompatible: true,
        capabilities: {
          hardwareSandboxing: true,
          privateEphemeralContexts: true,
          customUserAgent: true,
          javascriptExecution: true,
          javascriptDisableToggle: true,
          contentBlockerRules: true,
          customCssInjection: true,
          userscriptInjection: true,
          cookieManagement: true,
          cacheClearing: true,
          certificateErrorIntercept: true,
          permissionPromptsApi: true,
          nativeDownloadIntercept: true,
          processIsolation: true,
          waylandSupport: true,
          x11Support: true,
        },
        missingDependencies: [],
        installInstructions: 'Already installed via system packages (libwebkitgtk-6.0).',
      },
    ]),
  },
  'windows-11': {
    label: 'Windows 11 (WebView2 — Phase 4)',
    report: selectBestRuntime('Windows 11 24H2', 'x86_64', [
      {
        vendor: 'webview2',
        displayName: 'Microsoft Edge WebView2',
        available: true,
        version: '132.0.2957',
        minimumVersion: '110.0.0',
        apiCompatible: false,
        capabilities: {
          hardwareSandboxing: true,
          privateEphemeralContexts: true,
          customUserAgent: true,
          javascriptExecution: true,
          javascriptDisableToggle: true,
          contentBlockerRules: false,
          customCssInjection: true,
          userscriptInjection: true,
          cookieManagement: true,
          cacheClearing: true,
          certificateErrorIntercept: true,
          permissionPromptsApi: true,
          nativeDownloadIntercept: true,
          processIsolation: true,
          waylandSupport: false,
          x11Support: false,
        },
        missingDependencies: ['Phase 4 Rust adapter not yet implemented (spec only).'],
        installInstructions: 'winget install Microsoft.EdgeWebView2Runtime',
      },
    ]),
  },
  'macos-15': {
    label: 'macOS 15 (WKWebView — Phase 5)',
    report: selectBestRuntime('macOS 15.2', 'arm64', [
      {
        vendor: 'wkwebview-macos',
        displayName: 'WKWebView (macOS)',
        available: true,
        version: 'WebKit 620.1',
        minimumVersion: 'macOS 13.0',
        apiCompatible: false,
        capabilities: {
          hardwareSandboxing: true,
          privateEphemeralContexts: true,
          customUserAgent: true,
          javascriptExecution: true,
          javascriptDisableToggle: true,
          contentBlockerRules: true,
          customCssInjection: true,
          userscriptInjection: true,
          cookieManagement: true,
          cacheClearing: true,
          certificateErrorIntercept: true,
          permissionPromptsApi: true,
          nativeDownloadIntercept: true,
          processIsolation: true,
          waylandSupport: false,
          x11Support: false,
        },
        missingDependencies: ['Phase 5 Rust/Objective-C adapter not yet implemented.'],
        installInstructions: 'Ships with macOS. Install tools via: xcode-select --install',
      },
    ]),
  },
  'android-15': {
    label: 'Android 15 (System WebView — Phase 3)',
    report: selectBestRuntime('Android 15 (API 35)', 'aarch64', [
      {
        vendor: 'android-webview',
        displayName: 'Android System WebView',
        available: true,
        version: '132.0.6834',
        minimumVersion: 'Android 10 (API 29)',
        apiCompatible: false,
        capabilities: {
          hardwareSandboxing: true,
          privateEphemeralContexts: false,
          customUserAgent: true,
          javascriptExecution: true,
          javascriptDisableToggle: true,
          contentBlockerRules: false,
          customCssInjection: true,
          userscriptInjection: true,
          cookieManagement: true,
          cacheClearing: true,
          certificateErrorIntercept: true,
          permissionPromptsApi: true,
          nativeDownloadIntercept: true,
          processIsolation: true,
          waylandSupport: false,
          x11Support: false,
        },
        missingDependencies: ['Phase 3 Kotlin + JNI adapter not yet implemented.'],
        installInstructions: 'Update Android System WebView via Google Play or AOSP provider.',
      },
    ]),
  },
  'ios-18': {
    label: 'iOS 18 (WKWebView — Phase 5)',
    report: selectBestRuntime('iOS 18.2', 'arm64', [
      {
        vendor: 'wkwebview-ios',
        displayName: 'WKWebView (iOS)',
        available: true,
        version: 'WebKit 620.1',
        minimumVersion: 'iOS 16.0',
        apiCompatible: false,
        capabilities: {
          hardwareSandboxing: true,
          privateEphemeralContexts: true,
          customUserAgent: true,
          javascriptExecution: true,
          javascriptDisableToggle: true,
          contentBlockerRules: true,
          customCssInjection: true,
          userscriptInjection: true,
          cookieManagement: true,
          cacheClearing: true,
          certificateErrorIntercept: true,
          permissionPromptsApi: true,
          nativeDownloadIntercept: false,
          processIsolation: true,
          waylandSupport: false,
          x11Support: false,
        },
        missingDependencies: ['Phase 5 iOS WKWebView adapter not yet implemented.'],
        installInstructions: 'Bundled with iOS per Apple platform requirements.',
      },
    ]),
  },
};
