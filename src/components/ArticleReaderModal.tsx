import React, { useEffect, useRef, useState } from 'react';
import { Clock, Bookmark, BookmarkCheck, ThumbsUp, Lightbulb, Flame, Type, ArrowLeft, SearchX } from 'lucide-react';
import { Article } from '../types';
import { fetchArticleReactions, toggleArticleReaction, type ReactionType } from '../lib/analytics';
import { ModalShell } from './ModalShell';
import { StoryShareBar } from './StoryShareBar';

export type ReaderStatus = 'closed' | 'loading' | 'ready' | 'not_found';

interface ArticleReaderModalProps {
  status: ReaderStatus;
  article: Article | null;
  onClose: () => void;
  onSelectRelated: (article: Article) => void;
  /** Related stories for the open article. */
  relatedArticles?: Article[];
  relatedLoading?: boolean;
  /** Bookmark state for this article. */
  isSaved?: boolean;
  /** Save / unsave when signed in; prompts sign-in when signed out. */
  onToggleSave?: (article: Article) => void;
}

const SaveButton: React.FC<{ article: Article; isSaved: boolean; onToggleSave: (a: Article) => void }> = ({
  article,
  isSaved,
  onToggleSave,
}) => (
  <button
    type="button"
    onClick={() => onToggleSave(article)}
    aria-pressed={isSaved}
    className={`min-h-[40px] px-3 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors ${
      isSaved ? 'bg-red-50 text-[#D90429] border border-red-200' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'
    }`}
  >
    {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
    <span>{isSaved ? 'Saved' : 'Save'}</span>
  </button>
);

/** Mid-article "Read Also" callout. */
const ReadAlsoCard: React.FC<{ article: Article; onSelect: (a: Article) => void }> = ({ article, onSelect }) => (
  <button
    type="button"
    onClick={() => onSelect(article)}
    className="w-full text-left flex items-center gap-3 sm:gap-4 p-3 rounded-xl border-l-4 border-[#D90429] bg-gray-50 hover:bg-gray-100 transition-colors"
  >
    <img
      src={article.imageUrl}
      alt=""
      loading="lazy"
      className="w-20 h-16 sm:w-28 sm:h-20 rounded-lg object-cover shrink-0 bg-gray-200"
    />
    <div className="min-w-0">
      <div className="text-[10px] font-black uppercase tracking-wider text-[#D90429] mb-1">Read Also</div>
      <div className="font-serif font-bold text-sm sm:text-base text-gray-900 leading-snug line-clamp-2">
        {article.title}
      </div>
    </div>
  </button>
);

const RelatedCard: React.FC<{ article: Article; onSelect: (a: Article) => void }> = ({ article, onSelect }) => (
  <button
    type="button"
    onClick={() => onSelect(article)}
    className="group text-left flex flex-col rounded-xl overflow-hidden border border-gray-100 bg-white hover:shadow-md transition-shadow"
  >
    <div className="aspect-[16/10] w-full bg-gray-100 overflow-hidden">
      <img
        src={article.imageUrl}
        alt=""
        loading="lazy"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
      />
    </div>
    <div className="p-3 flex flex-col gap-1.5 flex-1">
      <span className="self-start bg-[#D90429] text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
        {article.category}
      </span>
      <h4 className="font-serif font-bold text-sm text-gray-900 leading-snug line-clamp-3 group-hover:text-[#D90429]">
        {article.title}
      </h4>
      <span className="mt-auto text-[11px] text-gray-500 flex items-center gap-1">
        <Clock className="w-3 h-3" />
        {article.readTime || '3 min read'}
      </span>
    </div>
  </button>
);

export const ArticleReaderModal: React.FC<ArticleReaderModalProps> = ({
  status,
  article,
  onClose,
  onSelectRelated,
  relatedArticles = [],
  relatedLoading = false,
  isSaved = false,
  onToggleSave,
}) => {
  const [fontSize, setFontSize] = useState<'normal' | 'large'>('normal');
  const [reactionCounts, setReactionCounts] = useState<Record<ReactionType, number>>({
    like: 0,
    insightful: 0,
    important: 0,
  });
  const [myReactions, setMyReactions] = useState<Record<ReactionType, boolean>>({
    like: false,
    insightful: false,
    important: false,
  });
  const bodyRef = useRef<HTMLDivElement>(null);

  // New story (e.g. a related story was clicked): jump back to the top of the reader and load live reactions.
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [article?.id, status]);

  useEffect(() => {
    if (!article?.id || status !== 'ready') return;
    let cancelled = false;
    setReactionCounts({ like: 0, insightful: 0, important: 0 });
    setMyReactions({ like: false, insightful: false, important: false });
    fetchArticleReactions(article.id).then(({ counts, mine }) => {
      if (cancelled) return;
      setReactionCounts(counts);
      setMyReactions(mine);
    });
    return () => {
      cancelled = true;
    };
  }, [article?.id, status]);

  const handleReact = async (type: ReactionType) => {
    if (!article) return;
    const wasActive = myReactions[type];
    setMyReactions((prev) => ({ ...prev, [type]: !wasActive }));
    setReactionCounts((prev) => ({
      ...prev,
      [type]: Math.max(0, prev[type] + (wasActive ? -1 : 1)),
    }));
    await toggleArticleReaction(article.id, type, wasActive);
  };

  const isOpen = status !== 'closed';
  const showArticle = status === 'ready' && article;

  const paragraphs = article
    ? article.content || [
        article.excerpt,
        "The ongoing development signals a major shift in policy alignment, with key industry stakeholders emphasizing rapid execution and public accountability across affected sectors.",
        "Economic observers note that while short-term adjustment pains may emerge, long-term indicators point toward greater regional trade integration and job creation.",
        "County representatives and civil society groups have welcomed the dialogue, urging continued transparency and public participation at every stage of rollout."
      ]
    : [];

  // "Read Also" after the 2nd paragraph (only when there is text after it); the bottom grid shows the rest.
  const readAlso = paragraphs.length >= 3 ? relatedArticles[0] : undefined;
  const bottomRelated = readAlso ? relatedArticles.slice(1) : relatedArticles;
  const relatedHeading = 'Related Stories';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      label={showArticle ? article.title : status === 'not_found' ? 'Story not found' : 'Loading story'}
      maxWidth="max-w-3xl"
      bodyRef={bodyRef}
      header={
        showArticle ? (
          <div className="flex items-center justify-between gap-2 py-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="bg-[#D90429] text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0">
                {article.category}
              </span>
              <span className="text-xs text-gray-400 hidden sm:inline">•</span>
              <span className="text-xs text-gray-500 font-medium truncate hidden sm:inline">{article.readTime || '3 min read'}</span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {onToggleSave && <SaveButton article={article} isSaved={isSaved} onToggleSave={onToggleSave} />}

              {/* Font size toggle */}
              <button
                type="button"
                onClick={() => setFontSize(fontSize === 'normal' ? 'large' : 'normal')}
                className="min-h-[40px] px-2 rounded-lg text-gray-600 hover:bg-gray-100 text-xs font-bold flex items-center gap-1"
                title="Toggle Font Size"
              >
                <Type className="w-4 h-4" />
                <span>{fontSize === 'normal' ? 'A+' : 'A-'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="py-3 text-xs font-bold uppercase tracking-wider text-gray-400">iPulse24</div>
        )
      }
    >
      {status === 'loading' && (
        <div className="p-4 sm:p-8 space-y-5 animate-pulse" aria-busy="true">
          <div className="h-8 bg-gray-200 rounded w-11/12" />
          <div className="h-8 bg-gray-200 rounded w-2/3" />
          <div className="h-4 bg-gray-100 rounded w-1/3" />
          <div className="aspect-[16/10] w-full rounded-xl bg-gray-100" />
          <div className="space-y-3">
            <div className="h-4 bg-gray-100 rounded" />
            <div className="h-4 bg-gray-100 rounded" />
            <div className="h-4 bg-gray-100 rounded w-5/6" />
          </div>
        </div>
      )}

      {status === 'not_found' && (
        <div className="p-8 sm:p-12 flex flex-col items-center text-center gap-4">
          <div className="w-14 h-14 rounded-full bg-red-50 flex items-center justify-center">
            <SearchX className="w-7 h-7 text-[#D90429]" />
          </div>
          <h1 className="font-serif font-black text-2xl sm:text-3xl text-gray-900">Story not found</h1>
          <p className="text-sm sm:text-base text-gray-600 max-w-md">
            This story may have been moved, unpublished, or the link is incorrect.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 rounded-full bg-[#D90429] hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to iPulse24
          </button>
        </div>
      )}

      {showArticle && (
        <div className="p-4 sm:p-8 space-y-6">
          {/* Headline */}
          <h1 className="font-serif font-black text-2xl sm:text-3xl lg:text-4xl text-gray-900 leading-tight">
            {article.title}
          </h1>

          {/* Byline & Sharing Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-gray-100 text-xs text-gray-500">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold text-gray-900">By {article.author || 'iPulse24 Desk'}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-red-500" />
                <span>{article.publishedLabel || article.timeAgo}</span>
              </span>
              {article.updatedLabel && (
                <>
                  <span>•</span>
                  <span className="font-semibold text-gray-700">
                    Updated: {article.updatedLabel}
                  </span>
                </>
              )}
            </div>

            <StoryShareBar article={article} />
          </div>

          {/* Featured Image */}
          <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-gray-100">
            <img
              src={article.imageUrl}
              alt={article.title}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Article Text Content */}
          <div className={`space-y-4 text-gray-800 leading-relaxed font-sans ${
            fontSize === 'large' ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
          }`}>
            <p className="font-serif text-lg sm:text-xl text-gray-900 font-semibold leading-snug">
              {article.excerpt}
            </p>

            {paragraphs.map((p, i) => (
              <React.Fragment key={i}>
                <p className="text-gray-700 leading-relaxed">{p}</p>
                {i === 1 && readAlso && <ReadAlsoCard article={readAlso} onSelect={onSelectRelated} />}
              </React.Fragment>
            ))}
          </div>

          {/* Share again after reading, alongside Save */}
          <div className="pt-5 border-t border-gray-100 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-400">Share this story</div>
            <StoryShareBar
              article={article}
              trailing={onToggleSave && <SaveButton article={article} isSaved={isSaved} onToggleSave={onToggleSave} />}
            />
          </div>

          {/* Related stories */}
          {(relatedLoading || bottomRelated.length > 0) && (
            <section className="pt-5 border-t border-gray-100" aria-label={relatedHeading}>
              <h3 className="font-serif font-black text-lg sm:text-xl text-gray-900 mb-3 flex items-center gap-2">
                <span className="w-1 h-5 bg-[#D90429] rounded-full" />
                {relatedLoading ? 'Related Stories' : relatedHeading}
              </h3>
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {relatedLoading
                  ? Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="rounded-xl border border-gray-100 overflow-hidden animate-pulse">
                        <div className="aspect-[16/10] bg-gray-100" />
                        <div className="p-3 space-y-2">
                          <div className="h-3 bg-gray-100 rounded w-1/3" />
                          <div className="h-4 bg-gray-100 rounded" />
                        </div>
                      </div>
                    ))
                  : bottomRelated.map((a) => <RelatedCard key={a.id} article={a} onSelect={onSelectRelated} />)}
              </div>
            </section>
          )}

          {/* Reader engagement reactions */}
          <div className="pt-6 border-t border-gray-100 flex flex-wrap gap-3 items-center justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { type: 'like', label: 'Like', Icon: ThumbsUp },
                  { type: 'insightful', label: 'Insightful', Icon: Lightbulb },
                  { type: 'important', label: 'Important', Icon: Flame },
                ] as const
              ).map(({ type, label, Icon }) => {
                const active = myReactions[type];
                const count = reactionCounts[type];
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleReact(type)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-all ${
                      active
                        ? 'bg-red-50 text-[#D90429] border border-red-200'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'fill-current' : ''}`} />
                    <span>{label}</span>
                    {count > 0 && <span className="font-mono text-[11px] opacity-80">({count})</span>}
                  </button>
                );
              })}
            </div>

            <div className="text-xs text-gray-400">
              Published by iPulse24 • ipulse24.com
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
