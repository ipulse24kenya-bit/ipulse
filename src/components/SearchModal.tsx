import React, { useEffect, useState } from 'react';
import { Search, X, Clock, ArrowRight, Tag } from 'lucide-react';
import { Article } from '../types';
import { searchArticles } from '../lib/supabase/queries';
import { ModalShell } from './ModalShell';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectArticle: (article: Article) => void;
  /** Already-loaded articles, searched locally only if the live search request fails. */
  fallbackArticles: Article[];
}

const localSearch = (articles: Article[], q: string) => {
  const needle = q.toLowerCase();
  return articles.filter(a =>
    a.title.toLowerCase().includes(needle) ||
    a.category.toLowerCase().includes(needle) ||
    a.excerpt.toLowerCase().includes(needle)
  );
};

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectArticle,
  fallbackArticles
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Article[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Debounced live search against Supabase (ilike on title / excerpt / category).
  useEffect(() => {
    const q = query.trim();
    if (!isOpen || q === '') {
      setResults([]);
      setIsSearching(false);
      return;
    }
    let cancelled = false;
    setIsSearching(true);
    const timer = window.setTimeout(() => {
      searchArticles(q)
        .then((rows) => {
          if (!cancelled) setResults(rows);
        })
        .catch((err) => {
          console.error('[iPulse24] Live search failed; searching loaded stories instead.', err);
          if (!cancelled) setResults(localSearch(fallbackArticles, q));
        })
        .finally(() => {
          if (!cancelled) setIsSearching(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, isOpen, fallbackArticles]);

  if (!isOpen) return null;

  const quickTags = ['Kenya', 'Infrastructure', 'Harambee Stars', 'Technology', 'Floods', 'Business'];

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      label="Search stories"
      maxWidth="max-w-2xl"
      align="top"
      header={
        /* Search Input Bar */
        <div className="py-2 sm:py-3 flex items-center gap-3">
          <Search className="w-5 h-5 text-gray-400 flex-shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stories, counties, politics, tech..."
            autoFocus
            aria-label="Search stories"
            className="w-full min-w-0 text-base sm:text-lg font-medium text-gray-900 placeholder:text-gray-400 focus:outline-none bg-transparent"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="p-2 text-gray-400 hover:text-gray-600 rounded-full shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      }
    >

        {/* Quick Tag Pills */}
        <div className="px-5 py-3 bg-gray-50 border-b border-gray-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
          <span className="text-gray-400 font-bold uppercase text-[10px] flex items-center gap-1 mr-1">
            <Tag className="w-3 h-3" /> Trending:
          </span>
          {quickTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setQuery(tag)}
              className="px-2.5 py-1 bg-white hover:bg-red-50 hover:text-red-600 border border-gray-200 rounded-full text-gray-700 font-medium whitespace-nowrap transition-colors"
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Search Results List */}
        <div className="p-4 divide-y divide-gray-100">
          {query.trim() !== '' && !isSearching && results.length === 0 && (
            <div className="py-8 text-center text-sm text-gray-500">
              No stories found for "<strong className="text-gray-800">{query}</strong>". Try searching for "Kenya", "Business" or "Tech".
            </div>
          )}

          {results.map((article) => (
            <div
              key={article.id}
              onClick={() => {
                onSelectArticle(article);
                onClose();
              }}
              className="py-3 px-2 rounded-xl hover:bg-gray-50 cursor-pointer flex gap-3 items-center group transition-colors"
            >
              <div className="w-16 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-gray-100">
                <img
                  src={article.imageUrl}
                  alt={article.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 text-[10px] text-gray-400 mb-0.5">
                  <span className="font-bold text-red-600 uppercase">{article.category}</span>
                  <span>•</span>
                  <span>{article.timeAgo}</span>
                </div>
                <h4 className="font-serif font-bold text-sm text-gray-900 leading-snug group-hover:text-red-600 transition-colors line-clamp-1">
                  {article.title}
                </h4>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-red-600 group-hover:translate-x-1 transition-all" />
            </div>
          ))}

          {query.trim() === '' && (
            <div className="py-6 text-center text-xs text-gray-400">
              Type keywords to search across 1,000+ local and global dispatches.
            </div>
          )}
        </div>
    </ModalShell>
  );
};
