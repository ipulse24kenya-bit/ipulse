import React, { useEffect, useRef, useState } from 'react';
import { Check, Link2, Share2 } from 'lucide-react';
import { Article } from '../types';
import { storyPath } from '../lib/router';

/** Canonical shareable URL for a story (falls back to the site root for slugless offline stories). */
function storyUrl(article: Article): string {
  const origin = window.location.origin;
  return article.slug ? `${origin}${storyPath(article.slug)}` : origin;
}

function withUtm(baseUrl: string, source: string): string {
  const sep = baseUrl.includes('?') ? '&' : '?';
  return `${baseUrl}${sep}utm_source=${encodeURIComponent(source)}`;
}

const pill =
  'min-h-[40px] px-3 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-colors';

interface StoryShareBarProps {
  article: Article;
  /** Extra controls rendered at the end of the row (e.g. the Save button). */
  trailing?: React.ReactNode;
  className?: string;
}

export const StoryShareBar: React.FC<StoryShareBarProps> = ({ article, trailing, className = '' }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const url = storyUrl(article);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers / insecure contexts: fall back to a hidden textarea.
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const handleNativeShare = () => {
    navigator.share({ title: article.title, text: article.title, url }).catch(() => {
      /* user cancelled */
    });
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${article.title} - Read on iPulse24: ${withUtm(url, 'whatsapp')}`)}`;
  const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}&url=${encodeURIComponent(withUtm(url, 'x'))}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(withUtm(url, 'facebook'))}`;

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={handleCopy}
        aria-live="polite"
        className={`${pill} ${copied ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}
      >
        {copied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
        <span>{copied ? 'Copied!' : 'Copy Link'}</span>
      </button>

      <a
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`${pill} bg-[#25D366] text-white hover:opacity-90`}
      >
        WhatsApp
      </a>

      <a
        href={xHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on X"
        className={`${pill} bg-black text-white hover:bg-gray-800`}
      >
        <span className="font-black">𝕏</span>
        <span>Post</span>
      </a>

      <a
        href={facebookHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on Facebook"
        className={`${pill} bg-[#1877F2] text-white hover:opacity-90`}
      >
        <span>Facebook</span>
      </a>

      {canNativeShare && (
        <button
          type="button"
          onClick={handleNativeShare}
          className={`${pill} bg-gray-100 text-gray-800 hover:bg-gray-200`}
        >
          <Share2 className="w-4 h-4" />
          <span>Share</span>
        </button>
      )}

      {trailing}
    </div>
  );
};
