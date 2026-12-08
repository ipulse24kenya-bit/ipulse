import React, { useState } from 'react';
import { Clock, Bookmark, BookmarkCheck, Check, Copy, ThumbsUp, Type } from 'lucide-react';
import { Article } from '../types';
import { ModalShell } from './ModalShell';

interface ArticleReaderModalProps {
  article: Article | null;
  onClose: () => void;
  onSelectRelated: (article: Article) => void;
  /** Bookmark state for this article. */
  isSaved?: boolean;
  /** Save / unsave when signed in; prompts sign-in when signed out. */
  onToggleSave?: (article: Article) => void;
}

export const ArticleReaderModal: React.FC<ArticleReaderModalProps> = ({
  article,
  onClose,
  isSaved = false,
  onToggleSave,
}) => {
  const [fontSize, setFontSize] = useState<'normal' | 'large'>('normal');
  const [copied, setCopied] = useState(false);
  const [likes, setLikes] = useState(148);
  const [hasLiked, setHasLiked] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLike = () => {
    if (!hasLiked) {
      setLikes(likes + 1);
      setHasLiked(true);
    } else {
      setLikes(likes - 1);
      setHasLiked(false);
    }
  };

  const paragraphs = article
    ? article.content || [
        article.excerpt,
        "The ongoing development signals a major shift in policy alignment, with key industry stakeholders emphasizing rapid execution and public accountability across affected sectors.",
        "Economic observers note that while short-term adjustment pains may emerge, long-term indicators point toward greater regional trade integration and job creation.",
        "County representatives and civil society groups have welcomed the dialogue, urging continued transparency and public participation at every stage of rollout."
      ]
    : [];

  return (
    <ModalShell
      isOpen={Boolean(article)}
      onClose={onClose}
      label={article?.title ?? 'Article'}
      maxWidth="max-w-3xl"
      header={
        article && (
          <div className="flex items-center justify-between gap-2 py-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="bg-[#D90429] text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0">
                {article.category}
              </span>
              <span className="text-xs text-gray-400 hidden sm:inline">•</span>
              <span className="text-xs text-gray-500 font-medium truncate hidden sm:inline">{article.readTime || '3 min read'}</span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {onToggleSave && (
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
              )}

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
        )
      }
    >
      {article && (
        <div className="p-4 sm:p-8 space-y-6">
          {/* Headline */}
          <h1 className="font-serif font-black text-2xl sm:text-3xl lg:text-4xl text-gray-900 leading-tight">
            {article.title}
          </h1>

          {/* Byline & Sharing Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 border-y border-gray-100 text-xs text-gray-500">
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-900">By {article.author || 'iPulse24 Desk'}</span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-red-500" />
                {article.timeAgo}
              </span>
            </div>

            {/* Quick Share Buttons (Essential for mobile Instagram / WhatsApp traffic) */}
            <div className="flex items-center gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(article.title + ' - Read on iPulse24: ' + window.location.href)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 bg-[#25D366] text-white rounded-full font-bold text-[11px] flex items-center gap-1 hover:opacity-90"
              >
                <span>WhatsApp</span>
              </a>

              <button
                onClick={handleCopy}
                className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full font-semibold text-[11px] flex items-center gap-1 transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copied' : 'Share'}</span>
              </button>
            </div>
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
              <p key={i} className="text-gray-700 leading-relaxed">
                {p}
              </p>
            ))}
          </div>

          {/* Reader engagement reactions */}
          <div className="pt-6 border-t border-gray-100 flex flex-wrap gap-3 items-center justify-between">
            <button
              onClick={handleLike}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all ${
                hasLiked ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <ThumbsUp className={`w-4 h-4 ${hasLiked ? 'fill-current' : ''}`} />
              <span>{likes} Reactions</span>
            </button>

            <div className="text-xs text-gray-400">
              Published by iPulse24 Media Kenya • ipulse24.com
            </div>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
