import React, { useEffect, useState } from 'react';
import { Clock, ArrowLeft } from 'lucide-react';
import { Article, Category } from '../types';
import { fetchCategoryArticles } from '../lib/supabase/queries';

interface CategoryFeedProps {
  category: Exclude<Category, 'All'>;
  onArticleClick: (article: Article) => void;
  onBackToFrontPage: () => void;
}

/**
 * Category tab view: every published story in the selected category.
 * Reuses the existing lead-card / sub-card styles from the front page.
 */
export const CategoryFeed: React.FC<CategoryFeedProps> = ({ category, onArticleClick, onBackToFrontPage }) => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    fetchCategoryArticles(category)
      .then((rows) => {
        if (cancelled) return;
        setArticles(rows);
        setStatus('ready');
      })
      .catch((err) => {
        console.error(`[iPulse24] Failed to load ${category} stories`, err);
        if (!cancelled) {
          setArticles([]);
          setStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [category]);

  const [lead, ...rest] = articles;

  return (
    <section className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 pt-3 pb-8">
      {/* Section Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-gray-200 mb-6 gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D90429]"></span>
            <span className="text-xs font-bold text-[#D90429] uppercase tracking-widest">Section</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
            {category}
          </h2>
        </div>
        <button
          onClick={onBackToFrontPage}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-gray-800 bg-gray-100 hover:bg-gray-200 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Front Page</span>
        </button>
      </div>

      {status === 'loading' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="space-y-2 animate-pulse">
              <div className="aspect-[16/10] w-full rounded-lg bg-gray-200" />
              <div className="h-3 bg-gray-200 rounded w-full" />
              <div className="h-3 bg-gray-200 rounded w-2/3" />
            </div>
          ))}
        </div>
      )}

      {status !== 'loading' && articles.length === 0 && (
        <div className="py-16 text-center">
          <p className="text-sm text-gray-500">
            {status === 'error'
              ? `We couldn't load ${category} stories right now. Please try again shortly.`
              : `No ${category} stories published yet.`}
          </p>
        </div>
      )}

      {status === 'ready' && lead && (
        <div className="space-y-6">
          {/* Lead story (same style as the Kenya Pulse lead card) */}
          <article
            onClick={() => onArticleClick(lead)}
            className="group cursor-pointer bg-white rounded-xl overflow-hidden border border-gray-200 hover:shadow-lg transition-all lg:grid lg:grid-cols-2"
          >
            <div className="relative aspect-[16/9] lg:aspect-auto lg:min-h-[300px] overflow-hidden bg-gray-100">
              <img
                src={lead.imageUrl}
                alt={lead.title}
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                loading="eager"
              />
              <span className="absolute top-2 left-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                {lead.category}
              </span>
            </div>
            <div className="p-4 sm:p-6 flex flex-col justify-center">
              <h3 className="font-serif font-black text-xl sm:text-2xl text-gray-900 leading-snug group-hover:text-red-600 transition-colors">
                {lead.title}
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 mt-2 line-clamp-3 leading-relaxed">
                {lead.excerpt}
              </p>
              <div className="mt-4 flex items-center justify-between text-xs text-gray-500 pt-2 border-t border-gray-100">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3 text-red-500" />
                  {lead.timeAgo}
                </span>
                <span className="font-medium text-gray-700">By {lead.author || 'iPulse24 Desk'}</span>
              </div>
            </div>
          </article>

          {/* Remaining stories (same style as the hero sub-cards) */}
          {rest.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 divide-y divide-gray-100 sm:divide-y-0">
              {rest.map((story) => (
                <article
                  key={story.id}
                  onClick={() => onArticleClick(story)}
                  className="group cursor-pointer pt-3 sm:pt-0 flex sm:flex-col gap-3 sm:gap-2 transition-all"
                >
                  <div className="w-24 h-20 sm:w-full sm:h-auto sm:aspect-[16/10] flex-shrink-0 overflow-hidden rounded-lg bg-gray-100">
                    <img
                      src={story.imageUrl}
                      alt={story.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="lazy"
                    />
                  </div>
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
          )}
        </div>
      )}
    </section>
  );
};
