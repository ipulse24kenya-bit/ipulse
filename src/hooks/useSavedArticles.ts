import { useCallback, useEffect, useState } from 'react';
import { getSupabase } from '../lib/supabase/client';
import { mapArticle } from '../lib/supabase/mappers';
import type { Article } from '../types';

export interface SavedStory {
  article: Article;
  savedAt: string;
}

export interface SavedArticles {
  items: SavedStory[];
  count: number;
  isLoading: boolean;
  error: string;
  isSaved: (articleId: string) => boolean;
  /** Saves or un-saves (optimistic). */
  toggle: (article: Article) => Promise<void>;
  remove: (articleId: string) => Promise<void>;
  reload: () => Promise<void>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in user's saved stories (RLS limits rows to auth.uid()). */
export function useSavedArticles(userId: string | null): SavedArticles {
  const [items, setItems] = useState<SavedStory[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!userId) {
      setItems([]);
      return;
    }
    setIsLoading(true);
    const { data, error: err } = await getSupabase()
      .from('saved_articles')
      .select('created_at, articles(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    setIsLoading(false);
    if (err) {
      console.error('[iPulse24] Could not load saved stories', err);
      setError('Could not load your saved stories.');
      return;
    }
    setError('');
    setItems(
      data
        // Articles that were unpublished since saving come back null under RLS.
        .filter((row) => row.articles)
        .map((row) => ({ article: mapArticle(row.articles!), savedAt: row.created_at }))
    );
  }, [userId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const isSaved = (articleId: string) => items.some((s) => s.article.id === articleId);

  const remove = async (articleId: string) => {
    if (!userId) return;
    const before = items;
    setItems((xs) => xs.filter((s) => s.article.id !== articleId));
    const { error: err } = await getSupabase()
      .from('saved_articles')
      .delete()
      .eq('user_id', userId)
      .eq('article_id', articleId);
    if (err) {
      console.error('[iPulse24] Could not remove saved story', err);
      setItems(before);
    }
  };

  const toggle = async (article: Article) => {
    if (!userId) return;
    if (isSaved(article.id)) return remove(article.id);
    // Bundled offline fallback stories have non-UUID ids and can't be bookmarked.
    if (!UUID_RE.test(article.id)) {
      setError('This story can’t be saved right now.');
      return;
    }
    const before = items;
    setItems((xs) => [{ article, savedAt: new Date().toISOString() }, ...xs]);
    const { error: err } = await getSupabase()
      .from('saved_articles')
      .insert({ user_id: userId, article_id: article.id });
    if (err && err.code !== '23505') {
      console.error('[iPulse24] Could not save story', err);
      setItems(before);
    }
  };

  return { items, count: items.length, isLoading, error, isSaved, toggle, remove, reload };
}
