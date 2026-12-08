import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Film, Headphones, Megaphone, Users, ExternalLink, LogOut } from 'lucide-react';
import { navigate } from '../lib/router';
import { ROLE_LABELS, type StaffRole } from '../lib/supabase/staff';
import { useAdminAuth } from './useAdminAuth';
import { AuthScreen } from './AuthScreen';
import { ArticlesTab } from './tabs/ArticlesTab';
import { VideosTab } from './tabs/VideosTab';
import { BriefingsTab } from './tabs/BriefingsTab';
import { AdsTab } from './tabs/AdsTab';
import { TeamTab } from './tabs/TeamTab';

type TabKey = 'articles' | 'videos' | 'briefings' | 'ads' | 'team';

const TABS: { key: TabKey; label: string; icon: React.FC<{ className?: string }>; roles: StaffRole[] }[] = [
  { key: 'articles', label: 'Articles', icon: FileText, roles: ['super_admin', 'editor'] },
  { key: 'videos', label: 'Watch', icon: Film, roles: ['super_admin', 'editor'] },
  { key: 'briefings', label: 'Listen', icon: Headphones, roles: ['super_admin', 'editor'] },
  { key: 'ads', label: 'Ads & Bookings', icon: Megaphone, roles: ['super_admin', 'ad_manager'] },
  { key: 'team', label: 'Team', icon: Users, roles: ['super_admin'] },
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

  if (status === 'signed_out' || !profile) return <AuthScreen auth={auth} />;

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900 font-sans">
      {/* Top bar */}
      <header className="sticky top-0 z-40 bg-gray-950 text-white border-b border-gray-800">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-baseline select-none">
            <span className="font-serif text-2xl font-extrabold tracking-tight text-[#D90429]">ipulse</span>
            <span className="font-sans text-sm font-black text-white ml-0.5">24</span>
            <span className="hidden sm:inline ml-2 text-[10px] font-bold uppercase tracking-widest text-gray-400">Newsroom</span>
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
        <nav className="max-w-[1400px] mx-auto px-3 sm:px-6 flex gap-1 overflow-x-auto no-scrollbar">
          {allowedTabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold border-b-2 transition-colors ${
                currentTab === key ? 'border-[#D90429] text-white' : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="max-w-[1400px] mx-auto px-3 sm:px-6 py-6">
        {currentTab === 'articles' && <ArticlesTab userId={profile.id} />}
        {currentTab === 'videos' && <VideosTab />}
        {currentTab === 'briefings' && <BriefingsTab />}
        {currentTab === 'ads' && <AdsTab />}
        {currentTab === 'team' && <TeamTab currentUserId={profile.id} />}
      </main>
    </div>
  );
}
