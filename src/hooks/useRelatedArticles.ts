import { useEffect, useState } from 'react';
import { fetchRelatedArticles } from '../lib/supabase/queries';
import type { Article, Edition } from '../types';

const cache = new Map<string, Article[]>();

/** Related stories for the open article (cached per article id; errors yield an empty list). */
export function useRelatedArticles(article: Article | null, fallbackEdition: Edition) {
  const id = article?.id ?? null;
  const [state, setState] = useState<{ id: string | null; items: Article[]; isLoading: boolean }>({
    id: null,
    items: [],
    isLoading: false,
  });

  useEffect(() => {
    if (!article || !id) return;
    const cached = cache.get(id);
    if (cached) {
      setState({ id, items: cached, isLoading: false });
      return;
    }
    let cancelled = false;
    setState({ id, items: [], isLoading: true });
    const edition: Edition = article.edition === 'both' ? fallbackEdition : article.edition;
    fetchRelatedArticles({ articleId: id, category: article.category, edition, limit: 4 })
      .then((items) => {
        cache.set(id, items);
        if (!cancelled) setState({ id, items, isLoading: false });
      })
      .catch((err) => {
        console.error('[iPulse24] Could not load related stories', err);
        if (!cancelled) setState({ id, items: [], isLoading: false });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Never show the previous article's list while the new one loads.
  return state.id === id ? state : { id, items: [] as Article[], isLoading: Boolean(id) };
}
