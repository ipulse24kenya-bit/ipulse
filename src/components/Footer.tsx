import React, { useState } from 'react';
import { 
  Send, 
  DollarSign, 
  ArrowUp,
  Check
} from 'lucide-react';
import { onLinkClick } from '../lib/router';
import { BRAND, SOCIAL_LINKS } from '../lib/trustPages';

// Real, crawlable links (AdSense reviewers look for these on every page).
const FOOTER_LINKS = [
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
  { to: '/privacy-policy', label: 'Privacy & Cookie Policy' },
] as const;

interface FooterProps {
  onOpenAdvertiseModal: () => void;
  onSelectCategory: (cat: any) => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenAdvertiseModal,
  onSelectCategory
}) => {
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterEmail) {
      setSubscribed(true);
      setTimeout(() => {
        setNewsletterEmail('');
        setSubscribed(false);
      }, 3000);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-gray-950 text-gray-300 pt-12 pb-8 border-t border-gray-900">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Grid: Brand & Newsletter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-10 border-b border-gray-800">
          
          {/* Brand Info (5 Cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-baseline">
              <span className="font-serif text-3xl sm:text-4xl font-black text-[#D90429]">
                ipulse
              </span>
              <span className="font-sans text-base font-black text-white ml-0.5">
                24
              </span>
            </div>
            
            <p className="text-gray-400 text-sm italic font-serif">
              "{BRAND.tagline}"
            </p>

            <p className="text-gray-400 text-xs sm:text-sm leading-relaxed max-w-md">
              {BRAND.aboutCopy}
            </p>

            {/* Social Icons (Linking to official handles) */}
            <div className="flex items-center gap-3 pt-2">
              {/* Facebook */}
              <a
                href={SOCIAL_LINKS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-gray-900 hover:bg-blue-600 flex items-center justify-center text-gray-300 hover:text-white transition-all p-2"
                aria-label="Follow iPulse24 on Facebook"
              >
                <svg className="w-full h-full fill-current" viewBox="0 0 24 24">
                  <path d="M9 8H6v4h3v12h5V12h3.642L18 8h-4V6.333C14 5.374 14.5 5 15.875 5H18V0h-3.808C10.59 0 9 1.584 9 4.615V8z"/>
                </svg>
              </a>

              {/* Instagram */}
              <a
                href={SOCIAL_LINKS.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-gray-900 hover:bg-gradient-to-tr hover:from-amber-500 hover:to-purple-600 flex items-center justify-center text-gray-300 hover:text-white transition-all p-2"
                aria-label="Follow iPulse24 on Instagram"
              >
                <svg className="w-full h-full fill-current" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>

              {/* TikTok */}
              <a
                href={SOCIAL_LINKS.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-gray-900 hover:bg-black hover:ring-1 hover:ring-cyan-400 flex items-center justify-center text-gray-300 hover:text-white transition-all p-2"
                aria-label="Follow iPulse24 on TikTok"
              >
                <svg className="w-full h-full fill-current" viewBox="0 0 24 24">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.85.12V9.37a6.34 6.34 0 0 0-.85-.06A6.33 6.33 0 0 0 3 15.65a6.33 6.33 0 0 0 9.24 5.56 6.27 6.27 0 0 0 3.09-5.46V8.75a8.27 8.27 0 0 0 4.84 1.56V6.86a4.86 4.86 0 0 1-.58-.17z"/>
                </svg>
              </a>

              {/* X / Twitter */}
              <a
                href={SOCIAL_LINKS.x}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-gray-900 hover:bg-black hover:ring-1 hover:ring-gray-600 flex items-center justify-center text-gray-300 hover:text-white transition-all p-2"
                aria-label="Follow iPulse24 on X"
              >
                <svg className="w-full h-full fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
              </a>

              {/* YouTube */}
              <a
                href={SOCIAL_LINKS.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-full bg-gray-900 hover:bg-red-600 flex items-center justify-center text-gray-300 hover:text-white transition-all p-2"
                aria-label="Subscribe to iPulse24 on YouTube"
              >
                <svg className="w-full h-full fill-current" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Quick Categories (3 Cols) */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
              Editorial Sections
            </h4>
            <ul className="grid grid-cols-2 gap-2 text-xs text-gray-400 font-medium">
              {['Kenya', 'Counties', 'National', 'Politics', 'Business', 'Technology', 'Sports', 'Entertainment'].map((c) => (
                <li key={c}>
                  <button
                    onClick={() => onSelectCategory(c)}
                    className="hover:text-red-400 transition-colors text-left"
                  >
                    {c}
                  </button>
                </li>
              ))}
            </ul>

            <div className="pt-2">
              <button
                onClick={onOpenAdvertiseModal}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:underline"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Partner & Advertise With Us</span>
              </button>
            </div>
          </div>

          {/* Newsletter Box (4 Cols) */}
          <div className="lg:col-span-4 bg-gray-900/80 p-5 rounded-2xl border border-gray-800 space-y-3">
            <h4 className="font-serif font-bold text-base text-white">
              The 6:00 AM Nairobi Pulse
            </h4>
            <p className="text-xs text-gray-400 leading-relaxed">
              Join 45,000+ Kenyan decision-makers receiving our curated morning audio & text news briefing.
            </p>

            <form onSubmit={handleSubscribe} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email..."
                  className="bg-gray-850 border border-gray-700 text-white text-base sm:text-xs rounded-xl px-3 py-2 flex-1 min-w-0 focus:outline-none focus:border-red-500"
                />
                <button
                  type="submit"
                  className="bg-[#D90429] hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-transform active:scale-95 flex items-center justify-center"
                >
                  {subscribed ? <Check className="w-4 h-4" /> : <Send className="w-3.5 h-3.5" />}
                </button>
              </div>
              {subscribed && (
                <p className="text-xs text-emerald-400 font-medium">
                  Subscribed! Welcome to iPulse24 Daily.
                </p>
              )}
            </form>
          </div>

        </div>

        {/* Bottom Bar */}
        <div className="pt-6 flex flex-col lg:flex-row items-center justify-between text-xs text-gray-500 gap-4">
          <p className="text-center lg:text-left">{BRAND.copyright}</p>

          <nav aria-label="Company and legal" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-gray-400">
            {FOOTER_LINKS.map(({ to, label }) => (
              <a key={to} href={to} onClick={onLinkClick(to)} className="hover:text-white">
                {label}
              </a>
            ))}
            <button onClick={scrollToTop} className="flex items-center gap-1 hover:text-white">
              Back to top <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </nav>
        </div>

      </div>
    </footer>
  );
};
