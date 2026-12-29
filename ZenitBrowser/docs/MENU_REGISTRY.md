# ZenitBrowser Floating Bottom Action Menu Registry

ZenitBrowser separates **menu presentation** from **action implementation** through a modular 3-page registry (`src/menu/menuRegistry.ts`) shared conceptually across Web, Linux (`GTK4` + `WebKitGTK`), Windows (`WebView2`), Android (`System WebView`), and Apple (`WKWebView`) shells.

## Design Tokens (Dark-First + Light Parity)

| Token | Dark (Default) | Light |
| --- | --- | --- |
| Background | `#080A0F` | `#F4F6F9` |
| Surface | `#11151D` | `#FFFFFF` |
| Secondary Surface | `#191E28` | `#EEF1F6` |
| Border | `#272D38` | `#DCE1EA` |
| Primary Text | `#E8ECF3` | `#0F172A` |
| Secondary Text | `#8993A3` | `#5A6475` |
| Accent | `#68A9FF` | `#2563EB` |
| Success | `#36C98A` | `#16A34A` |
| Danger | `#E66A72` | `#DC2626` |

## Page Layout (2 Rows × 5 Columns × 3 Pages)

### Page 1 — Basic Browser Actions
1. `day-mode` — Toggle Dark / Light theme (`Zenit Theme Manager`)
2. `bookmarks` — Open Bookmark Manager (`Zenit Storage`)
3. `history` — Open Browsing History (`Zenit Storage`)
4. `downloads` — Open Download Manager (`Zenit Download Manager`)
5. `incognito` — Open ephemeral private tab
6. `share` — Native OS Share Sheet (`navigator.share` / clipboard fallback)
7. `add-bookmark` — Toggle bookmark for current page
8. `desktop-mode` — Toggle Desktop/Mobile target User-Agent
9. `tools` — Open Runtime Detector, Architecture, Repository & Security tools
10. `settings` — Open Browser Settings

### Page 2 — Webpage Tools
1. `find-in-page` — Search text in page source/metadata
2. `save-page` — Fetch & store offline HTML snapshot
3. `saved-pages` — Manage saved offline pages
4. `translate` — Open page via external translation provider
5. `view-source` — View fetched HTML source (SSRF-safe `/api/page-source`)
6. `fullscreen` — Toggle fullscreen / immersive chrome collapse
7. `show-images` — Toggle image policy (enforced in native adapters)
8. `resource-inspector` — Open Runtime Security Report & header inspector
9. `user-agent` — Configure custom or preset User-Agent
10. `network-log` — View real probe, source & navigation requests

### Page 3 — Advanced Actions
1. `scan-qr` — Camera QR scanner (`getUserMedia` + `BarcodeDetector` / native camera)
2. `add-home` — PWA `beforeinstallprompt` / home shortcut guidance
3. `read-aloud` — Web Speech API TTS (`speechSynthesis`) / native TTS
4. `print-pdf` — Native print / PDF dialog (`window.print()`)
5. `orientation` — Screen orientation lock when supported
6. `disable-blocking` — Per-origin content blocking exemption
7. `mark-ad` — Custom ad-blocking domain/pattern rule
8. `zoom` — Webpage zoom preset & slider (`65%`–`150%`)
9. `clear-data` — Selective clear browsing data dialog
10. `customize-menu` — Reorder, hide/show, move items across pages, reset defaults

## Persistence & Interactions
- Horizontal touch/pointer swipe & keyboard `ArrowLeft`/`ArrowRight`/`Escape`.
- Long press (550 ms) opens `customize-menu` focused on that action.
- Last active menu page and item customizations persist inside `localStorage` (`zenitbrowser_state_v2`).
- Bottom bar includes session **Power** controls (close tab, close private tabs, reset session) and bottom-right **Collapse** chevron.
- Any action requiring native WebView APIs that are restricted inside web iframes clearly discloses its availability status instead of faking success.
