import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header } from './components/Header';
import { HeroEditorialGrid } from './components/HeroEditorialGrid';
import { MultimediaHub } from './components/MultimediaHub';
import { LocalVsGlobalSection } from './components/LocalVsGlobalSection';
import { BottomAudioPlayer } from './components/BottomAudioPlayer';
import { ArticleReaderModal, type ReaderStatus } from './components/ArticleReaderModal';
import { AdPartnerModal } from './components/AdPartnerModal';
import { SearchModal } from './components/SearchModal';
import { AdSlot } from './components/AdSlot';
import { PromoPopupAd } from './components/PromoPopupAd';
import { TrendingNowSection } from './components/TrendingNowSection';
import { HomepageWidgets } from './components/HomepageWidgets';
import { hasLiveCreative } from './lib/adsense';
import { trackPageView, recordPageDuration } from './lib/analytics';
import { Footer } from './components/Footer';
import { CategoryFeed } from './components/CategoryFeed';
import { SignInModal } from './components/SignInModal';
import { SavedStoriesModal } from './components/SavedStoriesModal';
import { TrustPage } from './components/TrustPages';
import { PAGE_META } from './lib/trustPages';

import { Edition, Category, Article, AudioItem } from './types';
import { useHomeData } from './hooks/useHomeData';
import { useAccount } from './hooks/useAccount';
import { useSavedArticles } from './hooks/useSavedArticles';
import { CATEGORY_ALIASES } from './lib/categories';
import { getStoryDepth, matchStaticPage, matchStoryPath, navigate, storyPath, usePathname } from './lib/router';
import { fetchArticleBySlug } from './lib/supabase/queries';
import { useRelatedArticles } from './hooks/useRelatedArticles';
// Styled placeholder copy for ad positions awaiting AdSense approval / a direct booking.
import { SAMPLE_ADS } from './data/newsData';

export function App() {
  const pathname = usePathname();
  // '/about', '/contact', '/privacy-policy' render inside the normal header/footer shell.
  const staticPage = matchStaticPage(pathname);
  const leaveStaticPage = () => {
    if (matchStaticPage(window.location.pathname)) navigate('/', { scroll: false });
  };

  // Navigation & Edition state
  const [currentEdition, setCurrentEdition] = useState<Edition>('kenya');
  // 'All' = full front page; any other value shows that category's live feed.
  const [selectedCategory, setSelectedCategory] = useState<Category>('All');
  const account = useAccount();
  const saved = useSavedArticles(account.user?.id ?? null);

  const handleSelectCategory = (cat: Category | string) => {
    const resolved = (CATEGORY_ALIASES[cat] ?? cat) as Category;
    leaveStaticPage();
    setSelectedCategory(resolved);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const showFrontPage = () => handleSelectCategory('All');

  // Edition switch (header pill or drawer): leave any category tab and return to the top of the front page.
  const handleSelectEdition = (edition: Edition) => {
    setCurrentEdition(edition);
    leaveStaticPage();
    setSelectedCategory('All');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Live Supabase data (falls back to bundled content only on query errors)
  const {
    heroArticles,
    feedArticles,
    trendingArticles,
    breakingArticles,
    tickerHeadlines,
    siteSettings,
    videos,
    briefings,
    getAdSlot,
    isHeroLoading,
    isFeedLoading,
    isMediaLoading,
  } = useHomeData(currentEdition);

  // Active breaking story overrides Hero Main — exclude it from the Kenya/World grids so it never duplicates.
  const activeBreakingHeroId = useMemo(
    () => heroArticles.find((a) => a.isBreaking)?.id ?? null,
    [heroArticles]
  );

  // Kenya track: kenya + both editions; International track: international only (avoids duplicates side by side).
  const kenyaFeed = useMemo(
    () => feedArticles.filter((a) => a.edition !== 'international' && a.id !== activeBreakingHeroId),
    [feedArticles, activeBreakingHeroId]
  );
  const globalFeed = useMemo(
    () => feedArticles.filter((a) => a.edition === 'international' && a.id !== activeBreakingHeroId),
    [feedArticles, activeBreakingHeroId]
  );

  // Every story currently loaded (deduped) — used for ticker lookups and offline search fallback.
  const loadedArticles = useMemo(() => {
    const byId = new Map<string, Article>();
    for (const a of [...heroArticles, ...feedArticles, ...trendingArticles, ...breakingArticles]) byId.set(a.id, a);
    return [...byId.values()];
  }, [heroArticles, feedArticles, trendingArticles, breakingArticles]);

  // TRENDING ticker: live trending + published stories (current edition prioritized), no stale hardcoded copy when live data exists.
  const editionTicker = useMemo(() => {
    const matches = (a: Article) => a.edition === currentEdition || a.edition === 'both';
    const seenIds = new Set<string>();
    const seenTitles = new Set<string>();
    const titles: string[] = [];
    const addList = (list: Article[]) => {
      const ordered = [...list.filter(matches), ...list.filter((a) => !matches(a))];
      for (const a of ordered) {
        if (seenIds.has(a.id) || seenTitles.has(a.title)) continue;
        seenIds.add(a.id);
        seenTitles.add(a.title);
        titles.push(a.title);
        if (titles.length >= 10) return;
      }
    };
    addList(trendingArticles);
    if (titles.length < 10) addList(breakingArticles);
    if (titles.length < 10) addList(heroArticles);
    if (titles.length < 10) addList(feedArticles);
    if (titles.length > 0) return titles;
    return tickerHeadlines;
  }, [trendingArticles, breakingArticles, heroArticles, feedArticles, tickerHeadlines, currentEdition]);

  // Monetization Presentation Mode
  const [isMonetizationMode, setIsMonetizationMode] = useState<boolean>(false);

  // Multimedia state
  const [activeAudioTrack, setActiveAudioTrack] = useState<AudioItem | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState<boolean>(false);
  const [showAudioPlayer, setShowAudioPlayer] = useState<boolean>(false);

  // Article reader — driven by the URL ('/story/:slug'); slugless offline stories open without a URL.
  const storySlug = matchStoryPath(pathname);
  const [reader, setReader] = useState<{ status: ReaderStatus; article: Article | null }>({
    status: 'closed',
    article: null,
  });
  const activeArticle = reader.status === 'ready' ? reader.article : null;

  // Modals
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
  /** Every way of opening a story (cards, search, saved, ticker, related) goes through here. */
  const handleArticleClick = useCallback((article: Article) => {
    setReader({ status: 'ready', article });
    if (article.slug) {
      navigate(storyPath(article.slug), { scroll: false, state: { storyDepth: getStoryDepth() + 1 } });
    }
  }, []);

  const closeReader = () => {
    if (!storySlug) {
      setReader({ status: 'closed', article: null }); // slugless offline story
      return;
    }
    const depth = getStoryDepth();
    if (depth > 0) {
      // Pop every story opened this session, back to the page the reader was opened from.
      window.history.go(-depth);
    } else {
      // Landed directly on a shared link: there is no in-app page behind it.
      setReader({ status: 'closed', article: null });
      navigate('/', { replace: true, scroll: false });
    }
  };

  // Keep the reader in sync with the URL (direct links, Back / Forward).
  const lookupRef = useRef<Article[]>([]);
  const readerRef = useRef(reader);
  // Latest values for the slug effect below (declared first, so it runs first).
  useEffect(() => {
    lookupRef.current = [...loadedArticles, ...saved.items.map((s) => s.article)];
    readerRef.current = reader;
  });
  useEffect(() => {
    const current = readerRef.current;
    if (!storySlug) {
      // Back to a non-story URL: close, unless a slugless offline story is open (it never had a URL).
      const isSluglessOpen = current.status === 'ready' && !current.article?.slug;
      if (current.status !== 'closed' && !isSluglessOpen) setReader({ status: 'closed', article: null });
      return;
    }
    if (current.status === 'ready' && current.article?.slug === storySlug) return;

    const known = lookupRef.current.find((a) => a.slug === storySlug);
    if (known) {
      setReader({ status: 'ready', article: known });
      return;
    }

    let cancelled = false;
    setReader({ status: 'loading', article: null });
    fetchArticleBySlug(storySlug)
      .then((found) => {
        if (!cancelled) setReader(found ? { status: 'ready', article: found } : { status: 'not_found', article: null });
      })
      .catch((err) => {
        console.error('[iPulse24] Could not load story', err);
        if (!cancelled) setReader({ status: 'not_found', article: null });
      });
    return () => {
      cancelled = true;
    };
  }, [storySlug]);

  // Tab title (and description) follow the open story or trust page.
  const baseTitle = useRef(document.title);
  const baseDescription = useRef(document.querySelector('meta[name="description"]')?.getAttribute('content') ?? '');
  useEffect(() => {
    const page = staticPage ? PAGE_META[staticPage] : null;
    document.title = activeArticle
      ? `${activeArticle.title} | iPulse24`
      : page
        ? `${page.title} | iPulse24`
        : baseTitle.current;
    document.querySelector('meta[name="description"]')?.setAttribute('content', page?.description ?? baseDescription.current);
  }, [activeArticle, staticPage]);

  const related = useRelatedArticles(activeArticle, currentEdition);

  // Non-blocking first-party analytics + time-on-story tracking (skips /admin).
  const lastTrackedPathRef = useRef<string>('');
  const activeStoryViewRef = useRef<{ articleId: string; viewId: string | null; openedAt: number } | null>(null);

  useEffect(() => {
    if (pathname.startsWith('/admin') || storySlug) return;
    const viewPath =
      selectedCategory !== 'All' && !staticPage
        ? `/?category=${encodeURIComponent(selectedCategory)}`
        : pathname || '/';
    if (lastTrackedPathRef.current === viewPath) return;
    lastTrackedPathRef.current = viewPath;
    trackPageView({ path: viewPath });
  }, [pathname, selectedCategory, staticPage, storySlug]);

  useEffect(() => {
    const prev = activeStoryViewRef.current;
    if (prev && prev.articleId !== (activeArticle?.id ?? null)) {
      const elapsed = Math.round((Date.now() - prev.openedAt) / 1000);
      recordPageDuration(prev.viewId, elapsed);
      activeStoryViewRef.current = null;
    }

    if (!activeArticle) return;

    if (activeStoryViewRef.current?.articleId !== activeArticle.id) {
      lastTrackedPathRef.current = '';
      const viewId = trackPageView({
        path: activeArticle.slug ? storyPath(activeArticle.slug) : pathname || '/',
        articleId: activeArticle.id,
        articleTitle: activeArticle.title,
      });
      activeStoryViewRef.current = {
        articleId: activeArticle.id,
        viewId,
        openedAt: Date.now(),
      };
    }

    const flush = (keepalive: boolean) => {
      const cur = activeStoryViewRef.current;
      if (!cur || !cur.viewId) return;
      const elapsed = Math.round((Date.now() - cur.openedAt) / 1000);
      if (elapsed > 0) recordPageDuration(cur.viewId, elapsed, keepalive);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };
    const onPageHide = () => flush(true);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [activeArticle, pathname]);

  const handleHeadlineSearch = (headline: string) => {
    const found =
      loadedArticles.find(a => a.title === headline) ??
      loadedArticles.find(a => a.title.toLowerCase().includes(headline.toLowerCase().slice(0, 15)));
    if (found) {
      handleArticleClick(found);
    } else {
      setSearchOpen(true);
    }
  };

  const handleScrollToWatch = () => {
    const scroll = () => document.getElementById('watch-listen-hub')?.scrollIntoView({ behavior: 'smooth' });
    if (staticPage || selectedCategory !== 'All') {
      // The hub lives on the front page: go there first, then scroll once it has rendered.
      leaveStaticPage();
      setSelectedCategory('All');
      window.setTimeout(scroll, 80);
      return;
    }
    scroll();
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
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[#F8FAFC] text-gray-900 font-sans pb-16 selection:bg-red-500 selection:text-white">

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
      {!staticPage && getAdSlot('top_banner') !== null && (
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
        {staticPage ? (
          <TrustPage page={staticPage} onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)} />
        ) : selectedCategory !== 'All' ? (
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

        {/* MID-PAGE IN-FEED BANNER (below Hero, before Watch & Listen) */}
        {(isMonetizationMode || hasLiveCreative(getAdSlot('in_feed_3'))) && (
          <div className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pb-2 w-full">
            <AdSlot
              ad={SAMPLE_ADS.inFeedBanner}
              slot={getAdSlot('in_feed_3')}
              isMonetizationMode={isMonetizationMode}
              onOpenAdvertiseModal={() => setAdvertiseModalOpen(true)}
            />
          </div>
        )}

        {/* TOGGLEABLE HOMEPAGE WIDGETS (Kenya Weather + 2027 Elections Countdown) */}
        <HomepageWidgets settings={siteSettings} />

        {/* AUTOGENERATED TRENDING NOW SECTION */}
        <TrendingNowSection articles={trendingArticles} onArticleClick={handleArticleClick} />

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

        {/* 5. LOCAL VS INTERNATIONAL DUAL-TRACK SECTION (+ SIDEBAR RAIL & BOTTOM BANNER) */}
        <LocalVsGlobalSection
          kenyaStories={kenyaFeed}
          globalStories={globalFeed}
          isLoading={isFeedLoading}
          inFeedAd={SAMPLE_ADS.inFeedNative}
          inFeedAdSlot={getAdSlot('in_feed_1')}
          sidebarAd1={SAMPLE_ADS.sidebarRail1}
          sidebarAdSlot1={getAdSlot('sidebar_rail_1')}
          sidebarAd2={SAMPLE_ADS.sidebarRail2}
          sidebarAdSlot2={getAdSlot('sidebar_rail_2')}
          bottomBannerAd={SAMPLE_ADS.inFeedBanner}
          bottomBannerSlot={getAdSlot('in_feed_4')}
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
        status={reader.status}
        article={reader.article}
        onClose={closeReader}
        onSelectRelated={handleArticleClick}
        relatedArticles={related.items}
        relatedLoading={related.isLoading}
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
          handleArticleClick(art);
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

      {/* 12. SESSION-DISMISSIBLE FLOATING PROMO POP-UP */}
      {!staticPage && (
        <PromoPopupAd
          slot={getAdSlot('promo_popup')}
          offsetForAudioPlayer={showAudioPlayer && Boolean(activeAudioTrack)}
        />
      )}

    </div>
  );
}

export default App;
