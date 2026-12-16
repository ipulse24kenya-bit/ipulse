import React from 'react';
import { Flame, Clock } from 'lucide-react';
import type { Article } from '../types';

interface TrendingNowSectionProps {
  articles: Article[];
  onArticleClick: (article: Article) => void;
}

export const TrendingNowSection: React.FC<TrendingNowSectionProps> = ({ articles, onArticleClick }) => {
  if (articles.length === 0) return null;

  return (
    <section className="max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 py-6">
      <div className="flex items-center justify-between pb-3 border-b border-gray-200 mb-5">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-red-50 text-[#D90429] flex items-center justify-center">
            <Flame className="w-4 h-4 fill-current" />
          </span>
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-black text-gray-900 leading-tight">
              Trending Now
            </h2>
            <p className="text-[11px] sm:text-xs text-gray-500">
              Most-read stories across iPulse24
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {articles.map((story, idx) => (
          <article
            key={story.id}
            onClick={() => onArticleClick(story)}
            className="group cursor-pointer bg-white rounded-xl border border-gray-200 hover:border-gray-300 hover:shadow-md transition-all p-3 flex gap-3.5 items-center"
          >
            <div className="relative w-24 h-16 sm:w-28 sm:h-20 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
              <img
                src={story.imageUrl}
                alt={story.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                loading="lazy"
              />
              <span className="absolute top-1 left-1 bg-gray-950/85 text-white text-[10px] font-black px-1.5 py-0.5 rounded">
                {String(idx + 1).padStart(2, '0')}
              </span>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#D90429]">
                <span>{story.category}</span>
              </div>
              <h3 className="font-serif font-bold text-xs sm:text-sm text-gray-900 leading-snug line-clamp-2 group-hover:text-[#D90429] transition-colors">
                {story.title}
              </h3>
              <p className="text-[11px] text-gray-500 flex items-center gap-1">
                <Clock className="w-3 h-3 text-gray-400" />
                <span>{story.publishedLabel || story.timeAgo}</span>
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
