import React, { useState } from 'react';
import { 
  Menu, 
  X, 
  Search, 
  Radio, 
  Headphones, 
  Flame, 
  DollarSign, 
  ChevronDown,
  Globe,
  SlidersHorizontal,
  Share2
} from 'lucide-react';
import { Edition, Category } from '../types';
import { NAV_CATEGORIES } from '../lib/categories';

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
  /** Active staff session → the Sign In pill reads "Dashboard". */
  isStaffSignedIn?: boolean;
}

const CATEGORIES: Category[] = NAV_CATEGORIES;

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
  isStaffSignedIn = false
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-gray-200 transition-all shadow-sm">
      {/* 1. TOP UTILITY / CLIENT PRESENTATION BAR (Discreet & high-value) */}
      <div className="bg-gray-900 text-gray-300 text-xs px-3 sm:px-6 py-1 flex items-center justify-between border-b border-gray-800">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-red-400 font-semibold uppercase tracking-wider text-[10px]">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-ping inline-block"></span>
            Live Wire
          </span>
          <span className="hidden md:inline text-gray-400">
            Nairobi: 24°C • USD/KES: 129.70 • NSE 20: +1.4%
          </span>
        </div>

        <div className="flex items-center gap-3">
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
            <span>{isMonetizationMode ? 'Ad Placements: ON (Inspecting)' : 'View Ad Placements'}</span>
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
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
        {/* Left: Mobile hamburger + Brand Logo + Quick Edition Switcher */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 -ml-1 text-gray-700 hover:text-black hover:bg-gray-100 rounded-md focus:outline-none"
            aria-label="Open Navigation Drawer"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* iPulse24 Brand Logo - Exact Serif & Crimson Accent */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onLogoClick?.();
            }}
            className="flex items-baseline group select-none"
          >
            <span className="font-serif text-2xl sm:text-3xl font-extrabold tracking-tight text-[#D90429] transition-transform group-hover:scale-105 inline-block">
              ipulse
            </span>
            <span className="font-sans text-sm sm:text-base font-black text-gray-900 ml-0.5 align-super">
              24
            </span>
          </a>

          {/* SEGMENTED EDITION QUICK TOGGLE PILL [ 🇰🇪 Kenya | 🌍 International ] */}
          <div className="inline-flex items-center p-0.5 bg-gray-100 border border-gray-200 rounded-full shadow-inner text-xs font-semibold ml-1 sm:ml-2">
            <button
              onClick={() => onSelectEdition('kenya')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-all text-[11px] sm:text-xs ${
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
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-all text-[11px] sm:text-xs ${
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

        {/* Center: Desktop Editorial Category Nav */}
        <nav className="hidden xl:flex items-center space-x-5 text-sm font-semibold text-gray-700">
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => onSelectCategory(cat)}
                className={`relative py-1 transition-colors hover:text-[#D90429] ${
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
        </nav>

        {/* Right: Multimedia Actions, Search & Sign In */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Watch Button */}
          <button
            onClick={onToggleWatch}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 transition-colors"
          >
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse"></span>
            <span>Watch</span>
          </button>

          {/* Listen Button */}
          <button
            onClick={onToggleListen}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 transition-colors"
          >
            <Headphones className="w-3.5 h-3.5 text-[#D90429]" />
            <span className="hidden sm:inline">Listen</span>
          </button>

          {/* Search Trigger */}
          <button
            onClick={onOpenSearch}
            className="p-2 text-gray-600 hover:text-gray-950 hover:bg-gray-100 rounded-full transition-colors"
            aria-label="Search stories"
          >
            <Search className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>

          {/* Sign In Pill */}
          <button
            onClick={onOpenSignIn}
            className="hidden sm:inline-flex items-center px-4 py-1.5 text-xs font-bold text-gray-800 border border-gray-300 rounded-full hover:bg-gray-50 transition-colors shadow-2xs"
          >
            {isStaffSignedIn ? 'Dashboard' : 'Sign In'}
          </button>
        </div>
      </div>

      {/* 3. MOBILE CATEGORY SWIPE BAR (CRITICAL FOR INSTAGRAM THUMB TRAFFIC) */}
      <div className="xl:hidden bg-white border-t border-gray-100 px-3 py-2 overflow-x-auto no-scrollbar flex items-center gap-1.5">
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

      {/* 4. COMPACT TRENDING TICKER BAR */}
      <div className="bg-gray-50 border-t border-gray-200 flex items-stretch overflow-hidden text-xs">
        {/* Solid Red Trending Badge */}
        <div className="bg-[#D90429] text-white text-[11px] font-extrabold px-3 sm:px-4 py-1.5 uppercase tracking-wider flex items-center gap-1.5 flex-shrink-0 shadow-sm z-10">
          <Flame className="w-3.5 h-3.5 fill-current" />
          <span>TRENDING</span>
        </div>

        {/* Scrolling Ticker Line */}
        <div className="overflow-hidden relative flex-1 flex items-center py-1.5">
          <div className="flex animate-ticker whitespace-nowrap text-gray-700 font-medium">
            {TICKER_HEADLINES.concat(TICKER_HEADLINES).map((item, idx) => (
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

      {/* 5. SLIDE-OUT MOBILE DRAWER */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex">
          <div className="bg-white w-[82%] max-w-sm h-full p-5 shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-baseline">
                  <span className="font-serif text-2xl font-black text-[#D90429]">ipulse</span>
                  <span className="font-sans text-xs font-black text-gray-900 ml-0.5">24</span>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-full text-gray-500 hover:bg-gray-100"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Mobile Edition Toggle */}
              <div className="mt-4 p-3 bg-gray-50 rounded-xl border border-gray-200">
                <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">Preferred Edition</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => { onSelectEdition('kenya'); setMobileMenuOpen(false); }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
                      currentEdition === 'kenya' ? 'bg-[#D90429] text-white' : 'bg-white border text-gray-700'
                    }`}
                  >
                    <span>🇰🇪</span> Kenya Focus
                  </button>
                  <button
                    onClick={() => { onSelectEdition('international'); setMobileMenuOpen(false); }}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 ${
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
                    onClick={() => { onSelectCategory(cat); setMobileMenuOpen(false); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold flex items-center justify-between ${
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
                onClick={() => { onOpenAdvertiseModal(); setMobileMenuOpen(false); }}
                className="w-full py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:bg-black"
              >
                <DollarSign className="w-4 h-4 text-emerald-400" />
                <span>Advertise with iPulse24</span>
              </button>
              <p className="text-[11px] text-center text-gray-500">
                Follow @ipulse.24 on Instagram & TikTok
              </p>
            </div>
          </div>

          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}
    </header>
  );
};
