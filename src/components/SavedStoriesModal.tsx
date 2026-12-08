import React from 'react';
import { Bookmark, Trash2 } from 'lucide-react';
import { ModalShell } from './ModalShell';
import type { Article } from '../types';
import type { SavedArticles } from '../hooks/useSavedArticles';

interface SavedStoriesModalProps {
  isOpen: boolean;
  onClose: () => void;
  saved: SavedArticles;
  onOpenArticle: (article: Article) => void;
}

const formatSaved = (iso: string) =>
  new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });

export const SavedStoriesModal: React.FC<SavedStoriesModalProps> = ({ isOpen, onClose, saved, onOpenArticle }) => (
  <ModalShell
    isOpen={isOpen}
    onClose={onClose}
    label="Saved stories"
    maxWidth="max-w-xl"
    header={
      <h2 className="flex items-center gap-2 font-serif text-lg font-black text-gray-900">
        <Bookmark className="w-5 h-5 text-[#D90429]" />
        Saved Stories
        <span className="text-xs font-sans font-bold text-gray-500">({saved.count})</span>
      </h2>
    }
  >
    {saved.isLoading && saved.items.length === 0 ? (
      <p className="p-8 text-center text-sm text-gray-400">Loading your saved stories…</p>
    ) : saved.items.length === 0 ? (
      <div className="p-8 text-center space-y-2">
        <Bookmark className="w-10 h-10 text-gray-300 mx-auto" />
        <p className="font-bold text-gray-900">No saved stories yet</p>
        <p className="text-sm text-gray-500">Tap <span className="font-semibold">Save</span> on any story to read it later.</p>
      </div>
    ) : (
      <ul className="divide-y divide-gray-100">
        {saved.items.map(({ article, savedAt }) => (
          <li key={article.id} className="flex items-center gap-3 px-4 sm:px-6 py-3">
            <button
              type="button"
              onClick={() => onOpenArticle(article)}
              className="flex-1 min-w-0 flex items-center gap-3 text-left group"
            >
              <img
                src={article.imageUrl}
                alt=""
                className="w-16 h-12 sm:w-20 sm:h-14 rounded-lg object-cover bg-gray-100 shrink-0"
                loading="lazy"
              />
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#D90429]">{article.category}</span>
                <span className="block font-serif font-bold text-sm sm:text-base text-gray-900 leading-snug line-clamp-2 group-hover:text-[#D90429]">
                  {article.title}
                </span>
                <span className="block text-[11px] text-gray-400 mt-0.5">Saved {formatSaved(savedAt)}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => saved.remove(article.id)}
              aria-label={`Remove “${article.title}” from saved stories`}
              className="shrink-0 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </li>
        ))}
      </ul>
    )}
    {saved.error && <p className="px-6 pb-4 text-xs text-red-600">{saved.error}</p>}
  </ModalShell>
);
