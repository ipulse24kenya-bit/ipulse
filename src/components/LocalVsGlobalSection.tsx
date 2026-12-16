import React, { useState } from 'react';
import { 
  Building2, 
  Globe2, 
  TrendingUp, 
  Clock, 
  MapPin, 
  ArrowRight,
  Sparkles,
  Share2
} from 'lucide-react';
import { Article, AdUnit, AdSlotState, Edition } from '../types';
import { AdSlot } from './AdSlot';
import { hasLiveCreative } from '../lib/adsense';

interface LocalVsGlobalSectionProps {
  /** Published feed stories for the Kenya track, newest first. */
  kenyaStories: Article[];
  /** Published feed stories for the International track, newest first. */
  globalStories: Article[];
  isLoading?: boolean;
  /** Placeholder copy + live slot state for the in-feed native card. */
  inFeedAd: AdUnit;
  inFeedAdSlot?: AdSlotState;
  sidebarAd1?: AdUnit;
  sidebarAdSlot1?: AdSlotState;
  sidebarAd2?: AdUnit;
  sidebarAdSlot2?: AdSlotState;
  bottomBannerAd?: AdUnit;
  bottomBannerSlot?: AdSlotState;
  onArticleClick: (article: Article) => void;
  isMonetizationMode: boolean;
  onOpenAdvertiseModal: () => void;
  /** Global edition leads with the International track. */
  edition?: Edition;
}

export const LocalVsGlobalSection: React.FC<LocalVsGlobalSectionProps> = ({
  kenyaStories: KENYA_LOCAL_STORIES,
  globalStories: INTERNATIONAL_STORIES,
  isLoading = false,
  inFeedAd,
  inFeedAdSlot,
  sidebarAd1,
  sidebarAdSlot1,
  sidebarAd2,
  sidebarAdSlot2,
  bottomBannerAd,
  bottomBannerSlot,
  onArticleClick,
  isMonetizationMode,
  onOpenAdvertiseModal,
  edition = 'kenya'
}) => {
  const showRail1 = Boolean(sidebarAd1 && (isMonetizationMode || hasLiveCreative(sidebarAdSlot1)));
  const showRail2 = Boolean(sidebarAd2 && (isMonetizationMode || hasLiveCreative(sidebarAdSlot2)));
  const showSidebar = showRail1 || showRail2;
  const showBottomBanner = Boolean(bottomBannerAd && (isMonetizationMode || hasLiveCreative(bottomBannerSlot)));
  const globalFirst = edition === 'international';
  const [mobileTrack, setMobileTrack] = useState<'kenya' | 'global'>(globalFirst ? 'global' : 'kenya');
  // Switching edition re-selects the matching mobile tab (state adjusted during render).
  const [trackedEdition, setTrackedEdition] = useState(globalFirst);
  if (trackedEdition !== globalFirst) {
    setTrackedEdition(globalFirst);
    setMobileTrack(globalFirst ? 'global' : 'kenya');
  }

  return (
    <section className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-8">
      {/* Section Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-200 mb-6 gap-3">
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            Dual Pulse: Kenya vs. The World
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Real-time coverage from all 47 Kenyan county corridors to international financial and tech centers.
          </p>
        </div>

        {/* Mobile Tab Switcher (Zero Endless Scrolling for Instagram Visitors!) */}
        <div className="sm:hidden flex bg-gray-100 p-1 rounded-xl border border-gray-200">
          <button
            onClick={() => setMobileTrack('kenya')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mobileTrack === 'kenya'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-gray-700 hover:text-black'
            }`}
          >
            <span>🇰🇪</span>
            <span>Kenyan Local</span>
          </button>
          <button
            onClick={() => setMobileTrack('global')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
              mobileTrack === 'global'
                ? 'bg-red-600 text-white shadow-sm'
                : 'text-gray-700 hover:text-black'
            }`}
          >
            <span>🌍</span>
            <span>International</span>
          </button>
        </div>
      </div>

      {/* DUAL-TRACK FEED (+ OPTIONAL DESKTOP SIDEBAR RAIL, STACKS CLEANLY ON MOBILE) */}
      <div className={showSidebar ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-start' : ''}>
        <div className={`${showSidebar ? 'lg:col-span-9 ' : ''}grid grid-cols-1 lg:grid-cols-2 ${showSidebar ? 'gap-6' : 'gap-8'}`}>
        
        {/* ========================================================
            TRACK 1: 🇰🇪 KENYA LOCAL PULSE (Counties, SMEs, Devolution)
            ======================================================== */}
        <div className={`space-y-4 ${globalFirst ? 'lg:order-2' : ''} ${mobileTrack === 'global' ? 'hidden sm:block' : 'block'}`}>
          <div className="flex items-center justify-between pb-2 border-b-2 border-red-600">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
              <h3 className="font-serif font-black text-lg text-gray-900 flex items-center gap-1.5">
                <span>🇰🇪</span> Kenya Pulse: Counties & Economy
              </h3>
            </div>
            <span className="text-xs text-red-600 font-bold hover:underline cursor-pointer">
              View All Counties →
            </span>
          </div>

          {/* Lead Local Story */}
          {KENYA_LOCAL_STORIES[0] && (
            <article
              onClick={() => onArticleClick(KENYA_LOCAL_STORIES[0])}
              className="group cursor-pointer bg-white rounded-xl overflow-hidden border border-gray-200 hover:shadow-lg transition-all"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-gray-100">
                <img
                  src={KENYA_LOCAL_STORIES[0].imageUrl}
                  alt={KENYA_LOCAL_STORIES[0].title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                <span className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                  {KENYA_LOCAL_STORIES[0].category}
                </span>
              </div>
              <div className="p-4">
                <h4 className="font-serif font-bold text-base sm:text-lg text-gray-900 leading-snug group-hover:text-red-600 transition-colors">
                  {KENYA_LOCAL_STORIES[0].title}
                </h4>
                <p className="text-xs sm:text-sm text-gray-600 mt-2 line-clamp-2 leading-relaxed">
                  {KENYA_LOCAL_STORIES[0].excerpt}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-red-500" />
                    {KENYA_LOCAL_STORIES[0].publishedLabel || KENYA_LOCAL_STORIES[0].timeAgo}
                  </span>
                  <span className="font-medium text-gray-700">By {KENYA_LOCAL_STORIES[0].author}</span>
                </div>
              </div>
            </article>
          )}

          {!isLoading && KENYA_LOCAL_STORIES.length === 0 && (
            <p className="py-6 text-center text-xs text-gray-400">No Kenya stories published yet.</p>
          )}

          {/* Local Feed List Items */}
          {KENYA_LOCAL_STORIES.length > 1 && (
          <div className="divide-y divide-gray-100 bg-white rounded-xl border border-gray-200 overflow-hidden">
            {KENYA_LOCAL_STORIES.slice(1).map((story) => (
              <article
                key={story.id}
                onClick={() => onArticleClick(story)}
                className="group cursor-pointer p-3.5 hover:bg-gray-50 flex gap-3.5 items-center transition-colors"
              >
                <div className="w-20 h-16 sm:w-24 sm:h-20 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                  <img
                    src={story.imageUrl}
                    alt={story.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-[10px] text-gray-500 mb-0.5">
                    <span className="font-bold text-red-600 uppercase">{story.category}</span>
                    <span>•</span>
                    <span>{story.timeAgo}</span>
                  </div>
                  <h5 className="font-serif font-bold text-xs sm:text-sm text-gray-900 leading-snug group-hover:text-red-600 transition-colors line-clamp-2">
                    {story.title}
                  </h5>
                </div>
              </article>
            ))}
          </div>
          )}
        </div>

        {/* ========================================================
            TRACK 2: 🌍 GLOBAL PULSE (US, Europe, Markets & Tech)
            ======================================================== */}
        <div className={`space-y-4 ${globalFirst ? 'sm:order-first lg:order-1' : ''} ${mobileTrack === 'kenya' ? 'hidden sm:block' : 'block'}`}>
          <div className="flex items-center justify-between pb-2 border-b-2 border-gray-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span>
              <h3 className="font-serif font-black text-lg text-gray-900 flex items-center gap-1.5">
                <span>🌍</span> Global Pulse: Markets & World Wire
              </h3>
            </div>
            <span className="text-xs text-gray-600 font-bold hover:underline cursor-pointer">
              World Edition →
            </span>
          </div>

          {/* In-Feed Native Sponsored Story Card (Smart Monetization Demonstration) */}
          <AdSlot
            ad={inFeedAd}
            slot={inFeedAdSlot}
            isMonetizationMode={isMonetizationMode}
            onOpenAdvertiseModal={onOpenAdvertiseModal}
          />

          {!isLoading && INTERNATIONAL_STORIES.length === 0 && (
            <p className="py-6 text-center text-xs text-gray-400">No international stories published yet.</p>
          )}

          {/* Global Feed List Items */}
          {INTERNATIONAL_STORIES.length > 0 && (
          <div className="divide-y divide-gray-100 bg-white rounded-xl border border-gray-200 overflow-hidden">
            {INTERNATIONAL_STORIES.map((story) => (
              <article
                key={story.id}
                onClick={() => onArticleClick(story)}
                className="group cursor-pointer p-3.5 hover:bg-gray-50 flex gap-3.5 items-center transition-colors"
              >
                <div className="w-20 h-16 sm:w-24 sm:h-20 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                  <img
                    src={story.imageUrl}
                    alt={story.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    loading="lazy"
                  />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 text-[10px] text-gray-500 mb-0.5">
                    <span className="font-bold text-blue-600 uppercase">{story.category}</span>
                    <span>•</span>
                    <span>{story.timeAgo}</span>
                  </div>
                  <h5 className="font-serif font-bold text-xs sm:text-sm text-gray-900 leading-snug group-hover:text-red-600 transition-colors line-clamp-2">
                    {story.title}
                  </h5>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-1 hidden sm:block">
                    {story.excerpt}
                  </p>
                </div>
              </article>
            ))}
          </div>
          )}

        </div>

        </div>

        {showSidebar && (
          <aside aria-label="Sponsored sidebar" className="lg:col-span-3 lg:sticky lg:top-24 self-start space-y-5">
            {showRail1 && sidebarAd1 && (
              <AdSlot
                ad={sidebarAd1}
                slot={sidebarAdSlot1}
                variant="half-page"
                isMonetizationMode={isMonetizationMode}
                onOpenAdvertiseModal={onOpenAdvertiseModal}
              />
            )}
            {showRail2 && sidebarAd2 && (
              <AdSlot
                ad={sidebarAd2}
                slot={sidebarAdSlot2}
                variant="box"
                isMonetizationMode={isMonetizationMode}
                onOpenAdvertiseModal={onOpenAdvertiseModal}
              />
            )}
          </aside>
        )}
      </div>

      {showBottomBanner && bottomBannerAd && (
        <div className="mt-8">
          <AdSlot
            ad={bottomBannerAd}
            slot={bottomBannerSlot}
            isMonetizationMode={isMonetizationMode}
            onOpenAdvertiseModal={onOpenAdvertiseModal}
          />
        </div>
      )}
    </section>
  );
};
