import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FolderGit2,
  Layers,
  Power,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_MENU_REGISTRY,
  MENU_PAGE_LABELS,
  ZOOM_PRESETS,
  createDefaultMenuState,
  moveMenuItemOrder,
  moveMenuItemToPage,
  toggleMenuItemEnabled,
} from '../menu/menuRegistry';
import type {
  AppSection,
  BrowserSettings,
  MenuStateSettings,
  NetworkLogEntry,
  PageSourceResponse,
  SavedPageItem,
} from '../types';
import { DESKTOP_UA, MOBILE_UA, extractOrigin } from '../utils/browserEngine';

export type FeatureSheetId =
  | null
  | 'source'
  | 'saved-pages'
  | 'network-log'
  | 'user-agent'
  | 'qr'
  | 'mark-ad'
  | 'zoom'
  | 'clear-data'
  | 'customize-menu'
  | 'tools'
  | 'power';

interface BrowserFeatureSheetsProps {
  activeSheet: FeatureSheetId;
  focusMenuItemId: string | null;
  currentUrl: string;
  currentTitle: string;
  sourceState: {
    loading: boolean;
    data: PageSourceResponse | null;
  };
  savedPages: SavedPageItem[];
  networkLog: NetworkLogEntry[];
  settings: BrowserSettings;
  onClose: () => void;
  onRefreshSource: () => void;
  onOpenSavedPage: (item: SavedPageItem) => void;
  onDeleteSavedPage: (id: string) => void;
  onClearNetworkLog: () => void;
  onUpdateSettings: (patch: Partial<BrowserSettings>) => void;
  onNavigateFromQr: (url: string) => void;
  onClearData: (opts: {
    history: boolean;
    savedPages: boolean;
    cache: boolean;
    cookies: boolean;
    adRules: boolean;
    resetAll: boolean;
  }) => void;
  onOpenWorkspaceSection: (section: AppSection) => void;
  onCloseActiveTab: () => void;
  onClosePrivateTabs: () => void;
  onResetSessionHome: () => void;
  onShowNotice: (msg: string) => void;
}

export function BrowserFeatureSheets({
  activeSheet,
  focusMenuItemId,
  currentUrl,
  currentTitle,
  sourceState,
  savedPages,
  networkLog,
  settings,
  onClose,
  onRefreshSource,
  onOpenSavedPage,
  onDeleteSavedPage,
  onClearNetworkLog,
  onUpdateSettings,
  onNavigateFromQr,
  onClearData,
  onOpenWorkspaceSection,
  onCloseActiveTab,
  onClosePrivateTabs,
  onResetSessionHome,
  onShowNotice,
}: BrowserFeatureSheetsProps) {
  const [copiedSource, setCopiedSource] = useState(false);
  const [uaDraft, setUaDraft] = useState(settings.customUserAgent);
  const [adRuleDraft, setAdRuleDraft] = useState(extractOrigin(currentUrl));
  const [clearOpts, setClearOpts] = useState({
    history: true,
    savedPages: false,
    cache: true,
    cookies: false,
    adRules: false,
    resetAll: false,
  });
  const [qrStatus, setQrStatus] = useState<string | null>(null);
  const [qrResult, setQrResult] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [customPageTab, setCustomPageTab] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    setUaDraft(settings.customUserAgent);
  }, [settings.customUserAgent, activeSheet]);

  useEffect(() => {
    if (activeSheet === 'mark-ad') {
      try {
        const host = new URL(currentUrl).hostname.replace(/^www\./, '');
        setAdRuleDraft(host);
      } catch {
        setAdRuleDraft('');
      }
    }
  }, [activeSheet, currentUrl]);

  useEffect(() => {
    if (activeSheet === 'customize-menu' && focusMenuItemId) {
      const entry = settings.menuState.items.find((i) => i.id === focusMenuItemId);
      if (entry) setCustomPageTab(entry.page);
    }
  }, [activeSheet, focusMenuItemId, settings.menuState.items]);

  // Camera lifecycle for QR scanner
  useEffect(() => {
    if (activeSheet !== 'qr') return;
    let stream: MediaStream | null = null;
    let active = true;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setQrStatus('Camera API unavailable in this browser runtime.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setQrStatus(
            'Camera active. Automatic BarcodeDetector is unsupported in this web engine; enter a URL manually or use the native Android app.',
          );
          return;
        }
        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
        setQrStatus('Point the camera at a QR code…');

        const scan = async () => {
          if (!active || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              setQrResult(codes[0].rawValue);
              setQrStatus('QR code detected.');
              return;
            }
          } catch {
            // Keep scanning
          }
          window.setTimeout(() => {
            if (active) void scan();
          }, 400);
        };
        void scan();
      } catch {
        setQrStatus(
          'Camera permission denied or no camera device available. Use the native Android/iOS build for integrated scanning.',
        );
      }
    }

    void startCamera();
    return () => {
      active = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [activeSheet]);

  if (!activeSheet) return null;

  const sheetTitle: Record<Exclude<FeatureSheetId, null>, string> = {
    source: 'Page Source',
    'saved-pages': 'Saved Pages',
    'network-log': 'Network Log',
    'user-agent': 'User-Agent',
    qr: 'Scan QR Code',
    'mark-ad': 'Mark as Advertisement',
    zoom: 'Page Zoom',
    'clear-data': 'Clear Browsing Data',
    'customize-menu': 'Customize Menu',
    tools: 'Browser Tools',
    power: 'Session & Power',
  };

  const handleCopySource = async () => {
    if (!sourceState.data?.html) return;
    try {
      await navigator.clipboard.writeText(sourceState.data.html);
      setCopiedSource(true);
      setTimeout(() => setCopiedSource(false), 1500);
    } catch {
      onShowNotice('Clipboard access blocked in this context.');
    }
  };

  const handleDownloadSource = () => {
    if (!sourceState.data?.html) return;
    const blob = new Blob([sourceState.data.html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(currentTitle || 'page').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateMenuState = (next: MenuStateSettings) => {
    onUpdateSettings({ menuState: next });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={sheetTitle[activeSheet]}
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[1px]"
      />
      <div
        className={`relative z-10 w-full ${
          activeSheet === 'source' ? 'max-w-[780px]' : 'max-w-[460px]'
        } max-h-[82vh] flex flex-col rounded-[20px] border border-[#DCE1EA] dark:border-[#272D38] bg-white dark:bg-[#11151D] text-[#0F172A] dark:text-[#E8ECF3] shadow-2xl overflow-hidden`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#DCE1EA] dark:border-[#272D38]">
          <h2 className="text-[14px] font-semibold">{sheetTitle[activeSheet]}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="p-1.5 rounded-full text-[#5A6475] dark:text-[#8993A3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 text-[13px]">
          {activeSheet === 'source' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A6475] dark:text-[#8993A3]">
                <span className="font-mono truncate max-w-[360px]">{currentUrl}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onRefreshSource}
                    className="px-2.5 py-1 rounded-md border border-[#DCE1EA] dark:border-[#272D38] text-[#0F172A] dark:text-[#E8ECF3]"
                  >
                    Refresh
                  </button>
                  <button
                    type="button"
                    disabled={!sourceState.data?.html}
                    onClick={() => void handleCopySource()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#DCE1EA] dark:border-[#272D38] disabled:opacity-40"
                  >
                    {copiedSource ? <Check className="w-3.5 h-3.5 text-[#36C98A]" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy
                  </button>
                  <button
                    type="button"
                    disabled={!sourceState.data?.html}
                    onClick={handleDownloadSource}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#2563EB] dark:bg-[#68A9FF] text-white dark:text-[#080A0F] font-medium disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Save .html
                  </button>
                </div>
              </div>
              {sourceState.loading ? (
                <p className="py-8 text-center text-[#5A6475] dark:text-[#8993A3]">
                  Fetching HTML source…
                </p>
              ) : sourceState.data?.ok && sourceState.data.html ? (
                <>
                  <p className="text-[11px] font-mono text-[#5A6475] dark:text-[#8993A3]">
                    HTTP {sourceState.data.status} · {(sourceState.data.bytes ?? 0).toLocaleString()} bytes
                    {sourceState.data.truncated ? ' (truncated to 256 KB)' : ''}
                  </p>
                  <pre className="p-3 rounded-lg border border-[#DCE1EA] dark:border-[#272D38] bg-[#F4F6F9] dark:bg-[#080A0F] font-mono text-[11px] leading-relaxed overflow-auto max-h-[55vh] whitespace-pre-wrap break-all">
                    {sourceState.data.html}
                  </pre>
                </>
              ) : (
                <p className="p-3 rounded-lg border border-[#DCE1EA] dark:border-[#272D38] text-[#E66A72] text-[12px]">
                  {sourceState.data?.error ?? 'No HTML source available for this URL.'}
                </p>
              )}
            </>
          )}

          {activeSheet === 'saved-pages' && (
            savedPages.length === 0 ? (
              <p className="py-8 text-center text-[12px] text-[#5A6475] dark:text-[#8993A3]">
                No offline pages saved yet. Use Save Page from Page 2 of the bottom menu.
              </p>
            ) : (
              <ul className="divide-y divide-[#DCE1EA] dark:divide-[#272D38]">
                {savedPages.map((page) => (
                  <li key={page.id} className="py-2.5 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenSavedPage(page)}
                      className="min-w-0 text-left flex-1"
                    >
                      <div className="font-medium truncate">{page.title}</div>
                      <div className="text-[11px] font-mono text-[#5A6475] dark:text-[#8993A3] truncate">
                        {page.url}
                      </div>
                      <div className="text-[11px] text-[#5A6475] dark:text-[#8993A3] tabular-nums">
                        {(page.bytes / 1024).toFixed(1)} KB · {new Date(page.savedAt).toLocaleString()}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete saved page ${page.title}`}
                      onClick={() => onDeleteSavedPage(page.id)}
                      className="p-1.5 rounded-md text-[#5A6475] dark:text-[#8993A3] hover:text-[#E66A72]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}

          {activeSheet === 'network-log' && (
            <>
              <div className="flex items-center justify-between text-[11px] text-[#5A6475] dark:text-[#8993A3]">
                <span>Real navigation & server probe requests ({networkLog.length})</span>
                {networkLog.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearNetworkLog}
                    className="text-[#2563EB] dark:text-[#68A9FF]"
                  >
                    Clear log
                  </button>
                )}
              </div>
              <p className="text-[11px] text-[#5A6475] dark:text-[#8993A3]">
                Cross-origin iframe subresources cannot be intercepted in web mode; native WebKitGTK/Android adapters log full WebResourceRequest traffic.
              </p>
              {networkLog.length === 0 ? (
                <p className="py-6 text-center text-[12px] text-[#5A6475] dark:text-[#8993A3]">
                  No network events recorded in this session yet.
                </p>
              ) : (
                <ul className="divide-y divide-[#DCE1EA] dark:divide-[#272D38] font-mono text-[11px]">
                  {networkLog.map((entry) => (
                    <li key={entry.id} className="py-2 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#2563EB] dark:text-[#68A9FF]">
                          {entry.method} · {entry.type}
                        </span>
                        <span
                          className={
                            entry.status && entry.status >= 200 && entry.status < 400
                              ? 'text-[#36C98A]'
                              : 'text-[#8993A3]'
                          }
                        >
                          {entry.status ?? '—'}
                        </span>
                      </div>
                      <div className="truncate text-[#0F172A] dark:text-[#E8ECF3]">{entry.url}</div>
                      {entry.note && (
                        <div className="text-[10px] text-[#5A6475] dark:text-[#8993A3]">
                          {entry.note}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {activeSheet === 'user-agent' && (
            <div className="space-y-3">
              <p className="text-[12px] text-[#5A6475] dark:text-[#8993A3]">
                Applied directly by native WebKitGTK / WebView2 / Android adapters. Web iframes always transmit the host browser UA.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ mobileUserAgent: false, customUserAgent: '' });
                    setUaDraft('');
                    onShowNotice('Target UA set to Desktop.');
                  }}
                  className={`px-3 py-2 rounded-lg border text-[12px] font-medium ${
                    !settings.mobileUserAgent && !settings.customUserAgent
                      ? 'border-[#2563EB] dark:border-[#68A9FF] text-[#2563EB] dark:text-[#68A9FF] bg-[#2563EB]/8 dark:bg-[#68A9FF]/10'
                      : 'border-[#DCE1EA] dark:border-[#272D38]'
                  }`}
                >
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateSettings({ mobileUserAgent: true, customUserAgent: '' });
                    setUaDraft('');
                    onShowNotice('Target UA set to Mobile.');
                  }}
                  className={`px-3 py-2 rounded-lg border text-[12px] font-medium ${
                    settings.mobileUserAgent && !settings.customUserAgent
                      ? 'border-[#2563EB] dark:border-[#68A9FF] text-[#2563EB] dark:text-[#68A9FF] bg-[#2563EB]/8 dark:bg-[#68A9FF]/10'
                      : 'border-[#DCE1EA] dark:border-[#272D38]'
                  }`}
                >
                  Mobile
                </button>
              </div>
              <div className="space-y-1">
                <label htmlFor="custom-ua-input" className="text-[11px] text-[#5A6475] dark:text-[#8993A3]">
                  Custom User-Agent string
                </label>
                <textarea
                  id="custom-ua-input"
                  rows={3}
                  value={uaDraft}
                  onChange={(e) => setUaDraft(e.target.value)}
                  placeholder={settings.mobileUserAgent ? MOBILE_UA : DESKTOP_UA}
                  className="w-full p-2.5 rounded-lg border border-[#DCE1EA] dark:border-[#272D38] bg-[#F4F6F9] dark:bg-[#080A0F] font-mono text-[11px]"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({ customUserAgent: uaDraft.trim() });
                  onShowNotice('Custom User-Agent saved.');
                  onClose();
                }}
                className="w-full py-2 rounded-lg bg-[#2563EB] dark:bg-[#68A9FF] text-white dark:text-[#080A0F] font-medium text-[13px]"
              >
                Save User-Agent
              </button>
            </div>
          )}

          {activeSheet === 'qr' && (
            <div className="space-y-3">
              <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-[#272D38] flex items-center justify-center">
                <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
              </div>
              <p className="text-[12px] text-[#5A6475] dark:text-[#8993A3]">
                {qrStatus ?? 'Initializing camera…'}
              </p>
              {qrResult && (
                <div className="p-2.5 rounded-lg border border-[#36C98A]/50 bg-[#36C98A]/10 flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] truncate">{qrResult}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateFromQr(qrResult);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#36C98A] text-[#080A0F] text-[11px] font-semibold shrink-0"
                  >
                    <ExternalLink className="w-3 h-3" /> Open
                  </button>
                </div>
              )}
            </div>
          )}

          {activeSheet === 'mark-ad' && (
            <div className="space-y-3">
              <p className="text-[12px] text-[#5A6475] dark:text-[#8993A3]">
                Add a custom domain or URL pattern to the ZenitBrowser content blocker rule list.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = adRuleDraft.trim().toLowerCase();
                  if (!clean) return;
                  if (settings.customAdBlockRules.includes(clean)) {
                    onShowNotice('Rule already exists.');
                    return;
                  }
                  onUpdateSettings({
                    customAdBlockRules: [clean, ...settings.customAdBlockRules],
                  });
                  setAdRuleDraft('');
                  onShowNotice(`Added blocking rule: ${clean}`);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={adRuleDraft}
                  onChange={(e) => setAdRuleDraft(e.target.value)}
                  placeholder="ads.example.com"
                  className="flex-1 px-3 py-2 rounded-lg border border-[#DCE1EA] dark:border-[#272D38] bg-[#F4F6F9] dark:bg-[#080A0F] font-mono text-[12px]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-[#2563EB] dark:bg-[#68A9FF] text-white dark:text-[#080A0F] font-medium text-[12px]"
                >
                  Block
                </button>
              </form>
              {settings.customAdBlockRules.length > 0 && (
                <ul className="divide-y divide-[#DCE1EA] dark:divide-[#272D38] font-mono text-[11px]">
                  {settings.customAdBlockRules.map((rule) => (
                    <li key={rule} className="py-1.5 flex items-center justify-between gap-2">
                      <span className="truncate">{rule}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            customAdBlockRules: settings.customAdBlockRules.filter((r) => r !== rule),
                          })
                        }
                        className="text-[#E66A72] text-[11px]"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeSheet === 'zoom' && (
            <div className="space-y-4">
              <div className="text-center font-mono text-[28px] font-semibold tabular-nums text-[#2563EB] dark:text-[#68A9FF]">
                {settings.zoomPercent}%
              </div>
              <input
                type="range"
                min={65}
                max={150}
                step={5}
                value={settings.zoomPercent}
                aria-label="Page zoom slider"
                onChange={(e) => onUpdateSettings({ zoomPercent: Number(e.target.value) })}
                className="w-full accent-[#68A9FF]"
              />
              <div className="grid grid-cols-3 gap-2">
                {ZOOM_PRESETS.map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => onUpdateSettings({ zoomPercent: z })}
                    className={`py-2 rounded-lg border font-mono text-[12px] ${
                      settings.zoomPercent === z
                        ? 'border-[#2563EB] dark:border-[#68A9FF] text-[#2563EB] dark:text-[#68A9FF] bg-[#2563EB]/10 dark:bg-[#68A9FF]/12'
                        : 'border-[#DCE1EA] dark:border-[#272D38]'
                    }`}
                  >
                    {z}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeSheet === 'clear-data' && (
            <div className="space-y-3">
              {[
                { key: 'history', label: 'Browsing history' },
                { key: 'savedPages', label: 'Saved offline pages' },
                { key: 'cache', label: 'Cache (active profile)' },
                { key: 'cookies', label: 'Cookies (non-private)' },
                { key: 'adRules', label: 'Custom ad-block rules & exemptions' },
                { key: 'resetAll', label: 'Reset entire local profile to defaults' },
              ].map(({ key, label }) => {
                const k = key as keyof typeof clearOpts;
                return (
                  <label key={key} className="flex items-center gap-2.5 text-[13px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={clearOpts[k]}
                      onChange={(e) => setClearOpts((prev) => ({ ...prev, [k]: e.target.checked }))}
                      className="rounded accent-[#E66A72]"
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  onClearData(clearOpts);
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-[#E66A72] text-white font-medium text-[13px]"
              >
                Clear selected data
              </button>
            </div>
          )}

          {activeSheet === 'customize-menu' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex gap-1">
                  {([0, 1, 2] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCustomPageTab(p)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${
                        customPageTab === p
                          ? 'bg-[#2563EB]/12 dark:bg-[#68A9FF]/15 text-[#2563EB] dark:text-[#68A9FF]'
                          : 'text-[#5A6475] dark:text-[#8993A3]'
                      }`}
                    >
                      Page {p + 1}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    updateMenuState(createDefaultMenuState());
                    onShowNotice('Bottom menu restored to defaults.');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#2563EB] dark:text-[#68A9FF]"
                >
                  <RotateCcw className="w-3 h-3" /> Reset
                </button>
              </div>
              <p className="text-[11px] text-[#5A6475] dark:text-[#8993A3]">
                {MENU_PAGE_LABELS[customPageTab]} — changes save automatically.
              </p>
              <ul className="divide-y divide-[#DCE1EA] dark:divide-[#272D38]">
                {settings.menuState.items
                  .filter((i) => i.page === customPageTab)
                  .sort((a, b) => a.order - b.order)
                  .map((custom, idx, arr) => {
                    const def = DEFAULT_MENU_REGISTRY.find((d) => d.id === custom.id);
                    if (!def) return null;
                    const highlighted = focusMenuItemId === custom.id;
                    return (
                      <li
                        key={custom.id}
                        className={`py-2 flex items-center justify-between gap-2 ${
                          highlighted ? 'bg-[#68A9FF]/10 -mx-2 px-2 rounded' : ''
                        }`}
                      >
                        <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={custom.enabled}
                            disabled={custom.id === 'customize-menu'}
                            onChange={() =>
                              updateMenuState(toggleMenuItemEnabled(settings.menuState, custom.id))
                            }
                            className="accent-[#68A9FF]"
                          />
                          <span className="text-[12px] truncate">{def.label}</span>
                        </label>
                        <div className="flex items-center gap-1 shrink-0">
                          <select
                            aria-label={`Move ${def.label} to page`}
                            value={custom.page}
                            onChange={(e) =>
                              updateMenuState(
                                moveMenuItemToPage(
                                  settings.menuState,
                                  custom.id,
                                  Number(e.target.value) as 0 | 1 | 2,
                                ),
                              )
                            }
                            className="text-[10px] rounded border border-[#DCE1EA] dark:border-[#272D38] bg-[#F4F6F9] dark:bg-[#080A0F] px-1 py-0.5"
                          >
                            <option value={0}>P1</option>
                            <option value={1}>P2</option>
                            <option value={2}>P3</option>
                          </select>
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Move ${def.label} up`}
                            onClick={() =>
                              updateMenuState(moveMenuItemOrder(settings.menuState, custom.id, -1))
                            }
                            className="p-1 rounded hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] disabled:opacity-30"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1}
                            aria-label={`Move ${def.label} down`}
                            onClick={() =>
                              updateMenuState(moveMenuItemOrder(settings.menuState, custom.id, 1))
                            }
                            className="p-1 rounded hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] disabled:opacity-30"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            </div>
          )}

          {activeSheet === 'tools' && (
            <div className="grid grid-cols-1 gap-2">
              {[
                { id: 'runtime' as AppSection, label: 'Runtime Detector', desc: 'Inspect host OS, WebKitGTK, GTK4, and toolchain status', icon: Cpu },
                { id: 'architecture' as AppSection, label: 'Architecture & VAL', desc: 'Layered Zenit Shell → Core → VAL → Native Adapter blueprint', icon: Layers },
                { id: 'repository' as AppSection, label: 'Source Repository', desc: 'Browse Rust Core, GTK4 Linux app, and Android WebView files', icon: FolderGit2 },
                { id: 'security' as AppSection, label: 'Security & Permissions', desc: 'Site permissions matrix, storage management & profile controls', icon: ShieldCheck },
              ].map(({ id, label, desc, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onOpenWorkspaceSection(id);
                    onClose();
                  }}
                  className="flex items-start gap-3 p-3 rounded-xl border border-[#DCE1EA] dark:border-[#272D38] hover:border-[#2563EB] dark:hover:border-[#68A9FF] text-left transition-colors"
                >
                  <Icon className="w-4 h-4 mt-0.5 text-[#2563EB] dark:text-[#68A9FF] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium">{label}</div>
                    <div className="text-[11px] text-[#5A6475] dark:text-[#8993A3]">{desc}</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {activeSheet === 'power' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onCloseActiveTab();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-[#DCE1EA] dark:border-[#272D38] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] text-left"
              >
                <X className="w-4 h-4 text-[#5A6475] dark:text-[#8993A3]" />
                <span>Close current tab</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClosePrivateTabs();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-[#DCE1EA] dark:border-[#272D38] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] text-left"
              >
                <Power className="w-4 h-4 text-[#2563EB] dark:text-[#68A9FF]" />
                <span>Close all private tabs</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetSessionHome();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-[#E66A72]/40 text-[#E66A72] hover:bg-[#E66A72]/10 text-left"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset session to homepage</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
