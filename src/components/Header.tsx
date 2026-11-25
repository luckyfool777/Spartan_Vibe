import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Search, X, Shield } from 'lucide-react';
import { UserAvatar } from './UserAvatar';

interface HeaderProps {
  onOpenProfile: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenProfile }) => {
  const { user, searchQuery, setSearchQuery, setActivePhalanxId, isAuthenticated, isShowcase } = useApp();
  const [showSearch, setShowSearch] = useState(false);

  return (
    <header className="sticky top-0 z-30 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs">
      <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
        {showSearch ? (
          <div className="flex-1 flex items-center gap-2 animate-in fade-in duration-150">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#0055a2]" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SJSU posts, polls, topics..."
                className="w-full pl-9 pr-8 py-1.5 rounded-full bg-slate-50 text-xs text-slate-800 placeholder-slate-400 border border-slate-200 focus:outline-none focus:bg-white focus:border-[#0055a2] focus:ring-1 focus:ring-[#0055a2]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <button
              onClick={() => {
                setShowSearch(false);
                setSearchQuery('');
              }}
              className="text-xs font-bold text-[#0055a2] px-2 py-1"
            >
              Cancel
            </button>
          </div>
        ) : (
          <>
            {/* Logo and Brand */}
            <div
              onClick={() => setActivePhalanxId(null)}
              className="flex items-center gap-2.5 cursor-pointer active:scale-95 transition-transform select-none"
            >
              <div className="flex items-center">
                <img
                  src="/assets/aistudio/image_b3b44c78.png"
                  alt="SJSU San José State University"
                  className="h-7 w-auto object-contain"
                />
              </div>

              <div className="flex flex-col border-l border-slate-200 pl-2">
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="font-spartan font-extrabold text-sm tracking-wide text-[#0055a2]">
                    Spartan Vibe
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#e5a823]/20 text-[#996500] border border-[#e5a823]/40">
                    SJSU
                  </span>
                </div>
                <span className="text-[9px] text-[#e5a823] font-bold tracking-tight mt-0.5">
                  Blue & Gold Hub
                </span>
              </div>
            </div>

            {/* Right actions: Search icon & Karma badge */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowSearch(true)}
                className="p-2 rounded-full text-slate-600 hover:text-[#0055a2] hover:bg-blue-50 transition-colors"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>

              {isAuthenticated ? <button
                onClick={onOpenProfile}
                className="flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full bg-slate-100/80 hover:bg-blue-50 border border-slate-200 text-[#0055a2] text-xs font-bold transition-colors"
                title={`Logged in as ${user?.displayName || 'Spartan'}. Tap to view profile or switch user.`}
              >
                <UserAvatar name={user.displayName || 'S'} avatar={user.avatar} size="xs" />
                <span className="text-[11px] font-bold max-w-20 truncate">{user.displayName}</span>
              </button> : !isShowcase && <button onClick={onOpenProfile} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0055a2]">Sign in</button>}
            </div>
          </>
        )}
      </div>
    </header>
  );
};
