import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Menu,
  X,
  Search,
  Headphones,
  Flame,
  DollarSign,
  ChevronDown,
  Bookmark,
  Bell,
  LogOut,
  LayoutDashboard,
  UserRound,
} from 'lucide-react';
import { Edition, Category } from '../types';
import { NAV_CATEGORIES } from '../lib/categories';
import type { Account } from '../hooks/useAccount';
import { useBodyScrollLock, useEscapeKey } from '../hooks/useBodyScrollLock';
import { SOCIAL_LINKS } from '../lib/trustPages';

interface HeaderProps {
  /** Live trending headlines for the ticker (empty → ticker line stays blank). */
  tickerHeadlines: string[];
  currentEdition: Edition;
  onSelectEdition: (edition: Edition) => void;
  selectedCategory: Category;
  onSelectCategory: (category: Category) => void;
  onOpenSearch: () => void;
  onOpenSignIn: () => void;
  onOpenAdvertiseModal: () => void;
  onToggleWatch: () => void;
  onToggleListen: () => void;
  isMonetizationMode: boolean;
  onToggleMonetizationMode: () => void;
  onArticleClick?: (title: string) => void;
  /** Logo click → back to the full front page. */
  onLogoClick?: () => void;
  /** Reader / staff session (drives the account pill + menu). */
  account: Account;
  savedCount: number;
  onOpenSaved: () => void;
  onOpenDashboard: () => void;
}

const CATEGORIES: Category[] = NAV_CATEGORIES;

/** Watch pill: icon-only circle on phones, labelled from sm up. */
const WatchButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    onClick={onClick}
    aria-label="Watch"
    className="shrink-0 flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-2.5 sm:py-1 2xl:px-3 2xl:py-1.5 rounded-full text-[11px] 2xl:text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 transition-colors whitespace-nowrap"
  >
    <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse"></span>
    <span className="hidden sm:inline">Watch</span>
  </button>
);

/** Listen pill: icon-only circle on phones, labelled from sm up. */
const ListenButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    onClick={onClick}
    aria-label="Listen"
    className="shrink-0 flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-auto sm:px-2.5 sm:py-1 2xl:px-3 2xl:py-1.5 rounded-full text-[11px] 2xl:text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 transition-colors whitespace-nowrap"
  >
    <Headphones className="w-3.5 h-3.5 text-[#D90429]" />
    <span className="hidden sm:inline">Listen</span>
  </button>
);

export const Header: React.FC<HeaderProps> = ({
  tickerHeadlines: TICKER_HEADLINES,
  currentEdition,
  onSelectEdition,
  selectedCategory,
  onSelectCategory,
  onOpenSearch,
  onOpenSignIn,
  onOpenAdvertiseModal,
  onToggleWatch,
  onToggleListen,
  isMonetizationMode,
  onToggleMonetizationMode,
  onArticleClick,
  onLogoClick,
  account,
  savedCount,
  onOpenSaved,
  onOpenDashboard,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeDrawer = useCallback(() => setMobileMenuOpen(false), []);
  useBodyScrollLock(mobileMenuOpen);
  useEscapeKey(mobileMenuOpen, closeDrawer);

  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const closeAccountMenu = useCallback(() => setAccountMenuOpen(false), []);
  useEscapeKey(accountMenuOpen, closeAccountMenu);
  useEffect(() => {
    if (!accountMenuOpen) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [accountMenuOpen]);

  // lg+ category strip: fade the right edge while more categories are off-screen, and let a
  // normal (vertical) mouse wheel scroll it sideways since its scrollbar is hidden.
  const catStripRef = useRef<HTMLDivElement>(null);
  const [catStripFade, setCatStripFade] = useState(false);
  useEffect(() => {
    const el = catStripRef.current;
    if (!el) return;
    const update = () => setCatStripFade(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0;
      if (atStart || atEnd) return; // let the page scroll
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      el.removeEventListener('wheel', onWheel);
      ro.disconnect();
    };
  }, []);

  const isSignedIn = account.status === 'signed_in';

  const tickerBase = React.useMemo(() => {
    if (TICKER_HEADLINES.length === 0) return [];
    const base = [...TICKER_HEADLINES];
    while (base.length < 6) {
      base.push(...TICKER_HEADLINES);
    }
    return base;
  }, [TICKER_HEADLINES]);
  const tickerDurationSeconds = Math.max(24, Math.min(40, Math.round(tickerBase.length * 4)));
  const isReader = isSignedIn && !account.isStaff;
  const alertsOn = account.profile?.newsletter_opt_in ?? false;

  /** Run an action from inside the drawer, then close it. */
  const fromDrawer = (fn: () => void) => () => {
    fn();
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-gray-200 transition-all shadow-sm">
      {/* 1. TOP UTILITY / CLIENT PRESENTATION BAR (Discreet & high-value) */}
      <div className="bg-gray-900 text-gray-300 text-xs px-3 sm:px-6 py-1 flex items-center justify-between gap-2 border-b border-gray-800">
        <div className="flex items-center gap-3 min-w-0 whitespace-nowrap">
          <span className="inline-flex items-center gap-1.5 text-red-400 font-semibold uppercase tracking-wider text-[10px]">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block"></span>
            Live Wire
          </span>
          <span className="hidden md:inline text-gray-400">
            Nairobi: 24°C • USD/KES: 129.70 • NSE 20: +1.4%
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* CLIENT PRESENTATION: MONETIZATION AD PREVIEW TOGGLE */}
          <button
            onClick={onToggleMonetizationMode}
            className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-all ${
              isMonetizationMode 
                ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/30' 
                : 'bg-gray-800 text-gray-300 hover:text-white hover:bg-gray-700'
            }`}
            title="Toggle Monetization Inspection Mode"
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span className="whitespace-nowrap">
              {isMonetizationMode ? (
                <>Ad Placements: ON<span className="hidden sm:inline"> (Inspecting)</span></>
              ) : (
                <>View Ad Placements</>
              )}
            </span>
          </button>

          <button
            onClick={onOpenAdvertiseModal}
            className="text-gray-300 hover:text-white font-medium hover:underline text-[11px] hidden sm:inline"
          >
            Advertise With Us
          </button>
        </div>
      </div>

      {/* 2. MAIN NAV BAR */}
      {/* Left + right blocks never shrink; only the middle nav strip gives way (and scrolls) so actions are never clipped. */}
      <div className="max-w-[1440px] 2xl:max-w-[1536px] mx-auto px-3 sm:px-5 lg:px-5 xl:px-6 2xl:px-8 h-14 sm:h-16 flex items-center gap-1 sm:gap-2 lg:gap-2.5 2xl:gap-3">
        {/* Left: Mobile hamburger + Brand Logo + Quick Edition Switcher */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 2xl:gap-4 shrink-0">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1 sm:p-1.5 -ml-1 text-gray-700 hover:text-black hover:bg-gray-100 rounded-md focus:outline-none"
            aria-label="Open Navigation Drawer"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* iPulse24 Brand Logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onLogoClick?.();
            }}
            className="flex items-center group select-none"
          >
            <img
              src="/ipulse-logo-wide.png"
              alt="iPulse24"
              className="h-8 sm:h-9 w-auto object-contain rounded-sm transition-transform group-hover:scale-105"
            />
          </a>

          {/* SEGMENTED EDITION QUICK TOGGLE PILL [ 🇰🇪 Kenya | 🌍 International ] */}
          <div className="inline-flex items-center p-0.5 bg-gray-100 border border-gray-200 rounded-full shadow-inner text-xs font-semibold sm:ml-1 2xl:ml-2">
            <button
              onClick={() => onSelectEdition('kenya')}
              className={`flex items-center gap-1 px-2 2xl:px-2.5 py-1 rounded-full transition-all text-[11px] 2xl:text-xs ${
                currentEdition === 'kenya'
                  ? 'bg-white text-gray-900 shadow-sm font-bold'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
              title="Filter by Kenyan Local Stories"
            >
              <span>🇰🇪</span>
              <span className="hidden xs:inline">Kenya</span>
            </button>
            <button
              onClick={() => onSelectEdition('international')}
              className={`flex items-center gap-1 px-2 2xl:px-2.5 py-1 rounded-full transition-all text-[11px] 2xl:text-xs ${
                currentEdition === 'international'
                  ? 'bg-white text-gray-900 shadow-sm font-bold'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
              title="Filter by Global & International Stories"
            >
              <span>🌍</span>
              <span className="hidden xs:inline">Global</span>
            </button>
          </div>
        </div>

        {/* Center (lg+): categories + Watch + Listen. Takes the leftover width and scrolls sideways
            (hidden scrollbar) when it can't fit, instead of pushing the right-hand actions off-screen. */}
        <nav aria-label="Sections" className="hidden lg:flex min-w-0 flex-1 items-center gap-2 xl:gap-2.5 2xl:gap-4">
          <div
            ref={catStripRef}
            className="min-w-0 flex-1 flex items-center gap-2.5 xl:gap-3 2xl:gap-4 overflow-x-auto no-scrollbar text-xs 2xl:text-sm font-semibold text-gray-700 px-1"
            style={
              catStripFade
                ? { maskImage: 'linear-gradient(to right, #000 calc(100% - 28px), transparent)', WebkitMaskImage: 'linear-gradient(to right, #000 calc(100% - 28px), transparent)' }
                : undefined
            }
          >
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => onSelectCategory(cat)}
                className={`relative shrink-0 whitespace-nowrap py-1 transition-colors hover:text-[#D90429] ${
                  isActive ? 'text-[#D90429] font-bold' : ''
                }`}
              >
                {cat}
                {isActive && (
                  <span className="absolute bottom-0 left-0 w-full h-[2.5px] bg-[#D90429] rounded-full" />
                )}
              </button>
            );
          })}
          </div>
          <div className="shrink-0 flex items-center gap-1.5 2xl:gap-2">
            <span className="w-px h-5 bg-gray-200" aria-hidden="true" />
            <WatchButton onClick={onToggleWatch} />
            <ListenButton onClick={onToggleListen} />
          </div>
        </nav>

        {/* Below lg: push the actions to the right edge. */}
        <div className="flex-1 lg:hidden" aria-hidden="true" />

        {/* Right: Search, Dashboard & account (Watch/Listen live here only below lg) */}
        <div data-header-actions className="flex items-center gap-1 sm:gap-1.5 xl:gap-2 2xl:gap-3 shrink-0">
          <div className="flex items-center gap-1 sm:gap-2 lg:hidden">
            <WatchButton onClick={onToggleWatch} />
            <ListenButton onClick={onToggleListen} />
          </div>

          {/* Search Trigger */}
          <button
            onClick={onOpenSearch}
            className="p-1.5 sm:p-2 text-gray-600 hover:text-gray-950 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Search stories"
          >
            <Search className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
          </button>

          {/* Account: Sign In pill, or Dashboard + user menu */}
          {!isSignedIn ? (
            <button
              onClick={onOpenSignIn}
              className="hidden sm:inline-flex items-center whitespace-nowrap px-4 py-1.5 text-xs font-bold text-gray-800 border border-gray-300 rounded-full hover:bg-gray-50 transition-colors shadow-2xs"
            >
              Sign In
            </button>
          ) : (
            <>
              {account.isStaff && (
                <button
                  onClick={onOpenDashboard}
                  aria-label="Dashboard"
                  title="Newsroom Dashboard"
                  className="hidden sm:inline-flex items-center gap-1.5 p-1.5 sm:p-2 xl:px-2.5 xl:py-1.5 2xl:px-3.5 text-xs font-bold text-white bg-gray-900 rounded-full hover:bg-black transition-colors whitespace-nowrap"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">Dashboard</span>
                </button>
              )}
              <div className="relative" ref={accountMenuRef}>
                <button
                  onClick={() => setAccountMenuOpen((o) => !o)}
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  aria-label="Account menu"
                  className="inline-flex items-center gap-1.5 p-0.5 xl:pr-2 2xl:pr-3 rounded-full border border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  <span className="w-7 h-7 rounded-full bg-[#D90429] text-white text-[11px] font-black flex items-center justify-center shrink-0">
                    {account.initials}
                  </span>
                  <span className="hidden xl:inline text-xs font-bold text-gray-800 max-w-[72px] 2xl:max-w-[104px] truncate">{account.displayName}</span>
                  <ChevronDown className="hidden xl:block w-3.5 h-3.5 text-gray-500" />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-xl border border-gray-200 shadow-xl py-1.5 z-[60] text-sm"
                  >
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="font-bold text-gray-900 truncate">{account.profile?.full_name || account.displayName}</p>
                      <p className="text-xs text-gray-500 truncate">{account.user?.email}</p>
                    </div>
                    {account.isStaff && (
                      <button
                        role="menuitem"
                        onClick={() => { setAccountMenuOpen(false); onOpenDashboard(); }}
                        className="w-full min-h-[44px] px-4 flex items-center gap-2.5 text-left font-semibold text-gray-800 hover:bg-gray-50"
                      >
                        <LayoutDashboard className="w-4 h-4 text-gray-500" /> Newsroom Dashboard
                      </button>
                    )}
                    <button
                      role="menuitem"
                      onClick={() => { setAccountMenuOpen(false); onOpenSaved(); }}
                      className="w-full min-h-[44px] px-4 flex items-center gap-2.5 text-left font-semibold text-gray-800 hover:bg-gray-50"
                    >
                      <Bookmark className="w-4 h-4 text-gray-500" />
                      <span className="flex-1">Saved Stories</span>
                      <span className="text-xs font-bold bg-gray-100 text-gray-700 rounded-full px-2 py-0.5">{savedCount}</span>
                    </button>
                    {isReader && (
                      <button
                        role="menuitemcheckbox"
                        aria-checked={alertsOn}
                        onClick={() => account.setNewsletterOptIn(!alertsOn)}
                        className="w-full min-h-[44px] px-4 flex items-center gap-2.5 text-left font-semibold text-gray-800 hover:bg-gray-50"
                      >
                        <Bell className="w-4 h-4 text-gray-500" />
                        <span className="flex-1">Breaking News Alerts</span>
                        <span className={`relative inline-flex w-9 h-5 rounded-full transition-colors ${alertsOn ? 'bg-emerald-500' : 'bg-gray-300'}`}>
                          <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${alertsOn ? 'translate-x-4' : ''}`} />
                        </span>
                      </button>
                    )}
                    <div className="border-t border-gray-100 mt-1 pt-1">
                      <button
                        role="menuitem"
                        onClick={() => { setAccountMenuOpen(false); account.signOut(); }}
                        className="w-full min-h-[44px] px-4 flex items-center gap-2.5 text-left font-semibold text-red-700 hover:bg-red-50"
                      >
                        <LogOut className="w-4 h-4" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 3. MOBILE CATEGORY SWIPE BAR (CRITICAL FOR INSTAGRAM THUMB TRAFFIC) */}
      <div className="lg:hidden bg-white border-t border-gray-100 px-3 py-2 overflow-x-auto no-scrollbar flex items-center gap-1.5">
        <button
          onClick={() => onSelectCategory('All')}
          className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-bold transition-all ${
            selectedCategory === 'All'
              ? 'bg-[#D90429] text-white shadow-xs'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          All
        </button>
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat;
          return (
            <button
              key={cat}
              onClick={() => onSelectCategory(cat)}
              className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                isActive
                  ? 'bg-[#D90429] text-white font-bold shadow-xs'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* 4. COMPACT TRENDING TICKER BAR (hidden when no headlines exist) */}
      {tickerBase.length > 0 && (
        <div className="bg-gray-50 border-t border-gray-200 flex items-stretch overflow-hidden text-xs">
          {/* Solid Red Trending Badge */}
          <div className="bg-[#D90429] text-white text-[11px] font-extrabold px-3 sm:px-4 py-1.5 uppercase tracking-wider flex items-center gap-1.5 flex-shrink-0 shadow-sm z-10">
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span>TRENDING</span>
          </div>

          {/* Scrolling Ticker Line (lively smooth speed, seamless infinite loop, pauses on hover) */}
          <div className="overflow-hidden relative flex-1 flex items-center py-1.5">
            <div
              className="flex w-max animate-ticker ticker-track whitespace-nowrap text-gray-700 font-medium"
              style={{ animationDuration: `${tickerDurationSeconds}s` }}
            >
              {tickerBase.concat(tickerBase).map((item, idx) => (
                <span
                  key={idx}
                  onClick={() => onArticleClick && onArticleClick(item)}
                  className="inline-flex items-center mx-3 cursor-pointer hover:text-[#D90429] hover:underline transition-colors"
                >
                  <span>{item}</span>
                  <span className="text-gray-300 ml-6">|</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. SLIDE-OUT DRAWER — portalled to <body> so the header's sticky/backdrop-blur
             stacking context can't clip it; sits above ticker, ads and audio player. */}
      {mobileMenuOpen && createPortal(
        <div className="fixed inset-0 z-[100] h-[100dvh] bg-black/60 backdrop-blur-xs flex" onClick={closeDrawer}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-[82%] max-w-sm h-[100dvh] overflow-y-auto overscroll-contain p-5 shadow-2xl flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center">
                  <img
                    src="/ipulse-logo-wide.png"
                    alt="iPulse24"
                    className="h-8 w-auto object-contain rounded-sm"
                  />
                </div>
                <button
                  onClick={closeDrawer}
                  aria-label="Close menu"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-gray-700 hover:bg-gray-100"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Account */}
              <div className="mt-4">
                {isSignedIn ? (
                  <div className="p-3 rounded-xl border border-gray-200 space-y-1">
                    <div className="flex items-center gap-2.5 pb-2">
                      <span className="w-9 h-9 rounded-full bg-[#D90429] text-white text-xs font-black flex items-center justify-center shrink-0">
                        {account.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-900 truncate">{account.profile?.full_name || account.displayName}</p>
                        <p className="text-[11px] text-gray-500 truncate">{account.user?.email}</p>
                      </div>
                    </div>
                    {account.isStaff && (
                      <button onClick={fromDrawer(onOpenDashboard)} className="w-full min-h-[44px] px-2 rounded-lg flex items-center gap-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-100">
                        <LayoutDashboard className="w-4 h-4 text-gray-500" /> Newsroom Dashboard
                      </button>
                    )}
                    <button onClick={fromDrawer(onOpenSaved)} className="w-full min-h-[44px] px-2 rounded-lg flex items-center gap-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-100">
                      <Bookmark className="w-4 h-4 text-gray-500" />
                      <span className="flex-1 text-left">Saved Stories</span>
                      <span className="text-xs font-bold bg-gray-100 text-gray-700 rounded-full px-2 py-0.5">{savedCount}</span>
                    </button>
                    {isReader && (
                      <button
                        onClick={() => account.setNewsletterOptIn(!alertsOn)}
                        aria-pressed={alertsOn}
                        className="w-full min-h-[44px] px-2 rounded-lg flex items-center gap-2.5 text-sm font-semibold text-gray-800 hover:bg-gray-100"
                      >
                        <Bell className="w-4 h-4 text-gray-500" />
                        <span className="flex-1 text-left">Breaking News Alerts</span>
                        <span className={`relative inline-flex w-9 h-5 rounded-full transition-colors ${alertsOn ? 'bg-emerald-500' : 'bg-gray-300'}`}>
                          <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${alertsOn ? 'translate-x-4' : ''}`} />
                        </span>
                      </button>
                    )}
                    <button onClick={fromDrawer(() => account.signOut())} className="w-full min-h-[44px] px-2 rounded-lg flex items-center gap-2.5 text-sm font-semibold text-red-700 hover:bg-red-50">
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={fromDrawer(onOpenSignIn)}
                    className="w-full min-h-[44px] rounded-xl border border-gray-300 text-sm font-bold text-gray-800 flex items-center justify-center gap-2 hover:bg-gray-50"
                  >
                    <UserRound className="w-4 h-4" /> Sign In / Create Account
                  </button>
                )}
              </div>

              {/* Mobile Edition Toggle */}
              <div className="mt-4 p-3 bg-gray-50 rounded-xl border border-gray-200">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">Preferred Edition</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={fromDrawer(() => onSelectEdition('kenya'))}
                    className={`min-h-[44px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                      currentEdition === 'kenya' ? 'bg-[#D90429] text-white' : 'bg-white border text-gray-700'
                    }`}
                  >
                    <span>🇰🇪</span> Kenya Focus
                  </button>
                  <button
                    onClick={fromDrawer(() => onSelectEdition('international'))}
                    className={`min-h-[44px] py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                      currentEdition === 'international' ? 'bg-[#D90429] text-white' : 'bg-white border text-gray-700'
                    }`}
                  >
                    <span>🌍</span> Global Wire
                  </button>
                </div>
              </div>

              {/* Categories list */}
              <div className="mt-5 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-2 mb-2">News Categories</p>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={fromDrawer(() => onSelectCategory(cat))}
                    className={`w-full min-h-[44px] text-left px-3 py-2 rounded-lg text-sm font-semibold flex items-center justify-between ${
                      selectedCategory === cat ? 'bg-red-50 text-[#D90429]' : 'text-gray-800 hover:bg-gray-100'
                    }`}
                  >
                    <span>{cat}</span>
                    <ChevronDown className="w-4 h-4 text-gray-400 -rotate-90" />
                  </button>
                ))}
              </div>
            </div>

            {/* Bottom links */}
            <div className="pt-6 border-t border-gray-200 space-y-3">
              <button
                onClick={fromDrawer(onOpenAdvertiseModal)}
                className="w-full min-h-[44px] py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:bg-black"
              >
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <span>Advertise with iPulse24</span>
              </button>
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-medium text-gray-500">
                <a href={SOCIAL_LINKS.facebook} target="_blank" rel="noopener noreferrer" className="hover:text-[#D90429]">
                  Facebook
                </a>
                <a href={SOCIAL_LINKS.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-[#D90429]">
                  Instagram
                </a>
                <a href={SOCIAL_LINKS.tiktok} target="_blank" rel="noopener noreferrer" className="hover:text-[#D90429]">
                  TikTok
                </a>
                <a href={SOCIAL_LINKS.x} target="_blank" rel="noopener noreferrer" className="hover:text-[#D90429]">
                  X
                </a>
                <a href={SOCIAL_LINKS.youtube} target="_blank" rel="noopener noreferrer" className="hover:text-[#D90429]">
                  YouTube
                </a>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </header>
  );
};
