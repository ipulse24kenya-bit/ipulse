import React, { useMemo } from 'react';
import { Clock, Share2, Bookmark, Flame, Zap, ArrowUpRight } from 'lucide-react';
import { Article, Edition, AdUnit, AdSlotState, ArticlePlacement } from '../types';
import { AdSlot } from './AdSlot';

type HeroSlot = Exclude<ArticlePlacement, 'feed'>;
const SLOT_CAPACITY: Record<HeroSlot, number> = { hero_main: 1, hero_left: 2, hero_sub: 3, hero_right: 3 };
const SLOT_ORDER: HeroSlot[] = ['hero_main', 'hero_left', 'hero_sub', 'hero_right'];

/**
 * Assigns articles to hero slots: explicit placements first (newest first, never reused).
 * The lead slot always falls back to the newest story so the grid never has a hole there.
 * With `autoFill`, any slot still short is topped up from the remaining stories (newest first,
 * no duplicates) so an edition with few explicit placements still renders every column.
 */
function fillHeroSlots(articles: Article[], autoFill: boolean): Record<HeroSlot, Article[]> {
  const used = new Set<string>();
  const out: Record<HeroSlot, Article[]> = { hero_main: [], hero_left: [], hero_sub: [], hero_right: [] };
  const take = (slot: HeroSlot, a: Article) => {
    out[slot].push(a);
    used.add(a.id);
  };

  const main = articles.find((a) => a.isBreaking) ?? articles.find((a) => a.placement === 'hero_main') ?? articles[0];
  if (main) take('hero_main', main);

  for (const slot of SLOT_ORDER.slice(1)) {
    for (const a of articles) {
      if (out[slot].length >= SLOT_CAPACITY[slot]) break;
      if (a.placement === slot && !used.has(a.id)) take(slot, a);
    }
  }

  if (autoFill) {
    const remaining = articles
      .filter((a) => !used.has(a.id))
      .sort((a, b) => (b.publishedAt ? Date.parse(b.publishedAt) : 0) - (a.publishedAt ? Date.parse(a.publishedAt) : 0));
    for (const slot of SLOT_ORDER) {
      while (out[slot].length < SLOT_CAPACITY[slot] && remaining.length) take(slot, remaining.shift()!);
    }
  }
  return out;
}

interface HeroEditorialGridProps {
  currentEdition: Edition;
  /** Edition-filtered published articles (any placement), newest first. */
  articles: Article[];
  isLoading?: boolean;
  /** Placeholder copy + live slot state for the mobile banner under the hero. */
  mobileAd: AdUnit;
  mobileAdSlot?: AdSlotState;
  onArticleClick: (article: Article) => void;
  isMonetizationMode: boolean;
  onOpenAdvertiseModal: () => void;
}

/** Neutral loading block with the same footprint as the card it stands in for (no layout shift). */
const CardSkeleton: React.FC<{ variant: 'hero' | 'card' | 'compact' }> = ({ variant }) => {
  if (variant === 'hero') {
    return <div className="aspect-[16/10] w-full rounded-xl bg-gray-200 animate-pulse" />;
  }
  if (variant === 'compact') {
    return (
      <div className="flex gap-3 items-center animate-pulse">
        <div className="w-24 h-20 flex-shrink-0 rounded-lg bg-gray-200" />
        <div className="flex-1 space-y-2">
          <div className="h-3 bg-gray-200 rounded w-full" />
          <div className="h-3 bg-gray-200 rounded w-2/3" />
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-2 animate-pulse">
      <div className="aspect-[16/10] w-full rounded-lg bg-gray-200" />
      <div className="h-3 bg-gray-200 rounded w-full" />
      <div className="h-3 bg-gray-200 rounded w-2/3" />
    </div>
  );
};

export const HeroEditorialGrid: React.FC<HeroEditorialGridProps> = ({
  currentEdition,
  articles,
  isLoading = false,
  mobileAd,
  mobileAdSlot,
  onArticleClick,
  isMonetizationMode,
  onOpenAdvertiseModal,
}) => {
  const showSkeleton = isLoading && articles.length === 0;
  // Every edition: editor placements win; only slots left short are auto-filled from remaining stories.
  const slots = useMemo(() => fillHeroSlots(articles, true), [articles]);
  const heroStory: Article | undefined = slots.hero_main[0];
  const [leftStory1, leftStory2] = slots.hero_left;
  const subStories = slots.hero_sub;
  const [rightStory1, rightStory2, rightStory3] = slots.hero_right;

  const isHighlighted = (edition: string) => {
    if (currentEdition === 'all') return true;
    return edition === currentEdition || edition === 'both';
  };

  return (
    <section className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-6">
      {/* 12-COLUMN EDITORIAL GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        
        {/* ========================================================
            COLUMN 2 (CENTER HERO): ON MOBILE IT RENDERS FIRST (order-1 lg:order-2)
            ======================================================== */}
        <div className="lg:col-span-6 order-1 lg:order-2 space-y-4">
          
          {/* MAIN HERO CARD */}
          {showSkeleton && <CardSkeleton variant="hero" />}
          {heroStory && (
          <article
            onClick={() => onArticleClick(heroStory)}
            className={`group cursor-pointer relative overflow-hidden rounded-xl bg-gray-900 shadow-md transition-all duration-300 hover:shadow-xl ${
              !isHighlighted(heroStory.edition) ? 'opacity-90' : ''
            }`}
          >
            {/* Image container with 16/10 aspect ratio */}
            <div className="relative aspect-[16/10] w-full overflow-hidden">
              <img
                src={heroStory.imageUrl}
                alt={heroStory.title}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                loading="eager"
              />
              {/* Dark bottom gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />
            </div>

            {/* Overlaid Editorial Content */}
            <div className="absolute inset-0 flex flex-col justify-end p-4 sm:p-6 text-white pointer-events-none">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {heroStory.isBreaking && (
                  <span className="inline-flex items-center gap-1 bg-[#D90429] text-white text-[11px] sm:text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded shadow-md ring-2 ring-white/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" aria-hidden="true" />
                    <Zap className="w-3 h-3 fill-current" />
                    BREAKING
                  </span>
                )}
                <span
                  className={`${
                    heroStory.isBreaking ? 'bg-black/65 border border-white/25' : 'bg-[#D90429]'
                  } text-white text-[11px] sm:text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded shadow-sm`}
                >
                  {heroStory.category}
                </span>
                <span className="text-[11px] sm:text-xs text-gray-300 font-medium flex items-center gap-1">
                  <Clock className="w-3 h-3 text-red-400" />
                  {heroStory.publishedLabel || heroStory.timeAgo}
                </span>
              </div>

              <h1 className="font-serif font-black text-xl sm:text-2xl lg:text-3xl leading-snug sm:leading-tight text-white group-hover:text-red-100 transition-colors drop-shadow-md">
                {heroStory.title}
              </h1>

              <p className="mt-2 text-xs sm:text-sm text-gray-200 line-clamp-2 leading-relaxed drop-shadow font-normal hidden sm:block">
                {heroStory.excerpt}
              </p>

              <div className="mt-3 flex items-center justify-between text-[11px] text-gray-300 pt-2 border-t border-white/20">
                <span className="font-medium text-gray-200">By {heroStory.author || 'Editorial Team'}</span>
                <span className="flex items-center gap-1 text-red-400 font-semibold group-hover:translate-x-1 transition-transform">
                  Full Story <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </article>
          )}

          {/* MOBILE COMPACT NATIVE AD (Zero disruption, renders only on mobile below hero) */}
          {mobileAdSlot !== null && (
          <div className="block lg:hidden">
            <AdSlot
              ad={mobileAd}
              slot={mobileAdSlot}
              isMonetizationMode={isMonetizationMode}
              onOpenAdvertiseModal={onOpenAdvertiseModal} 
            />
          </div>
          )}

          {/* 3-CARD SUB-GRID BELOW HERO
              Mobile Behavior: sleek horizontal compact cards (w-24 h-20 thumbnail left, text right)
              Desktop Behavior: 3 vertical cards side-by-side
          */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 divide-y divide-gray-100 sm:divide-y-0">
            {showSkeleton && [0, 1, 2].map((i) => <CardSkeleton key={i} variant="card" />)}
            {subStories.map((story) => (
              <article
                key={story.id}
                onClick={() => onArticleClick(story)}
                className="group cursor-pointer pt-3 sm:pt-0 flex sm:flex-col gap-3 sm:gap-2 transition-all"
              >
                {/* Image: compact w-24 h-20 on mobile, aspect-[16/10] on desktop */}
                <div className="w-24 h-20 sm:w-full sm:h-auto sm:aspect-[16/10] flex-shrink-0 overflow-hidden rounded-lg bg-gray-100">
                  <img
                    src={story.imageUrl}
                    alt={story.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>

                {/* Content */}
                <div className="flex-1 flex flex-col justify-between">
                  <h3 className="font-serif font-bold text-xs sm:text-sm text-gray-900 leading-snug group-hover:text-[#D90429] transition-colors line-clamp-3">
                    {story.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-1.5 text-[11px] text-gray-500">
                    <span className="text-[#D90429] font-semibold">{story.category}</span>
                    <span>•</span>
                    <span>{story.timeAgo}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>

        </div>

        {/* ========================================================
            COLUMN 1 (LEFT LATEST NEWS): order-2 lg:order-1
            ======================================================== */}
        <div className="lg:col-span-3 order-2 lg:order-1 space-y-4 pt-2 lg:pt-0">
          <div className="flex items-center justify-between pb-1 border-b-2 border-red-600">
            <h2 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#D90429] animate-pulse" aria-hidden="true" />
              LATEST News
            </h2>
            <span className="text-[11px] font-semibold text-gray-500">Just In</span>
          </div>

          {showSkeleton && [0, 1].map((i) => <CardSkeleton key={i} variant="card" />)}

          {/* Left Story 1 */}
          {leftStory1 && (
          <article
            onClick={() => onArticleClick(leftStory1)}
            className="group cursor-pointer space-y-2 bg-white rounded-lg p-2.5 sm:p-0 hover:bg-gray-50/70 sm:hover:bg-transparent transition-colors"
          >
            <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-gray-100">
              <img
                src={leftStory1.imageUrl}
                alt={leftStory1.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif font-bold text-sm sm:text-base text-gray-900 leading-snug group-hover:text-[#D90429] transition-colors">
                {leftStory1.title}
              </h3>
              <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                {leftStory1.excerpt}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-gray-500 pt-1">
                <span className="font-semibold text-gray-700">{leftStory1.publishedLabel || leftStory1.timeAgo}</span>
                <span>|</span>
                <span className="text-[#D90429] font-medium">{leftStory1.category}</span>
              </div>
            </div>
          </article>
          )}

          {/* Left Story 2 */}
          {leftStory2 && (
          <article
            onClick={() => onArticleClick(leftStory2)}
            className="group cursor-pointer space-y-2 pt-3 border-t border-gray-100 bg-white rounded-lg p-2.5 sm:p-0 hover:bg-gray-50/70 sm:hover:bg-transparent transition-colors"
          >
            <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-gray-100">
              <img
                src={leftStory2.imageUrl}
                alt={leftStory2.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif font-bold text-sm sm:text-base text-gray-900 leading-snug group-hover:text-[#D90429] transition-colors">
                {leftStory2.title}
              </h3>
              <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                {leftStory2.excerpt}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-gray-500 pt-1">
                <span className="font-semibold text-gray-700">{leftStory2.timeAgo}</span>
                <span>|</span>
                <span className="text-[#D90429] font-medium">{leftStory2.category}</span>
              </div>
            </div>
          </article>
          )}
        </div>

        {/* ========================================================
            COLUMN 3 (RIGHT GLOBAL, SPORTS & ENTERTAINMENT): order-3
            ======================================================== */}
        <div className="lg:col-span-3 order-3 space-y-4 pt-2 lg:pt-0">
          <div className="flex items-center justify-between pb-1 border-b-2 border-gray-800">
            <h2 className="text-xs font-black uppercase tracking-wider text-gray-900 flex items-center gap-1.5">
              <span>🌍</span> Global & Sports
            </h2>
            <span className="text-[11px] font-semibold text-gray-500">World Beat</span>
          </div>

          {showSkeleton && (
            <>
              <CardSkeleton variant="card" />
              <CardSkeleton variant="card" />
              <CardSkeleton variant="compact" />
            </>
          )}

          {/* Right Story 1 */}
          {rightStory1 && (
          <article
            onClick={() => onArticleClick(rightStory1)}
            className="group cursor-pointer space-y-2 bg-white rounded-lg p-2.5 sm:p-0 hover:bg-gray-50/70 sm:hover:bg-transparent transition-colors"
          >
            <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-gray-100">
              <img
                src={rightStory1.imageUrl}
                alt={rightStory1.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif font-bold text-sm sm:text-base text-gray-900 leading-snug group-hover:text-[#D90429] transition-colors">
                {rightStory1.title}
              </h3>
              <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                {rightStory1.excerpt}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-gray-500 pt-1">
                <span className="font-semibold text-gray-700">{rightStory1.publishedLabel || rightStory1.timeAgo}</span>
                <span>|</span>
                <span className="text-[#D90429] font-medium">{rightStory1.category}</span>
              </div>
            </div>
          </article>
          )}

          {/* Right Story 2 */}
          {rightStory2 && (
          <article
            onClick={() => onArticleClick(rightStory2)}
            className="group cursor-pointer space-y-2 pt-3 border-t border-gray-100 bg-white rounded-lg p-2.5 sm:p-0 hover:bg-gray-50/70 sm:hover:bg-transparent transition-colors"
          >
            <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-gray-100">
              <img
                src={rightStory2.imageUrl}
                alt={rightStory2.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
            </div>
            <div className="space-y-1">
              <h3 className="font-serif font-bold text-sm sm:text-base text-gray-900 leading-snug group-hover:text-[#D90429] transition-colors">
                {rightStory2.title}
              </h3>
              <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                {rightStory2.excerpt}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-gray-500 pt-1">
                <span className="font-semibold text-gray-700">{rightStory2.timeAgo}</span>
                <span>|</span>
                <span className="text-[#D90429] font-medium">{rightStory2.category}</span>
              </div>
            </div>
          </article>
          )}

          {/* Right Story 3: Horizontal Compact Media Card */}
          {rightStory3 && (
          <article
            onClick={() => onArticleClick(rightStory3)}
            className="group cursor-pointer pt-3 border-t border-gray-100 flex gap-3 items-center bg-white rounded-lg p-2.5 sm:p-0 hover:bg-gray-50/70 sm:hover:bg-transparent transition-colors"
          >
            <div className="w-24 h-20 flex-shrink-0 overflow-hidden rounded-lg bg-gray-100">
              <img
                src={rightStory3.imageUrl}
                alt={rightStory3.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="lazy"
              />
            </div>
            <div className="flex-1">
              <h4 className="font-serif font-bold text-xs sm:text-sm text-gray-900 leading-snug group-hover:text-[#D90429] transition-colors line-clamp-2">
                {rightStory3.title}
              </h4>
              <div className="flex items-center gap-2 text-[11px] text-gray-500 mt-1">
                <span className="font-medium">{rightStory3.timeAgo}</span>
                <span>|</span>
                <span className="text-[#D90429] font-semibold">{rightStory3.category}</span>
              </div>
            </div>
          </article>
          )}

        </div>

      </div>
    </section>
  );
};
