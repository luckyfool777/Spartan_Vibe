import React from 'react';
import { Home, BarChart2, Plus, Users, User } from 'lucide-react';

export type MobileTab = 'feed' | 'polls' | 'create' | 'communities' | 'profile' | 'rankings' | 'moderation';

interface BottomNavProps {
  activeTab: MobileTab;
  onSelectTab: (tab: MobileTab) => void;
  openCreate: () => void;
  signedIn: boolean;
  showAccount: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  openCreate,
  signedIn,
  showAccount,
}) => {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 safe-bottom shadow-lg">
      <div className="max-w-2xl mx-auto h-16 px-4 flex items-center justify-around">
        {/* Home Feed */}
        <button
          onClick={() => onSelectTab('feed')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            activeTab === 'feed' ? 'text-[#0055a2] font-bold' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Home className={`w-5 h-5 ${activeTab === 'feed' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px]">Feed</span>
        </button>

        {/* Polls Tab */}
        <button
          onClick={() => onSelectTab('polls')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            activeTab === 'polls' ? 'text-[#0055a2] font-bold' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <BarChart2 className={`w-5 h-5 ${activeTab === 'polls' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px]">Polls</span>
        </button>

        {/* Center Floating Create Button in SJSU Blue & Gold */}
        {signedIn && <button
          onClick={openCreate}
          className="relative -top-3 w-12 h-12 rounded-full bg-gradient-to-tr from-[#0055a2] via-[#0060b2] to-[#e5a823] text-white flex items-center justify-center shadow-md shadow-[#0055a2]/40 ring-4 ring-white active:scale-95 transition-transform"
          aria-label="Create Post"
        >
          <Plus className="w-6 h-6 stroke-[3]" />
        </button>}

        {/* Topics / Communities */}
        <button
          onClick={() => onSelectTab('communities')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            activeTab === 'communities' ? 'text-[#0055a2] font-bold' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Users className={`w-5 h-5 ${activeTab === 'communities' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px]">SJSU Hub</span>
        </button>

        {/* Profile */}
        {showAccount && <button
          onClick={() => onSelectTab('profile')}
          className={`flex flex-col items-center gap-1 transition-colors ${
            activeTab === 'profile' ? 'text-[#0055a2] font-bold' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <User className={`w-5 h-5 ${activeTab === 'profile' ? 'stroke-[2.5]' : 'stroke-2'}`} />
          <span className="text-[10px]">{signedIn ? 'Profile' : 'Sign in'}</span>
        </button>}
      </div>
    </nav>
  );
};
