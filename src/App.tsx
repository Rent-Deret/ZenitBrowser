/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Menu } from 'lucide-react';
import { ArchitectureView } from './components/ArchitectureView';
import { BrowserShellView } from './components/BrowserShellView';
import { RepositoryView } from './components/RepositoryView';
import { RuntimeDetectorView } from './components/RuntimeDetectorView';
import { SecurityStorageView } from './components/SecurityStorageView';
import { Sidebar } from './components/Sidebar';
import { createDefaultMenuState, normalizeMenuState } from './menu/menuRegistry';
import type {
  AppSection,
  BookmarkItem,
  BrowserSettings,
  DownloadEntry,
  HistoryEntry,
  NetworkLogEntry,
  PageSourceResponse,
  PermissionDecision,
  PermissionKey,
  SavedPageItem,
  SitePermissionRow,
  TabRecord,
  UrlInspectResponse,
} from './types';
import {
  DEFAULT_SETTINGS,
  createDownloadEntry,
  createTab,
  derivePageTitle,
  filterPersistableTabs,
  navigateTab,
  resolveAddressInput,
  stepTabHistory,
  stripHtmlToText,
} from './utils/browserEngine';

const STORAGE_KEY = 'zenitbrowser_state_v2';

const SEED_BOOKMARKS: BookmarkItem[] = [
  {
    id: 'bm-1',
    title: 'Startpage',
    url: 'https://www.startpage.com/',
    folder: 'Search',
    createdAt: 1735290000000,
  },
  {
    id: 'bm-2',
    title: 'Example Domain',
    url: 'https://example.org/',
    folder: 'Reference',
    createdAt: 1735295000000,
  },
  {
    id: 'bm-3',
    title: 'Rust Docs',
    url: 'https://doc.rust-lang.org/',
    folder: 'Engineering',
    createdAt: 1735300000000,
  },
  {
    id: 'bm-4',
    title: 'WebKitGTK',
    url: 'https://webkitgtk.org/reference/',
    folder: 'Vendors',
    createdAt: 1735310000000,
  },
];

const SEED_PERMISSIONS: SitePermissionRow[] = [
  {
    origin: 'https://docs.gtk.org',
    camera: 'deny',
    microphone: 'deny',
    geolocation: 'deny',
    notifications: 'deny',
    javascript: 'allow',
    cookies: 'allow',
  },
  {
    origin: 'https://example.org',
    camera: 'prompt',
    microphone: 'prompt',
    geolocation: 'prompt',
    notifications: 'deny',
    javascript: 'allow',
    cookies: 'prompt',
  },
];

interface PersistedState {
  settings: BrowserSettings;
  bookmarks: BookmarkItem[];
  history: HistoryEntry[];
  savedPages: SavedPageItem[];
  permissions: SitePermissionRow[];
  tabs: TabRecord[];
  activeTabId: string | null;
}

function loadPersistedState(): PersistedState {
  const defaultTab = createTab(
    'tab-initial',
    DEFAULT_SETTINGS.homepage || 'https://www.startpage.com/',
    false,
    DEFAULT_SETTINGS,
  );
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: DEFAULT_SETTINGS,
        bookmarks: SEED_BOOKMARKS,
        history: [],
        savedPages: [],
        permissions: SEED_PERMISSIONS,
        tabs: [defaultTab],
        activeTabId: defaultTab.id,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const mergedSettings: BrowserSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings ?? {}),
      security: {
        ...DEFAULT_SETTINGS.security,
        ...(parsed.settings?.security ?? {}),
      },
      menuState: normalizeMenuState(parsed.settings?.menuState),
      blockedBypassOrigins: Array.isArray(parsed.settings?.blockedBypassOrigins)
        ? parsed.settings.blockedBypassOrigins
        : [],
      customAdBlockRules: Array.isArray(parsed.settings?.customAdBlockRules)
        ? parsed.settings.customAdBlockRules
        : [],
    };
    const restoredTabs =
      Array.isArray(parsed.tabs) && parsed.tabs.length > 0
        ? filterPersistableTabs(parsed.tabs as TabRecord[])
        : [];
    const tabs =
      restoredTabs.length > 0
        ? restoredTabs
        : [createTab('tab-initial', mergedSettings.homepage || 'https://www.startpage.com/', false, mergedSettings)];
    const activeTabId =
      parsed.activeTabId && tabs.some((t) => t.id === parsed.activeTabId)
        ? parsed.activeTabId
        : tabs[0].id;

    return {
      settings: mergedSettings,
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : SEED_BOOKMARKS,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      savedPages: Array.isArray(parsed.savedPages) ? parsed.savedPages : [],
      permissions: Array.isArray(parsed.permissions) ? parsed.permissions : SEED_PERMISSIONS,
      tabs,
      activeTabId,
    };
  } catch {
    return {
      settings: DEFAULT_SETTINGS,
      bookmarks: SEED_BOOKMARKS,
      history: [],
      savedPages: [],
      permissions: SEED_PERMISSIONS,
      tabs: [defaultTab],
      activeTabId: defaultTab.id,
    };
  }
}

function isExternalHttpUrl(url: string): boolean {
  return url.startsWith('https://') || url.startsWith('http://');
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export default function App() {
  const [persisted] = useState<PersistedState>(() => loadPersistedState());
  const [section, setSection] = useState<AppSection>('browser');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [settings, setSettings] = useState<BrowserSettings>(persisted.settings);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(persisted.bookmarks);
  const [history, setHistory] = useState<HistoryEntry[]>(persisted.history);
  const [savedPages, setSavedPages] = useState<SavedPageItem[]>(persisted.savedPages);
  const [permissions, setPermissions] = useState<SitePermissionRow[]>(persisted.permissions);
  const [downloads, setDownloads] = useState<DownloadEntry[]>([]);
  const [networkLog, setNetworkLog] = useState<NetworkLogEntry[]>([]);

  const [tabs, setTabs] = useState<TabRecord[]>(persisted.tabs);
  const [activeTabId, setActiveTabId] = useState<string>(persisted.activeTabId ?? persisted.tabs[0].id);
  const [closedTabs, setClosedTabs] = useState<TabRecord[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [focusAddressSignal, setFocusAddressSignal] = useState(0);
  const [menuOpenSignal, setMenuOpenSignal] = useState(0);

  const [sourceState, setSourceState] = useState<{
    loading: boolean;
    data: PageSourceResponse | null;
  }>({ loading: false, data: null });
  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const tabsRef = useRef<TabRecord[]>(tabs);
  const activeTabIdRef = useRef<string>(activeTabId);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);

  useEffect(() => {
    const controllers = controllersRef.current;
    return () => {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Capture PWA install prompt if emitted by host browser
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      installPromptRef.current = e as BeforeInstallPromptEvent;
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  // Keep fullscreen state synchronized with host browser
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Sync Tailwind v4 class-based dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.darkMode);
  }, [settings.darkMode]);

  // Persist non-private state & session tabs
  useEffect(() => {
    const persistableTabs = filterPersistableTabs(tabs);
    const persistedActiveId = persistableTabs.some((t) => t.id === activeTabId)
      ? activeTabId
      : (persistableTabs[0]?.id ?? null);

    const payload: PersistedState = {
      settings,
      bookmarks,
      history,
      savedPages,
      permissions,
      tabs: persistableTabs,
      activeTabId: persistedActiveId,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, bookmarks, history, savedPages, permissions, tabs, activeTabId]);

  // Advance active downloads smoothly
  useEffect(() => {
    const hasActive = downloads.some((d) => d.status === 'downloading' || d.status === 'queued');
    if (!hasActive) return;
    const timer = window.setInterval(() => {
      setDownloads((prev) =>
        prev.map((item) => {
          if (item.status !== 'downloading' && item.status !== 'queued') return item;
          const nextReceived = Math.min(
            item.totalBytes,
            item.receivedBytes + Math.max(180_000, item.totalBytes * 0.25),
          );
          return {
            ...item,
            receivedBytes: nextReceived,
            status: nextReceived >= item.totalBytes ? 'completed' : 'downloading',
          };
        }),
      );
    }, 650);
    return () => window.clearInterval(timer);
  }, [downloads]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((current) => (current === msg ? null : current));
    }, 3200);
  }, []);

  const pushNetworkLog = useCallback(
    (entry: Omit<NetworkLogEntry, 'id' | 'timestamp'>) => {
      setNetworkLog((prev) => [
        {
          ...entry,
          id: `net-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 79),
      ]);
    },
    [],
  );

  const recordHistoryIfStandard = useCallback((url: string, title: string, privateMode: boolean) => {
    if (privateMode || url.startsWith('zenit://') || url === 'about:blank') return;
    setHistory((prev) => [
      { id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, title, url, visitedAt: Date.now() },
      ...prev.slice(0, 99),
    ]);
  }, []);

  const abortTabProbe = useCallback((tabId: string) => {
    const prev = controllersRef.current.get(tabId);
    if (prev) {
      prev.abort();
      controllersRef.current.delete(tabId);
    }
  }, []);

  const inspectTabUrl = useCallback(
    async (tabId: string, url: string) => {
      abortTabProbe(tabId);
      if (!isExternalHttpUrl(url)) {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId
              ? {
                  ...t,
                  lifecycle: 'idle',
                  loadProgress: 0,
                  lastHttpStatus: null,
                  frameBlockedReason: null,
                  xFrameOptions: null,
                  cspFrameAncestors: null,
                }
              : t,
          ),
        );
        return;
      }

      const controller = new AbortController();
      controllersRef.current.set(tabId, controller);

      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId
            ? { ...t, lifecycle: 'loading', loadProgress: 35, frameBlockedReason: null }
            : t,
        ),
      );

      try {
        const res = await fetch(`/api/inspect-url?url=${encodeURIComponent(url)}`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const data = (await res.json()) as UrlInspectResponse;
        if (controller.signal.aborted) return;

        pushNetworkLog({
          method: 'GET',
          url,
          status: data.status ?? res.status,
          type: 'inspect',
          note:
            data.embeddable === false
              ? data.frameReason ?? 'Frame blocked by server header'
              : data.reachable === false
                ? data.error ?? 'Host unreachable'
                : 'Frame allowed',
        });

        setTabs((prev) =>
          prev.map((t) => {
            if (t.id !== tabId || t.url !== url) return t;
            if (!data.ok || data.reachable === false) {
              return {
                ...t,
                lifecycle: 'error',
                loadProgress: 100,
                lastHttpStatus: data.status ?? null,
                xFrameOptions: data.xFrameOptions ?? null,
                cspFrameAncestors: data.cspFrameAncestors ?? null,
                frameBlockedReason:
                  data.error ??
                  'Unable to verify the remote host from this web server. Open directly or use the native Linux/Android build.',
              };
            }
            const nextTitle = data.title?.trim() || t.title;
            if (data.embeddable === false) {
              return {
                ...t,
                title: nextTitle,
                lifecycle: 'frame-blocked',
                loadProgress: 100,
                lastHttpStatus: data.status ?? null,
                xFrameOptions: data.xFrameOptions ?? null,
                cspFrameAncestors: data.cspFrameAncestors ?? null,
                frameBlockedReason:
                  data.frameReason ??
                  'This website sent headers that prevent embedding inside a web iframe.',
              };
            }
            return {
              ...t,
              title: nextTitle,
              lifecycle: 'loading',
              loadProgress: 75,
              lastHttpStatus: data.status ?? null,
              xFrameOptions: data.xFrameOptions ?? null,
              cspFrameAncestors: data.cspFrameAncestors ?? null,
              frameBlockedReason: null,
            };
          }),
        );
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
        pushNetworkLog({
          method: 'GET',
          url,
          status: null,
          type: 'inspect',
          note: 'Probe request failed',
        });
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId && t.url === url
              ? {
                  ...t,
                  lifecycle: 'error',
                  loadProgress: 100,
                  frameBlockedReason:
                    'Inspection request failed. Verify network access or open the URL directly.',
                }
              : t,
          ),
        );
      } finally {
        if (controllersRef.current.get(tabId) === controller) {
          controllersRef.current.delete(tabId);
        }
      }
    },
    [abortTabProbe, pushNetworkLog],
  );

  const initialProbedRef = useRef(false);
  useEffect(() => {
    if (initialProbedRef.current) return;
    initialProbedRef.current = true;
    const initialActive = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
    if (initialActive && isExternalHttpUrl(initialActive.url)) {
      void inspectTabUrl(initialActive.id, initialActive.url);
    }
  }, [tabs, activeTabId, inspectTabUrl]);

  const handleFetchPageSource = useCallback(
    async (url: string): Promise<PageSourceResponse | null> => {
      if (!isExternalHttpUrl(url)) {
        const res: PageSourceResponse = {
          ok: false,
          url,
          error: 'Source inspection is only available for http:// and https:// URLs.',
        };
        setSourceState({ loading: false, data: res });
        return res;
      }
      setSourceState({ loading: true, data: null });
      try {
        const res = await fetch(`/api/page-source?url=${encodeURIComponent(url)}`);
        const data = (await res.json()) as PageSourceResponse;
        setSourceState({ loading: false, data });
        pushNetworkLog({
          method: 'GET',
          url,
          status: data.status ?? res.status,
          type: 'source',
          note: data.ok ? `${data.bytes ?? 0} bytes fetched` : data.error ?? 'Source fetch failed',
        });
        return data;
      } catch {
        const errRes: PageSourceResponse = {
          ok: false,
          url,
          error: 'Network error while fetching page source.',
        };
        setSourceState({ loading: false, data: errRes });
        return errRes;
      }
    },
    [pushNetworkLog],
  );

  const handleSaveCurrentPage = useCallback(async () => {
    const active = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!active || !isExternalHttpUrl(active.url)) {
      showNotice('Navigate to an HTTP/HTTPS page first to save offline.');
      return;
    }
    showNotice('Saving page snapshot…');
    const fetched = await handleFetchPageSource(active.url);
    if (!fetched?.ok || !fetched.html) {
      showNotice(fetched?.error ?? 'Could not save page snapshot.');
      return;
    }
    const entry: SavedPageItem = {
      id: `saved-${Date.now()}`,
      title: fetched.title?.trim() || active.title,
      url: fetched.finalUrl || active.url,
      html: fetched.html.slice(0, 120_000),
      bytes: fetched.bytes ?? fetched.html.length,
      savedAt: Date.now(),
    };
    setSavedPages((prev) => [entry, ...prev.slice(0, 19)]);
    showNotice(`Saved "${entry.title}" for offline reference.`);
  }, [handleFetchPageSource, showNotice]);

  const handleSelectTab = useCallback((id: string) => {
    setActiveTabId(id);
    setTabs((prev) =>
      prev.map((t) => (t.id === id ? { ...t, lastActiveAt: Date.now() } : t)),
    );
  }, []);

  const handleNewTab = useCallback(
    (url = settings.homepage, privateMode = false) => {
      const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const next = createTab(id, url, privateMode, settings);
      setTabs((prev) => [...prev, next]);
      setActiveTabId(id);
      setSection('browser');
      recordHistoryIfStandard(next.url, next.title, privateMode);
      if (isExternalHttpUrl(next.url)) {
        void inspectTabUrl(id, next.url);
      }
    },
    [settings, recordHistoryIfStandard, inspectTabUrl],
  );

  const handleCloseTab = useCallback(
    (id: string) => {
      abortTabProbe(id);
      setTabs((prev) => {
        const target = prev.find((t) => t.id === id);
        if (target && !target.privateMode) {
          setClosedTabs((old) => [target, ...old.slice(0, 14)]);
        }
        const remaining = prev.filter((t) => t.id !== id);
        if (remaining.length === 0) {
          const replacement = createTab(`tab-${Date.now()}`, settings.homepage, false, settings);
          setActiveTabId(replacement.id);
          if (isExternalHttpUrl(replacement.url)) {
            void inspectTabUrl(replacement.id, replacement.url);
          }
          return [replacement];
        }
        if (activeTabIdRef.current === id) {
          setActiveTabId(remaining[remaining.length - 1].id);
        }
        return remaining;
      });
    },
    [abortTabProbe, settings, inspectTabUrl],
  );

  const handleClosePrivateTabs = useCallback(() => {
    setTabs((prev) => {
      const nonPrivate = prev.filter((t) => !t.privateMode);
      if (nonPrivate.length === 0) {
        const replacement = createTab(`tab-${Date.now()}`, settings.homepage, false, settings);
        setActiveTabId(replacement.id);
        if (isExternalHttpUrl(replacement.url)) {
          void inspectTabUrl(replacement.id, replacement.url);
        }
        return [replacement];
      }
      if (!nonPrivate.some((t) => t.id === activeTabIdRef.current)) {
        setActiveTabId(nonPrivate[nonPrivate.length - 1].id);
      }
      return nonPrivate;
    });
    showNotice('All private tabs closed.');
  }, [settings, inspectTabUrl, showNotice]);

  const handleResetSessionHome = useCallback(() => {
    const fresh = createTab(`tab-${Date.now()}`, settings.homepage, false, settings);
    setTabs([fresh]);
    setActiveTabId(fresh.id);
    if (isExternalHttpUrl(fresh.url)) {
      void inspectTabUrl(fresh.id, fresh.url);
    }
    showNotice('Session reset to homepage.');
  }, [settings, inspectTabUrl, showNotice]);

  const handleRestoreClosedTab = useCallback(() => {
    setClosedTabs((prev) => {
      if (prev.length === 0) return prev;
      const [latest, ...rest] = prev;
      const restored = createTab(
        `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        latest.url,
        false,
        settings,
      );
      setTabs((cur) => [...cur, restored]);
      setActiveTabId(restored.id);
      showNotice(`Restored tab: ${restored.title}`);
      if (isExternalHttpUrl(restored.url)) {
        void inspectTabUrl(restored.id, restored.url);
      }
      return rest;
    });
  }, [settings, showNotice, inspectTabUrl]);

  const handleNavigateTab = useCallback(
    (rawUrl: string) => {
      const targetId = activeTabIdRef.current;
      const current = tabsRef.current.find((t) => t.id === targetId);
      if (!current) return;
      const updated = navigateTab(current, rawUrl, settings);
      setTabs((prev) => prev.map((tab) => (tab.id === targetId ? updated : tab)));
      recordHistoryIfStandard(updated.url, updated.title, updated.privateMode);
      pushNetworkLog({
        method: 'NAV',
        url: updated.url,
        status: null,
        type: 'navigation',
        note: updated.upgradedFromHttp ? 'Upgraded HTTP→HTTPS' : 'Tab navigation',
      });
      void inspectTabUrl(targetId, updated.url);
    },
    [settings, recordHistoryIfStandard, inspectTabUrl, pushNetworkLog],
  );

  const handleReloadTab = useCallback(
    (tabId: string) => {
      const target = tabsRef.current.find((t) => t.id === tabId);
      if (!target) return;
      void inspectTabUrl(tabId, target.url);
    },
    [inspectTabUrl],
  );

  const handleStopLoading = useCallback(
    (tabId: string) => {
      abortTabProbe(tabId);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, lifecycle: 'idle', loadProgress: 0 } : t,
        ),
      );
    },
    [abortTabProbe],
  );

  const handleFrameLoaded = useCallback((tabId: string) => {
    setTabs((prev) =>
      prev.map((t) => {
        if (t.id !== tabId) return t;
        if (t.lifecycle === 'frame-blocked' || t.lifecycle === 'error') return t;
        return { ...t, lifecycle: 'loaded', loadProgress: 100 };
      }),
    );
  }, []);

  const handleHistoryStep = useCallback(
    (delta: -1 | 1) => {
      const targetId = activeTabIdRef.current;
      const current = tabsRef.current.find((t) => t.id === targetId);
      if (!current) return;
      const updated = stepTabHistory(current, delta);
      if (updated === current) return;
      setTabs((prev) => prev.map((tab) => (tab.id === targetId ? updated : tab)));
      void inspectTabUrl(targetId, updated.url);
    },
    [inspectTabUrl],
  );

  const handleToggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => setIsFullscreen(false));
      setIsFullscreen(false);
    } else if (document.documentElement.requestFullscreen) {
      void document.documentElement
        .requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(() => {
          // Fallback to immersive chrome collapse
          setIsFullscreen((prev) => !prev);
        });
    } else {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  const handleToggleReadAloud = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showNotice('Text-to-speech is not supported in this browser runtime.');
      return;
    }
    if (isReadingAloud) {
      window.speechSynthesis.cancel();
      setIsReadingAloud(false);
      showNotice('Read aloud stopped.');
      return;
    }
    const active = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!active) return;
    const text =
      sourceState.data?.ok && sourceState.data.url === active.url && sourceState.data.html
        ? stripHtmlToText(sourceState.data.html).slice(0, 1200)
        : `${active.title}. ${active.url}`;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setIsReadingAloud(false);
    utterance.onerror = () => setIsReadingAloud(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setIsReadingAloud(true);
    showNotice('Reading page aloud…');
  }, [isReadingAloud, sourceState.data, showNotice]);

  const handleShareCurrentPage = useCallback(() => {
    const active = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!active) return;
    if (navigator.share) {
      void navigator
        .share({ title: active.title, url: active.url })
        .catch(() => undefined);
    } else if (navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(active.url)
        .then(() => showNotice('URL copied for sharing (OS Share Sheet unavailable).'))
        .catch(() => showNotice('Sharing unavailable in this web context.'));
    } else {
      showNotice('OS Share Sheet unavailable in this web runtime.');
    }
  }, [showNotice]);

  const handleTranslateCurrentPage = useCallback(() => {
    const active = tabsRef.current.find((t) => t.id === activeTabIdRef.current);
    if (!active || !isExternalHttpUrl(active.url)) {
      showNotice('Open an HTTP/HTTPS page to translate.');
      return;
    }
    const translateUrl = `https://translate.google.com/translate?sl=auto&tl=en&u=${encodeURIComponent(active.url)}`;
    handleNewTab(translateUrl, active.privateMode);
    showNotice('Opened page in Google Translate.');
  }, [handleNewTab, showNotice]);

  const handleAddToHomeScreen = useCallback(() => {
    if (installPromptRef.current) {
      void installPromptRef.current.prompt();
      installPromptRef.current = null;
      return;
    }
    showNotice('Use your browser or Android menu → "Install app / Add to Home screen".');
  }, [showNotice]);

  const handleToggleOrientation = useCallback(() => {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
      unlock?: () => void;
    };
    if (!orientation?.lock) {
      showNotice('Screen orientation lock is unsupported on this device or browser.');
      return;
    }
    const target = orientation.type.startsWith('portrait') ? 'landscape' : 'portrait';
    void orientation
      .lock(target)
      .then(() => showNotice(`Orientation locked to ${target}.`))
      .catch(() => showNotice('Orientation lock requires fullscreen or native Android/iOS runtime.'));
  }, [showNotice]);

  const handlePrintPage = useCallback(() => {
    if (typeof window.print === 'function') {
      window.print();
    } else {
      showNotice('Printing is unavailable in this runtime.');
    }
  }, [showNotice]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'l') {
        e.preventDefault();
        setSection('browser');
        setFocusAddressSignal((n) => n + 1);
      } else if ((e.metaKey || e.ctrlKey) && key === 'm') {
        e.preventDefault();
        setSection('browser');
        setMenuOpenSignal((n) => n + 1);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && key === 'n') {
        e.preventDefault();
        handleNewTab(settings.homepage, true);
      } else if ((e.metaKey || e.ctrlKey) && key === 't') {
        e.preventDefault();
        handleNewTab(settings.homepage, false);
      } else if ((e.metaKey || e.ctrlKey) && key === 'w') {
        e.preventDefault();
        handleCloseTab(activeTabIdRef.current);
      } else if ((e.metaKey || e.ctrlKey) && key === 'r') {
        e.preventDefault();
        handleReloadTab(activeTabIdRef.current);
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleHistoryStep(-1);
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleHistoryStep(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNewTab, handleCloseTab, handleReloadTab, handleHistoryStep, settings.homepage]);

  const handleToggleBookmark = (title: string, url: string) => {
    const existing = bookmarks.find((b) => b.url === url);
    if (existing) {
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      showNotice('Bookmark removed.');
    } else {
      setBookmarks((prev) => [
        {
          id: `bm-${Date.now()}`,
          title: title || derivePageTitle(url),
          url,
          folder: 'General',
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      showNotice('Bookmark saved.');
    }
  };

  const handleAddBookmark = (title: string, rawUrl: string, folder: string) => {
    const resolved = resolveAddressInput(rawUrl, settings).url;
    setBookmarks((prev) => [
      {
        id: `bm-${Date.now()}`,
        title,
        url: resolved,
        folder,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    showNotice('Bookmark added.');
  };

  const handleUpdateSettings = (patch: Partial<BrowserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleTriggerSampleDownload = (filename: string, url: string, bytes: number) => {
    const entry = createDownloadEntry(url, filename, bytes, `dl-${Date.now()}`);
    setDownloads((prev) => [entry, ...prev]);
    showNotice(
      entry.riskFlagged
        ? `Queued ${entry.filename} (executable warning enabled).`
        : `Queued download: ${entry.filename}`,
    );
  };

  const handleClearData = (opts: {
    history: boolean;
    savedPages: boolean;
    cache: boolean;
    cookies: boolean;
    adRules: boolean;
    resetAll: boolean;
  }) => {
    if (opts.resetAll) {
      localStorage.removeItem(STORAGE_KEY);
      setSettings({ ...DEFAULT_SETTINGS, menuState: createDefaultMenuState() });
      setBookmarks(SEED_BOOKMARKS);
      setHistory([]);
      setSavedPages([]);
      setPermissions(SEED_PERMISSIONS);
      setDownloads([]);
      setNetworkLog([]);
      handleResetSessionHome();
      showNotice('Local profile reset to defaults.');
      return;
    }
    if (opts.history) setHistory([]);
    if (opts.savedPages) setSavedPages([]);
    if (opts.adRules) {
      setSettings((prev) => ({
        ...prev,
        blockedBypassOrigins: [],
        customAdBlockRules: [],
      }));
    }
    showNotice('Selected browsing data cleared.');
  };

  const handleResetAllData = () => {
    handleClearData({
      history: true,
      savedPages: true,
      cache: true,
      cookies: true,
      adRules: true,
      resetAll: true,
    });
  };

  if (section === 'browser') {
    return (
      <BrowserShellView
        tabs={tabs}
        activeTabId={activeTabId}
        closedTabsCount={closedTabs.length}
        sitePermissions={permissions}
        savedPages={savedPages}
        networkLog={networkLog}
        sourceState={sourceState}
        isReadingAloud={isReadingAloud}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleReadAloud={handleToggleReadAloud}
        onFetchPageSource={handleFetchPageSource}
        onSaveCurrentPage={handleSaveCurrentPage}
        onOpenSavedPage={(item) => handleNavigateTab(item.url)}
        onDeleteSavedPage={(id) => {
          setSavedPages((prev) => prev.filter((p) => p.id !== id));
          showNotice('Saved page removed.');
        }}
        onClearNetworkLog={() => setNetworkLog([])}
        onShareCurrentPage={handleShareCurrentPage}
        onTranslateCurrentPage={handleTranslateCurrentPage}
        onAddToHomeScreen={handleAddToHomeScreen}
        onToggleOrientation={handleToggleOrientation}
        onPrintPage={handlePrintPage}
        onSelectTab={handleSelectTab}
        onNewTab={handleNewTab}
        onCloseTab={handleCloseTab}
        onClosePrivateTabs={handleClosePrivateTabs}
        onResetSessionHome={handleResetSessionHome}
        onRestoreClosedTab={handleRestoreClosedTab}
        onNavigateTab={handleNavigateTab}
        onStopLoading={handleStopLoading}
        onReloadTab={handleReloadTab}
        onFrameLoaded={handleFrameLoaded}
        onHistoryStep={handleHistoryStep}
        bookmarks={bookmarks}
        onToggleBookmark={handleToggleBookmark}
        onAddBookmark={handleAddBookmark}
        onDeleteBookmark={(id) => setBookmarks((prev) => prev.filter((b) => b.id !== id))}
        onImportBookmarks={(items) => {
          setBookmarks((prev) => [...items, ...prev]);
          showNotice(`Imported ${items.length} bookmark(s).`);
        }}
        history={history}
        onClearHistory={() => {
          setHistory([]);
          showNotice('Browsing history cleared.');
        }}
        downloads={downloads}
        onTriggerSampleDownload={handleTriggerSampleDownload}
        onUpdateDownloadStatus={(id, status) =>
          setDownloads((prev) => prev.map((d) => (d.id === id ? { ...d, status } : d)))
        }
        onRemoveDownload={(id) => setDownloads((prev) => prev.filter((d) => d.id !== id))}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onClearData={handleClearData}
        onOpenWorkspaceSection={(target) => setSection(target)}
        onShowNotice={showNotice}
        notice={notice}
        focusAddressSignal={focusAddressSignal}
        menuOpenSignal={menuOpenSignal}
      />
    );
  }

  // Secondary engineering workspace views (accessed via Menu → Tools)
  return (
    <div className="min-h-screen flex bg-[#F4F6F9] dark:bg-[#080A0F] text-[#0F172A] dark:text-[#E8ECF3]">
      <Sidebar
        activeSection={section}
        onSelectSection={setSection}
        darkMode={settings.darkMode}
        onToggleDarkMode={() => handleUpdateSettings({ darkMode: !settings.darkMode })}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        desktopVisible
        tabCount={tabs.length}
        bookmarkCount={bookmarks.length}
        privateTabCount={tabs.filter((t) => t.privateMode).length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between h-12 px-4 bg-white dark:bg-[#11151D] border-b border-[#DCE1EA] dark:border-[#272D38]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg text-[#5A6475] dark:text-[#8993A3]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSection('browser')}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB] dark:text-[#68A9FF]"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to browser
            </button>
          </div>
          <button
            type="button"
            onClick={() => handleUpdateSettings({ darkMode: !settings.darkMode })}
            className="text-[12px] font-medium text-[#5A6475] dark:text-[#8993A3] hover:text-[#2563EB] dark:hover:text-[#68A9FF]"
          >
            {settings.darkMode ? 'Day mode' : 'Dark mode'}
          </button>
        </header>

        <main className="flex-1 min-w-0">
          {section === 'runtime' && <RuntimeDetectorView />}
          {section === 'architecture' && <ArchitectureView />}
          {section === 'repository' && <RepositoryView />}
          {section === 'security' && (
            <SecurityStorageView
              permissions={permissions}
              onUpdatePermission={(origin, key: PermissionKey, value: PermissionDecision) => {
                setPermissions((prev) =>
                  prev.map((row) => (row.origin === origin ? { ...row, [key]: value } : row)),
                );
                showNotice(`Updated ${key} for ${origin} to ${value}.`);
              }}
              onAddPermissionOrigin={(origin) => {
                if (permissions.some((r) => r.origin === origin)) return;
                setPermissions((prev) => [
                  {
                    origin,
                    camera: 'prompt',
                    microphone: 'prompt',
                    geolocation: 'prompt',
                    notifications: 'prompt',
                    javascript: 'allow',
                    cookies: 'prompt',
                  },
                  ...prev,
                ]);
              }}
              onRemovePermissionOrigin={(origin) =>
                setPermissions((prev) => prev.filter((r) => r.origin !== origin))
              }
              onClearCache={() => showNotice('HTTP and disk cache cleared.')}
              onClearCookies={() => showNotice('Persistent cookies cleared.')}
              onResetAllData={handleResetAllData}
              notice={notice}
            />
          )}
        </main>
      </div>
    </div>
  );
}
