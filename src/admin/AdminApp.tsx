import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { FileText, Film, Headphones, Megaphone, Users, BarChart3, TrendingUp, ExternalLink, LogOut, ShieldAlert, ArrowLeft, RefreshCw } from 'lucide-react';
import { navigate } from '../lib/router';
import { ROLE_LABELS, type StaffRole } from '../lib/supabase/staff';
import { useAdminAuth } from './useAdminAuth';
import { AuthScreen } from './AuthScreen';
import { ArticlesTab } from './tabs/ArticlesTab';
import { VideosTab } from './tabs/VideosTab';
import { BriefingsTab } from './tabs/BriefingsTab';
import { AdsTab } from './tabs/AdsTab';
import { TeamTab } from './tabs/TeamTab';
import { AnalyticsTab } from './tabs/AnalyticsTab';

const ImpressionsTab = React.lazy(() => import('./tabs/ImpressionsTab'));

type TabKey = 'articles' | 'videos' | 'briefings' | 'ads' | 'team' | 'analytics' | 'impressions';

const TABS: { key: TabKey; label: string; icon: React.FC<{ className?: string }>; roles: StaffRole[] }[] = [
  { key: 'articles', label: 'Articles', icon: FileText, roles: ['super_admin', 'editor'] },
  { key: 'videos', label: 'Watch', icon: Film, roles: ['super_admin', 'editor'] },
  { key: 'briefings', label: 'Listen', icon: Headphones, roles: ['super_admin', 'editor'] },
  { key: 'ads', label: 'Ads & Bookings', icon: Megaphone, roles: ['super_admin', 'ad_manager'] },
  { key: 'team', label: 'Team', icon: Users, roles: ['super_admin'] },
  { key: 'analytics', label: 'Analytics', icon: BarChart3, roles: ['super_admin'] },
  { key: 'impressions', label: 'Impressions', icon: TrendingUp, roles: ['super_admin'] },
];

export default function AdminApp() {
  const auth = useAdminAuth();
  const { status, profile } = auth;

  const allowedTabs = useMemo(
    () => (profile ? TABS.filter((t) => t.roles.includes(profile.role)) : []),
    [profile]
  );
  const [activeTab, setActiveTab] = useState<TabKey | null>(null);
  const currentTab = allowedTabs.find((t) => t.key === activeTab)?.key ?? allowedTabs[0]?.key;

  useEffect(() => {
    const previous = document.title;
    document.title = 'iPulse24 Newsroom';
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    return () => {
      document.title = previous;
      robots.remove();
    };
  }, []);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-red-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (status === 'restricted') {
    return (
      <div className="min-h-[100dvh] bg-gray-950 flex flex-col items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 text-center">
          <ShieldAlert className="w-12 h-12 text-[#D90429] mx-auto mb-3" />
          <h1 className="font-serif text-xl font-black text-gray-900">Newsroom Access Restricted</h1>
          <p className="text-sm text-gray-600 mt-2">
            You’re signed in as <span className="font-semibold text-gray-900 break-all">{auth.restrictedEmail ?? 'a reader account'}</span>.
            This area is for iPulse24 staff only.
          </p>
          <p className="text-xs text-gray-500 mt-2">
            {auth.notice?.text ?? 'If you’re joining the newsroom, ask a Super Admin to upgrade your account.'}
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              onClick={() => navigate('/')}
              className="w-full min-h-[44px] rounded-xl bg-[#D90429] hover:bg-red-700 text-white text-sm font-bold flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" /> Back to iPulse24
            </button>
            <button
              onClick={auth.signOut}
              className="w-full min-h-[44px] rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-sm font-bold flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" /> Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'signed_out' || !profile) return <AuthScreen auth={auth} />;

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 font-sans print:bg-white">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-gray-950 text-white border-b border-gray-800 print:hidden">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center select-none">
            <img
              src="/ipulse-logo-wide.png"
              alt="iPulse24"
              className="h-8 sm:h-9 w-auto object-contain rounded-sm"
            />
            <span className="hidden sm:inline ml-2.5 text-[10px] font-bold uppercase tracking-widest text-gray-400">Newsroom</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="hidden md:flex flex-col items-end leading-tight min-w-0">
              <span className="text-xs font-semibold truncate max-w-[200px]">{profile.full_name || profile.email}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">{ROLE_LABELS[profile.role]}</span>
            </div>
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold bg-white/10 hover:bg-white/20 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Live Site</span>
            </button>
            <button
              onClick={auth.signOut}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold bg-[#D90429] hover:bg-red-700 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Role-based tabs */}
        <nav className="max-w-[1400px] mx-auto px-3 sm:px-6 flex gap-1 overflow-x-auto no-scrollbar overscroll-x-contain">
          {allowedTabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-2.5 min-h-[44px] text-xs font-bold border-b-2 transition-colors ${
                currentTab === key ? 'border-[#D90429] text-white' : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-[1400px] mx-auto px-3 sm:px-6 py-6 overflow-x-hidden print:max-w-none print:p-0 print:overflow-visible">
        {currentTab === 'articles' && <ArticlesTab userId={profile.id} />}
        {currentTab === 'videos' && <VideosTab />}
        {currentTab === 'briefings' && <BriefingsTab />}
        {currentTab === 'ads' && <AdsTab />}
        {currentTab === 'team' && <TeamTab currentUserId={profile.id} />}
        {currentTab === 'analytics' && <AnalyticsTab />}
        {currentTab === 'impressions' && (
          <Suspense
            fallback={
              <div className="py-16 flex items-center justify-center">
                <div className="w-7 h-7 rounded-full border-2 border-[#D90429] border-t-transparent animate-spin" />
              </div>
            }
          >
            <ImpressionsTab />
          </Suspense>
        )}
      </main>
    </div>
  );
}
