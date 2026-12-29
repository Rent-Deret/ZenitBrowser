import type {
  MenuCategory,
  MenuItemCustomization,
  MenuPlatform,
  MenuStateSettings,
} from '../types';

export type MenuIconKey =
  | 'sun'
  | 'moon'
  | 'star'
  | 'history'
  | 'download'
  | 'incognito'
  | 'share'
  | 'bookmark-plus'
  | 'monitor'
  | 'toolbox'
  | 'settings'
  | 'search'
  | 'save'
  | 'layers'
  | 'translate'
  | 'code'
  | 'maximize'
  | 'image'
  | 'inspector'
  | 'user-agent'
  | 'network'
  | 'qr'
  | 'home-plus'
  | 'read-aloud'
  | 'print'
  | 'orientation'
  | 'shield-off'
  | 'ad-mark'
  | 'zoom'
  | 'trash'
  | 'customize';

export type MenuAvailability = 'available' | 'partial' | 'unsupported';

export interface MenuActionContext {
  darkMode: boolean;
  desktopMode: boolean;
  isBookmarked: boolean;
  isFullscreen: boolean;
  showImages: boolean;
  isBlockingDisabledForSite: boolean;
  isReadingAloud: boolean;
  zoomPercent: number;
  currentUrl: string;
  activeOrigin: string;
}

export interface MenuRegistryItem {
  id: string;
  label: string;
  tooltip: string;
  icon: MenuIconKey;
  category: MenuCategory;
  defaultPage: 0 | 1 | 2;
  defaultOrder: number;
  supportedPlatforms: MenuPlatform[];
  permissions: string[];
  defaultAvailability: MenuAvailability;
  unsupportedReason?: string;
}

export const ALL_PLATFORMS: MenuPlatform[] = [
  'web',
  'linux',
  'windows',
  'macos',
  'android',
  'ios',
];

export const MENU_PAGE_LABELS: Record<0 | 1 | 2, string> = {
  0: 'Basic Browser Actions',
  1: 'Webpage Tools',
  2: 'Advanced Actions',
};

/**
 * Decoupled modular registry for the 3-page Floating Bottom Action Menu.
 * Presentation components read this registry + user customization settings
 * without hardcoding menu behavior or page layouts.
 */
export const DEFAULT_MENU_REGISTRY: MenuRegistryItem[] = [
  // ==================== PAGE 1 — BASIC BROWSER ACTIONS ====================
  {
    id: 'day-mode',
    label: 'Day mode',
    tooltip: 'Toggle dark / light theme',
    icon: 'sun',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 0,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'bookmarks',
    label: 'Bookmark',
    tooltip: 'Open bookmark manager',
    icon: 'star',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 1,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
  {
    id: 'history',
    label: 'History',
    tooltip: 'Open browsing history',
    icon: 'history',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 2,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
  {
    id: 'downloads',
    label: 'Downloads',
    tooltip: 'Open download manager',
    icon: 'download',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 3,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
  {
    id: 'incognito',
    label: 'Incognito',
    tooltip: 'Open private browsing tab',
    icon: 'incognito',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 4,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'share',
    label: 'Share',
    tooltip: 'Share current URL via OS share sheet or clipboard',
    icon: 'share',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 5,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'add-bookmark',
    label: 'Add bookmark',
    tooltip: 'Save or remove current page bookmark',
    icon: 'bookmark-plus',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 6,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
  {
    id: 'desktop-mode',
    label: 'Desktop mode',
    tooltip: 'Switch User-Agent between Desktop and Mobile',
    icon: 'monitor',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 7,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'partial',
    unsupportedReason:
      'Target User-Agent is updated for native WebKitGTK/WebView2/Android adapters; web iframes always send the host browser UA.',
  },
  {
    id: 'tools',
    label: 'Tools',
    tooltip: 'Open browser utilities, runtime detector & repository',
    icon: 'toolbox',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 8,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'settings',
    label: 'Settings',
    tooltip: 'Open browser settings',
    icon: 'settings',
    category: 'basic',
    defaultPage: 0,
    defaultOrder: 9,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },

  // ==================== PAGE 2 — WEBPAGE TOOLS ====================
  {
    id: 'find-in-page',
    label: 'Find in page',
    tooltip: 'Search text inside current page source or metadata',
    icon: 'search',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 0,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'save-page',
    label: 'Save page',
    tooltip: 'Save webpage snapshot for offline viewing',
    icon: 'save',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 1,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage', 'network'],
    defaultAvailability: 'available',
  },
  {
    id: 'saved-pages',
    label: 'Saved pages',
    tooltip: 'Open offline saved pages library',
    icon: 'layers',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 2,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
  {
    id: 'translate',
    label: 'Translate',
    tooltip: 'Translate current webpage via external provider',
    icon: 'translate',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 3,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['network'],
    defaultAvailability: 'available',
  },
  {
    id: 'view-source',
    label: 'View source',
    tooltip: 'Inspect fetched HTML source code',
    icon: 'code',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 4,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['network'],
    defaultAvailability: 'available',
  },
  {
    id: 'fullscreen',
    label: 'Full screen',
    tooltip: 'Toggle immersive full-screen browsing',
    icon: 'maximize',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 5,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'show-images',
    label: 'Show images',
    tooltip: 'Toggle image loading policy for native adapters',
    icon: 'image',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 6,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'partial',
    unsupportedReason:
      'Enforced directly in native WebKitGTK/Android adapters; web iframes cannot block cross-origin images.',
  },
  {
    id: 'resource-inspector',
    label: 'Resources',
    tooltip: 'Inspect page headers, security & runtime capabilities',
    icon: 'inspector',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 7,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'user-agent',
    label: 'User-Agent',
    tooltip: 'Manage configured browser User-Agent string',
    icon: 'user-agent',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 8,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'network-log',
    label: 'Network log',
    tooltip: 'Inspect real server probe and navigation events',
    icon: 'network',
    category: 'webpage',
    defaultPage: 1,
    defaultOrder: 9,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },

  // ==================== PAGE 3 — ADVANCED ACTIONS ====================
  {
    id: 'scan-qr',
    label: 'Scan QR',
    tooltip: 'Scan QR code using device camera',
    icon: 'qr',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 0,
    supportedPlatforms: ['android', 'ios', 'web'],
    permissions: ['camera'],
    defaultAvailability: 'partial',
  },
  {
    id: 'add-home',
    label: 'Add to home',
    tooltip: 'Create a home screen shortcut or install prompt',
    icon: 'home-plus',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 1,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'partial',
  },
  {
    id: 'read-aloud',
    label: 'Read aloud',
    tooltip: 'Read current page content aloud using TTS',
    icon: 'read-aloud',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 2,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'print-pdf',
    label: 'Print / PDF',
    tooltip: 'Print or export current view as PDF',
    icon: 'print',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 3,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'orientation',
    label: 'Orientation',
    tooltip: 'Lock or unlock screen orientation when supported',
    icon: 'orientation',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 4,
    supportedPlatforms: ['android', 'ios', 'web'],
    permissions: [],
    defaultAvailability: 'partial',
  },
  {
    id: 'disable-blocking',
    label: 'Disable block',
    tooltip: 'Toggle content blocking exemption for current site',
    icon: 'shield-off',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 5,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'mark-ad',
    label: 'Mark as ad',
    tooltip: 'Add a custom blocking rule for this domain or pattern',
    icon: 'ad-mark',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 6,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
  {
    id: 'zoom',
    label: 'Zoom',
    tooltip: 'Adjust webpage zoom percentage',
    icon: 'zoom',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 7,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: [],
    defaultAvailability: 'available',
  },
  {
    id: 'clear-data',
    label: 'Clear data',
    tooltip: 'Clear history, saved pages, cache or cookies',
    icon: 'trash',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 8,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
  {
    id: 'customize-menu',
    label: 'Customize',
    tooltip: 'Reorder, toggle, or move menu items across pages',
    icon: 'customize',
    category: 'advanced',
    defaultPage: 2,
    defaultOrder: 9,
    supportedPlatforms: ALL_PLATFORMS,
    permissions: ['storage'],
    defaultAvailability: 'available',
  },
];

export const ZOOM_PRESETS = [65, 85, 100, 115, 130, 150] as const;

export function createDefaultMenuState(): MenuStateSettings {
  return {
    lastPage: 0,
    items: DEFAULT_MENU_REGISTRY.map((item) => ({
      id: item.id,
      page: item.defaultPage,
      order: item.defaultOrder,
      enabled: true,
    })),
  };
}

export function normalizeMenuState(raw?: Partial<MenuStateSettings> | null): MenuStateSettings {
  const defaults = createDefaultMenuState();
  if (!raw || !Array.isArray(raw.items)) return defaults;

  const byId = new Map<string, MenuItemCustomization>();
  for (const entry of raw.items) {
    if (
      entry &&
      typeof entry.id === 'string' &&
      (entry.page === 0 || entry.page === 1 || entry.page === 2) &&
      typeof entry.order === 'number' &&
      typeof entry.enabled === 'boolean'
    ) {
      byId.set(entry.id, entry);
    }
  }

  const items: MenuItemCustomization[] = DEFAULT_MENU_REGISTRY.map((def) => {
    const saved = byId.get(def.id);
    if (saved) return saved;
    return {
      id: def.id,
      page: def.defaultPage,
      order: def.defaultOrder,
      enabled: true,
    };
  });

  const lastPage: 0 | 1 | 2 =
    raw.lastPage === 1 || raw.lastPage === 2 ? raw.lastPage : 0;

  return { lastPage, items };
}

export interface ResolvedMenuItem {
  item: MenuRegistryItem;
  page: 0 | 1 | 2;
  order: number;
  enabled: boolean;
  displayLabel: string;
  active: boolean;
}

export function getDynamicLabel(item: MenuRegistryItem, ctx: MenuActionContext): string {
  switch (item.id) {
    case 'day-mode':
      return ctx.darkMode ? 'Day mode' : 'Night mode';
    case 'add-bookmark':
      return ctx.isBookmarked ? 'Saved' : 'Add bookmark';
    case 'fullscreen':
      return ctx.isFullscreen ? 'Exit full' : 'Full screen';
    case 'show-images':
      return ctx.showImages ? 'Show images' : 'Hide images';
    case 'disable-blocking':
      return ctx.isBlockingDisabledForSite ? 'Block paused' : 'Disable block';
    case 'read-aloud':
      return ctx.isReadingAloud ? 'Stop reading' : 'Read aloud';
    case 'zoom':
      return `${ctx.zoomPercent}%`;
    default:
      return item.label;
  }
}

export function isMenuItemActive(itemId: string, ctx: MenuActionContext): boolean {
  switch (itemId) {
    case 'day-mode':
      return !ctx.darkMode;
    case 'add-bookmark':
      return ctx.isBookmarked;
    case 'desktop-mode':
      return ctx.desktopMode;
    case 'fullscreen':
      return ctx.isFullscreen;
    case 'show-images':
      return !ctx.showImages;
    case 'disable-blocking':
      return ctx.isBlockingDisabledForSite;
    case 'read-aloud':
      return ctx.isReadingAloud;
    case 'zoom':
      return ctx.zoomPercent !== 100;
    default:
      return false;
  }
}

export function resolveMenuPages(
  menuState: MenuStateSettings,
  ctx: MenuActionContext,
): Record<0 | 1 | 2, ResolvedMenuItem[]> {
  const customMap = new Map(menuState.items.map((c) => [c.id, c]));
  const pages: Record<0 | 1 | 2, ResolvedMenuItem[]> = { 0: [], 1: [], 2: [] };

  for (const item of DEFAULT_MENU_REGISTRY) {
    const custom = customMap.get(item.id);
    const page: 0 | 1 | 2 = custom ? custom.page : item.defaultPage;
    const order = custom ? custom.order : item.defaultOrder;
    const enabled = custom ? custom.enabled : true;
    if (!enabled) continue;
    pages[page].push({
      item,
      page,
      order,
      enabled,
      displayLabel: getDynamicLabel(item, ctx),
      active: isMenuItemActive(item.id, ctx),
    });
  }

  for (const p of [0, 1, 2] as const) {
    pages[p].sort((a, b) => a.order - b.order);
  }
  return pages;
}

export function moveMenuItemOrder(
  menuState: MenuStateSettings,
  itemId: string,
  direction: -1 | 1,
): MenuStateSettings {
  const target = menuState.items.find((i) => i.id === itemId);
  if (!target) return menuState;

  const samePage = menuState.items
    .filter((i) => i.page === target.page)
    .sort((a, b) => a.order - b.order);
  const idx = samePage.findIndex((i) => i.id === itemId);
  const swapIdx = idx + direction;
  if (idx < 0 || swapIdx < 0 || swapIdx >= samePage.length) return menuState;

  const reordered = [...samePage];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved);

  const updatedOrders = new Map(reordered.map((it, i) => [it.id, i]));
  return {
    ...menuState,
    items: menuState.items.map((it) =>
      updatedOrders.has(it.id) ? { ...it, order: updatedOrders.get(it.id)! } : it,
    ),
  };
}

export function moveMenuItemToPage(
  menuState: MenuStateSettings,
  itemId: string,
  nextPage: 0 | 1 | 2,
): MenuStateSettings {
  const target = menuState.items.find((i) => i.id === itemId);
  if (!target || target.page === nextPage) return menuState;
  const maxOrder = menuState.items
    .filter((i) => i.page === nextPage)
    .reduce((m, i) => Math.max(m, i.order), -1);
  return {
    ...menuState,
    items: menuState.items.map((i) =>
      i.id === itemId ? { ...i, page: nextPage, order: maxOrder + 1 } : i,
    ),
  };
}

export function toggleMenuItemEnabled(
  menuState: MenuStateSettings,
  itemId: string,
): MenuStateSettings {
  // Never allow disabling the Customize button itself so users can't lock themselves out
  if (itemId === 'customize-menu') return menuState;
  return {
    ...menuState,
    items: menuState.items.map((i) =>
      i.id === itemId ? { ...i, enabled: !i.enabled } : i,
    ),
  };
}

export function cycleZoomPercent(current: number): number {
  const idx = ZOOM_PRESETS.indexOf(current as (typeof ZOOM_PRESETS)[number]);
  if (idx === -1) return 100;
  return ZOOM_PRESETS[(idx + 1) % ZOOM_PRESETS.length];
}
