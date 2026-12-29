import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MENU_REGISTRY,
  type MenuActionContext,
  createDefaultMenuState,
  cycleZoomPercent,
  moveMenuItemOrder,
  moveMenuItemToPage,
  normalizeMenuState,
  resolveMenuPages,
  toggleMenuItemEnabled,
} from './menuRegistry';

const baseCtx: MenuActionContext = {
  darkMode: true,
  desktopMode: true,
  isBookmarked: false,
  isFullscreen: false,
  showImages: true,
  isBlockingDisabledForSite: false,
  isReadingAloud: false,
  zoomPercent: 100,
  currentUrl: 'https://example.org/',
  activeOrigin: 'https://example.org',
};

test('registers exactly 30 menu actions distributed evenly across 3 pages', () => {
  assert.equal(DEFAULT_MENU_REGISTRY.length, 30);
  const state = createDefaultMenuState();
  const pages = resolveMenuPages(state, baseCtx);
  assert.equal(pages[0].length, 10);
  assert.equal(pages[1].length, 10);
  assert.equal(pages[2].length, 10);
});

test('produces unique ids and dynamic labels based on browser state', () => {
  const ids = new Set(DEFAULT_MENU_REGISTRY.map((i) => i.id));
  assert.equal(ids.size, 30);

  const state = createDefaultMenuState();
  const pages = resolveMenuPages(state, {
    ...baseCtx,
    darkMode: false,
    isBookmarked: true,
    zoomPercent: 65,
    isReadingAloud: true,
  });
  const flat = [...pages[0], ...pages[1], ...pages[2]];
  const byId = new Map(flat.map((entry) => [entry.item.id, entry]));

  assert.equal(byId.get('day-mode')?.displayLabel, 'Night mode');
  assert.equal(byId.get('day-mode')?.active, true);
  assert.equal(byId.get('add-bookmark')?.displayLabel, 'Saved');
  assert.equal(byId.get('add-bookmark')?.active, true);
  assert.equal(byId.get('zoom')?.displayLabel, '65%');
  assert.equal(byId.get('zoom')?.active, true);
  assert.equal(byId.get('read-aloud')?.displayLabel, 'Stop reading');
});

test('supports reordering, moving across pages, and toggling visibility safely', () => {
  const initial = createDefaultMenuState();

  const reordered = moveMenuItemOrder(initial, 'bookmarks', -1);
  const pages1 = resolveMenuPages(reordered, baseCtx);
  assert.equal(pages1[0][0].item.id, 'bookmarks');
  assert.equal(pages1[0][1].item.id, 'day-mode');

  const moved = moveMenuItemToPage(reordered, 'bookmarks', 2);
  const pages2 = resolveMenuPages(moved, baseCtx);
  assert.equal(pages2[0].length, 9);
  assert.equal(pages2[2].length, 11);
  assert.ok(pages2[2].some((e) => e.item.id === 'bookmarks'));

  const hidden = toggleMenuItemEnabled(moved, 'share');
  const pages3 = resolveMenuPages(hidden, baseCtx);
  assert.ok(!pages3[0].some((e) => e.item.id === 'share'));

  // Customize button cannot be disabled so user cannot lock themselves out
  const guarded = toggleMenuItemEnabled(hidden, 'customize-menu');
  const customizeEntry = guarded.items.find((i) => i.id === 'customize-menu');
  assert.equal(customizeEntry?.enabled, true);
});

test('normalizes partial or invalid persisted menu state and cycles zoom presets', () => {
  const normalized = normalizeMenuState({
    lastPage: 2,
    items: [{ id: 'day-mode', page: 1, order: 0, enabled: false }],
  });
  assert.equal(normalized.lastPage, 2);
  assert.equal(normalized.items.length, 30);
  assert.equal(normalized.items.find((i) => i.id === 'day-mode')?.enabled, false);
  assert.equal(normalized.items.find((i) => i.id === 'history')?.enabled, true);

  assert.equal(cycleZoomPercent(65), 85);
  assert.equal(cycleZoomPercent(100), 115);
  assert.equal(cycleZoomPercent(150), 65);
});
