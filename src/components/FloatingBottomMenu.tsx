import { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  Code2,
  Download,
  EyeOff,
  FilePlus2,
  Gauge,
  History,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutGrid,
  Maximize2,
  Monitor,
  Moon,
  Network,
  Power,
  Printer,
  QrCode,
  RotateCw,
  Save,
  Search,
  Settings,
  Share2,
  ShieldOff,
  Sliders,
  Smartphone,
  Star,
  Sun,
  Trash2,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import {
  MENU_PAGE_LABELS,
  type MenuActionContext,
  type MenuIconKey,
  resolveMenuPages,
} from '../menu/menuRegistry';
import type { MenuStateSettings } from '../types';

interface FloatingBottomMenuProps {
  open: boolean;
  menuState: MenuStateSettings;
  context: MenuActionContext;
  onChangePage: (page: 0 | 1 | 2) => void;
  onSelectAction: (actionId: string) => void;
  onLongPressCustomize: (actionId: string) => void;
  onPowerAction: () => void;
  onClose: () => void;
}

function renderMenuIcon(icon: MenuIconKey, ctx: MenuActionContext) {
  const cls = 'w-[22px] h-[22px]';
  const sw = 1.6;
  switch (icon) {
    case 'sun':
      return ctx.darkMode ? <Sun className={cls} strokeWidth={sw} /> : <Moon className={cls} strokeWidth={sw} />;
    case 'moon':
      return <Moon className={cls} strokeWidth={sw} />;
    case 'star':
      return <Star className={cls} strokeWidth={sw} />;
    case 'history':
      return <History className={cls} strokeWidth={sw} />;
    case 'download':
      return <Download className={cls} strokeWidth={sw} />;
    case 'incognito':
      return <EyeOff className={cls} strokeWidth={sw} />;
    case 'share':
      return <Share2 className={cls} strokeWidth={sw} />;
    case 'bookmark-plus':
      return (
        <BookmarkPlus
          className={cls}
          strokeWidth={sw}
          fill={ctx.isBookmarked ? 'currentColor' : 'none'}
        />
      );
    case 'monitor':
      return <Monitor className={cls} strokeWidth={sw} />;
    case 'toolbox':
      return <Wrench className={cls} strokeWidth={sw} />;
    case 'settings':
      return <Settings className={cls} strokeWidth={sw} />;
    case 'search':
      return <Search className={cls} strokeWidth={sw} />;
    case 'save':
      return <Save className={cls} strokeWidth={sw} />;
    case 'layers':
      return <Layers className={cls} strokeWidth={sw} />;
    case 'translate':
      return <Languages className={cls} strokeWidth={sw} />;
    case 'code':
      return <Code2 className={cls} strokeWidth={sw} />;
    case 'maximize':
      return <Maximize2 className={cls} strokeWidth={sw} />;
    case 'image':
      return <ImageIcon className={cls} strokeWidth={sw} />;
    case 'inspector':
      return <Gauge className={cls} strokeWidth={sw} />;
    case 'user-agent':
      return <Sliders className={cls} strokeWidth={sw} />;
    case 'network':
      return <Network className={cls} strokeWidth={sw} />;
    case 'qr':
      return <QrCode className={cls} strokeWidth={sw} />;
    case 'home-plus':
      return <FilePlus2 className={cls} strokeWidth={sw} />;
    case 'read-aloud':
      return <Volume2 className={cls} strokeWidth={sw} />;
    case 'print':
      return <Printer className={cls} strokeWidth={sw} />;
    case 'orientation':
      return <Smartphone className={cls} strokeWidth={sw} />;
    case 'shield-off':
      return <ShieldOff className={cls} strokeWidth={sw} />;
    case 'ad-mark':
      return <X className={cls} strokeWidth={sw} />;
    case 'zoom':
      return (
        <span className="font-mono text-[14px] font-semibold leading-none tracking-tight">
          Aa
        </span>
      );
    case 'trash':
      return <Trash2 className={cls} strokeWidth={sw} />;
    case 'customize':
      return <LayoutGrid className={cls} strokeWidth={sw} />;
    default:
      return <RotateCw className={cls} strokeWidth={sw} />;
  }
}

export function FloatingBottomMenu({
  open,
  menuState,
  context,
  onChangePage,
  onSelectAction,
  onLongPressCustomize,
  onPowerAction,
  onClose,
}: FloatingBottomMenuProps) {
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  const page = menuState.lastPage;
  const pages = resolveMenuPages(menuState, context);

  // Keyboard navigation while menu is open
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChangePage((Math.min(2, page + 1) as 0 | 1 | 2));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChangePage((Math.max(0, page - 1) as 0 | 1 | 2));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, page, onChangePage, onClose]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow horizontal swipe across pages via touch or drag
    startXRef.current = e.clientX;
    setIsDragging(true);
    setDragOffsetX(0);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    // Slight resistance at edges
    if ((page === 0 && dx > 0) || (page === 2 && dx < 0)) {
      setDragOffsetX(dx * 0.25);
    } else {
      setDragOffsetX(dx);
    }
  };

  const handlePointerUp = () => {
    if (startXRef.current === null) return;
    const threshold = 56;
    if (dragOffsetX <= -threshold && page < 2) {
      onChangePage((page + 1) as 0 | 1 | 2);
    } else if (dragOffsetX >= threshold && page > 0) {
      onChangePage((page - 1) as 0 | 1 | 2);
    }
    startXRef.current = null;
    setIsDragging(false);
    setDragOffsetX(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Browser action menu"
    >
      {/* Dimmed backdrop — tap outside to close without hitting webpage */}
      <button
        type="button"
        aria-label="Dismiss action menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/45 dark:bg-black/60 backdrop-blur-[1px] transition-opacity duration-200 cursor-default"
      />

      {/* Floating Rounded Action Panel */}
      <div
        className="relative z-10 mx-auto w-full max-w-[540px] px-2.5 sm:px-3 zb-safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="rounded-[24px] border border-[#DCE1EA] dark:border-[#272D38] bg-[#FFFFFF]/98 dark:bg-[#11151D]/98 shadow-2xl overflow-hidden transition-transform duration-200 ease-out"
        >
          {/* Subtle page caption accessible for screen readers / desktop clarity */}
          <div className="flex items-center justify-between px-5 pt-3 pb-1">
            <span className="text-[11px] font-medium tracking-wide text-[#5A6475] dark:text-[#8993A3]">
              {MENU_PAGE_LABELS[page]}
            </span>
            <span className="text-[10px] font-mono tabular-nums text-[#5A6475] dark:text-[#8993A3]">
              {page + 1} / 3
            </span>
          </div>

          {/* Horizontally swipeable 3-page grid */}
          <div
            className="overflow-hidden touch-pan-y select-none"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <div
              className={`flex w-[300%] ${
                isDragging ? '' : 'transition-transform duration-250 ease-out'
              }`}
              style={{
                transform: `translateX(calc(-${page * (100 / 3)}% + ${dragOffsetX}px))`,
              }}
            >
              {([0, 1, 2] as const).map((pageIdx) => {
                const pageItems = pages[pageIdx];
                return (
                  <div
                    key={pageIdx}
                    aria-hidden={page !== pageIdx}
                    className="w-1/3 px-2.5 sm:px-3.5 pt-1 pb-2"
                  >
                    {pageItems.length === 0 ? (
                      <div className="h-[156px] flex items-center justify-center text-[12px] text-[#5A6475] dark:text-[#8993A3]">
                        All items hidden. Open Customize to restore.
                      </div>
                    ) : (
                      <div className="grid grid-cols-5 gap-x-1 gap-y-2">
                        {pageItems.map(({ item, displayLabel, active }) => (
                          <button
                            key={item.id}
                            type="button"
                            title={item.tooltip}
                            aria-label={displayLabel}
                            aria-pressed={active || undefined}
                            onPointerDown={() => {
                              longPressFiredRef.current = false;
                              clearLongPress();
                              longPressTimerRef.current = window.setTimeout(() => {
                                longPressFiredRef.current = true;
                                onLongPressCustomize(item.id);
                              }, 550);
                            }}
                            onPointerUp={clearLongPress}
                            onPointerLeave={clearLongPress}
                            onPointerCancel={clearLongPress}
                            onClick={() => {
                              if (longPressFiredRef.current) {
                                longPressFiredRef.current = false;
                                return;
                              }
                              onSelectAction(item.id);
                            }}
                            className="group flex flex-col items-center justify-start gap-1.5 py-1.5 px-0.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#68A9FF]"
                          >
                            <span
                              className={`w-[44px] h-[44px] rounded-full flex items-center justify-center transition-colors duration-150 ${
                                active
                                  ? 'bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#68A9FF]/16 dark:text-[#68A9FF]'
                                  : 'bg-transparent text-[#0F172A] dark:text-[#E8ECF3] group-hover:bg-[#EEF1F6] dark:group-hover:bg-[#191E28] group-active:bg-[#DCE1EA] dark:group-active:bg-[#272D38]'
                              }`}
                            >
                              {renderMenuIcon(item.icon, context)}
                            </span>
                            <span
                              className={`text-[10.5px] leading-[1.2] text-center line-clamp-2 max-w-full ${
                                active
                                  ? 'text-[#2563EB] dark:text-[#68A9FF] font-medium'
                                  : 'text-[#5A6475] dark:text-[#E8ECF3]/85'
                              }`}
                            >
                              {displayLabel}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Page Indicator Dots */}
          <div
            role="tablist"
            aria-label="Action menu pages"
            className="flex items-center justify-center gap-1.5 py-2"
          >
            {([0, 1, 2] as const).map((dot) => {
              const selected = page === dot;
              return (
                <button
                  key={dot}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Menu page ${dot + 1}: ${MENU_PAGE_LABELS[dot]}`}
                  onClick={() => onChangePage(dot)}
                  className="p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#68A9FF] rounded-full"
                >
                  <span
                    className={`block h-[5px] rounded-full transition-all duration-200 ${
                      selected
                        ? 'w-[16px] bg-[#2563EB] dark:bg-[#68A9FF]'
                        : 'w-[5px] bg-[#DCE1EA] dark:bg-[#3A4352]'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Bottom Power & Collapse Bar (matches reference video) */}
          <div className="relative flex items-center justify-center h-[48px] px-4 border-t border-[#DCE1EA] dark:border-[#272D38]/70">
            <button
              type="button"
              onClick={onPowerAction}
              aria-label="Session and power actions"
              title="Session / exit options"
              className="p-2.5 rounded-full text-[#0F172A] dark:text-[#E8ECF3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#68A9FF]"
            >
              <Power className="w-[19px] h-[19px]" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse action menu"
              title="Collapse menu"
              className="absolute right-4 p-2.5 rounded-full text-[#5A6475] dark:text-[#8993A3] hover:text-[#0F172A] dark:hover:text-[#E8ECF3] hover:bg-[#EEF1F6] dark:hover:bg-[#191E28] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:focus-visible:ring-[#68A9FF]"
            >
              <ChevronDown className="w-[20px] h-[20px]" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
