import React, { useMemo, useState } from 'react';
import { Header } from './components/Header';
import { HeroEditorialGrid } from './components/HeroEditorialGrid';
import { MultimediaHub } from './components/MultimediaHub';
import { LocalVsGlobalSection } from './components/LocalVsGlobalSection';
import { BottomAudioPlayer } from './components/BottomAudioPlayer';
import { ArticleReaderModal } from './components/ArticleReaderModal';
import { AdPartnerModal } from './components/AdPartnerModal';
import { SearchModal } from './components/SearchModal';
import { AdSlot } from './components/AdSlot';
import { Footer } from './components/Footer';
import { CategoryFeed } from './components/CategoryFeed';
import { SignInModal } from './components/SignInModal';
import { SavedStoriesModal } from './components/SavedStoriesModal';

import { Edition, Category, Article, AudioItem } from './types';
import { useHomeData } from './hooks/useHomeData';
import { useAccount } from './hooks/useAccount';
import { useSavedArticles } from './hooks/useSavedArticles';
import { CATEGORY_ALIASES } from './lib/categories';
import { navigate } from './lib/router';
// Styled placeholder copy for ad positions awaiting AdSense approval / a direct booking.
import { SAMPLE_ADS } from './data/newsData';

export function App() {
  // Navigation & Edition state
  const [currentEdition, setCurrentEdition] = useState<Edition>('kenya');
  // 'All' = full front page; any other value shows that category's live feed.
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const account = useAccount();
  const saved = useSavedArticles(account.user?.id ?? null);

  const handleSelectCategory = (cat: Category | string) => {
    const resolved = (CATEGORY_ALIASES[cat] ?? cat) as Category;
    setSelectedCategory(resolved);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const showFrontPage = () => handleSelectCategory('All');

  // Edition switch (header pill or drawer): leave any category tab and return to the top of the front page.
  const handleSelectEdition = (edition: Edition) => {
    setCurrentEdition(edition);
    setSelectedCategory('All');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Live Supabase data (falls back to bundled content only on query errors)
  const {
    heroArticles,
    feedArticles,
    trendingArticles,
    tickerHeadlines,
    videos,
    briefings,
    getAdSlot,
    isHeroLoading,
    isFeedLoading,
    isMediaLoading,
  } = useHomeData(currentEdition);

  // Kenya track: kenya + both editions; International track: international only (avoids duplicates side by side).
  const kenyaFeed = useMemo(() => feedArticles.filter(a => a.edition !== 'international'), [feedArticles]);
  const globalFeed = useMemo(() => feedArticles.filter(a => a.edition === 'international'), [feedArticles]);

  // Every story currently loaded (deduped) — used for ticker lookups and offline search fallback.
  const loadedArticles = useMemo(() => {
    const byId = new Map<string, Article>();
    for (const a of [...heroArticles, ...feedArticles, ...trendingArticles]) byId.set(a.id, a);
    return [...byId.values()];
  }, [heroArticles, feedArticles, trendingArticles]);

  // Ticker: current-edition trending stories first. In Global mode, top up with the newest
  // international stories so the ticker leads with world news even when few are flagged trending.
  const editionTicker = useMemo(() => {
    if (trendingArticles.length === 0) return tickerHeadlines; // offline fallback copy
    const matches = (a: Article) => a.edition === currentEdition || a.edition === 'both';
    const topUp = currentEdition === 'international'
      ? [...heroArticles, ...feedArticles].filter((a) => a.edition === 'international')
      : [];
    const ordered = [...trendingArticles.filter(matches), ...topUp, ...trendingArticles.filter((a) => !matches(a))];
    const seen = new Set<string>();
    const unique = ordered.filter((a) => !seen.has(a.id) && seen.add(a.id));
    return unique.slice(0, Math.max(8, trendingArticles.length)).map((a) => a.title);
  }, [trendingArticles, tickerHeadlines, heroArticles, feedArticles, currentEdition]);

  // Monetization Presentation Mode
  const [isMonetizationMode, setIsMonetizationMode] = useState<boolean>(false);

  // Multimedia state
  const [activeAudioTrack, setActiveAudioTrack] = useState<AudioItem | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [showAudioPlayer, setShowAudioPlayer] = useState<boolean>(false);

  // Modals
  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [advertiseModalOpen, setAdvertiseModalOpen] = useState<boolean>(false);
  const [signInOpen, setSignInOpen] = useState<boolean>(false);
  const [signInReason, setSignInReason] = useState<string | undefined>(undefined);
  const [savedOpen, setSavedOpen] = useState<boolean>(false);

  const openSignIn = (reason?: string) => {
    setSignInReason(reason);
    setSignInOpen(true);
  };

  const handleToggleSave = (article: Article) => {
    if (account.status !== 'signed_in') {
      openSignIn('Sign in or create a free account to save stories for later.');
      return;
    }
    saved.toggle(article);
  };

  // Handlers
  const handleArticleClick = (article: Article) => {
    setActiveArticle(article);
  };

  const handleHeadlineSearch = (headline: string) => {
    const found =
      loadedArticles.find(a => a.title === headline) ??
      loadedArticles.find(a => a.title.toLowerCase().includes(headline.toLowerCase().slice(0, 15)));
    if (found) {
      setActiveArticle(found);
    } else {
      setSearchOpen(true);
    }
  };

  const handleScrollToWatch = () => {
    const el = document.getElementById('watch-listen-hub');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handlePlayAudioTrack = (track: AudioItem) => {
    setActiveAudioTrack(track);
    setIsAudioPlaying(true);
    setShowAudioPlayer(true);
  };

  const handleToggleNavbarListen = () => {
    const track = activeAudioTrack ?? briefings[0];
    if (!track) {
      // Nothing published yet: take the reader to the (empty) Listen section instead.
      handleScrollToWatch();
      return;
    }
    setActiveAudioTrack(track);
    setShowAudioPlayer(true);
    setIsAudioPlaying(!isAudioPlaying);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-gray-900 font-sans pb-16 selection:bg-red-500 selection:text-white">

      {/* 1. STICKY TOP NAV & TICKER */}
      <Header
        tickerHeadlines={editionTicker}
        currentEdition={currentEdition}
        onSelectEdition={handleSelectEdition}
        selectedCategory={selectedCategory}
        onSelectCategory={handleSelectCategory}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenSignIn={() => openSignIn()}
        account={account}
        savedCount={saved.count}
        onOpenSaved={() => setSavedOpen(true)}
        onOpenDashboard={() => navigate('/admin')}
        onLogoClick={showFrontPage}
        onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)}
        onToggleWatch={handleScrollToWatch}
        onToggleListen={handleToggleNavbarListen}
        isMonetizationMode={isMonetizationMode}
        onToggleMonetizationMode={() => setIsMonetizationMode(!isMonetizationMode)}
        onArticleClick={handleHeadlineSearch}
      />

      {/* 2. TOP LEADERBOARD AD SLOT (Desktop 728x90, Mobile slim 320x50 capped) */}
      {getAdSlot('top_banner') !== null && (
      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-1 w-full">
        <AdSlot
          ad={SAMPLE_ADS.topLeaderboard}
          slot={getAdSlot('top_banner')}
          isMonetizationMode={isMonetizationMode}
          onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)}
        />
      </div>
      )}

      {/* 3. EDITORIAL HERO GRID (Exact 12-Column Layout from Reference Image) */}
      <main className="flex-1">
        {selectedCategory !== 'All' ? (
          <CategoryFeed
            category={selectedCategory}
            onArticleClick={handleArticleClick}
            onBackToFrontPage={showFrontPage}
          />
        ) : (
        <>
        <HeroEditorialGrid
          currentEdition={currentEdition}
          articles={heroArticles}
          isLoading={isHeroLoading}
          mobileAd={SAMPLE_ADS.mobileSlimBanner}
          mobileAdSlot={getAdSlot('in_feed_2')}
          onArticleClick={handleArticleClick}
          isMonetizationMode={isMonetizationMode}
          onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)}
        />

        {/* 4. DEDICATED WATCH & LISTEN MULTIMEDIA HUB (Dark Slate Theater) */}
        <MultimediaHub
          videos={videos}
          briefings={briefings}
          isLoading={isMediaLoading}
          onPlayAudioTrack={handlePlayAudioTrack}
          currentAudioId={showAudioPlayer ? activeAudioTrack?.id : undefined}
          isAudioPlaying={isAudioPlaying}
          watchListenAd={SAMPLE_ADS.topLeaderboard}
          watchListenAdSlot={getAdSlot('watch_listen_banner')}
          isMonetizationMode={isMonetizationMode}
          onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)}
        />

        {/* 5. LOCAL VS INTERNATIONAL DUAL-TRACK SECTION */}
        <LocalVsGlobalSection
          kenyaStories={kenyaFeed}
          globalStories={globalFeed}
          isLoading={isFeedLoading}
          inFeedAd={SAMPLE_ADS.inFeedNative}
          inFeedAdSlot={getAdSlot('in_feed_1')}
          onArticleClick={handleArticleClick}
          isMonetizationMode={isMonetizationMode}
          onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)}
          edition={currentEdition}
        />
        </>
        )}
      </main>

      {/* 6. PERSISTENT BOTTOM AUDIO PLAYER (When launched via "🎧 Listen" or podcast cards) */}
      {showAudioPlayer && activeAudioTrack && (
        <BottomAudioPlayer
          track={activeAudioTrack}
          isPlaying={isAudioPlaying}
          onTogglePlay={() => setIsAudioPlaying(!isAudioPlaying)}
          onClose={() => {
            setIsAudioPlaying(false);
            setShowAudioPlayer(false);
          }}
        />
      )}

      {/* 7. ARTICLE READER DRAWER / MODAL */}
      <ArticleReaderModal
        article={activeArticle}
        onClose={() => setActiveArticle(null)}
        onSelectRelated={(art) => setActiveArticle(art)}
        isSaved={activeArticle ? saved.isSaved(activeArticle.id) : false}
        onToggleSave={handleToggleSave}
      />

      {/* 10. READER ACCOUNT: SIGN IN / CREATE ACCOUNT + SAVED STORIES */}
      <SignInModal
        isOpen={signInOpen}
        onClose={() => setSignInOpen(false)}
        account={account}
        reason={signInReason}
        onStaffSignedIn={() => navigate('/admin')}
      />

      <SavedStoriesModal
        isOpen={savedOpen}
        onClose={() => setSavedOpen(false)}
        saved={saved}
        onOpenArticle={(art) => {
          setSavedOpen(false);
          setActiveArticle(art);
        }}
      />

      {/* 8. AD PARTNER / MEDIA KIT MODAL */}
      <AdPartnerModal
        isOpen={advertiseModalOpen}
        onClose={() => setAdvertiseModalOpen(false)}
      />

      {/* 9. INSTANT SEARCH MODAL */}
      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectArticle={handleArticleClick}
        fallbackArticles={loadedArticles}
      />

      {/* 11. FOOTER */}
      <Footer
        onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)}
        onSelectCategory={handleSelectCategory}
      />

    </div>
  );
}

export default App;
