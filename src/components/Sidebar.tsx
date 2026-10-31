import React from 'react';
import { useApp, FeedSort } from '../context/AppContext';
import {
  Flame,
  Sparkles,
  Trophy,
  BarChart2,
  Bookmark,
  Compass,
  Shield,
  Award,
  Users,
  PlusCircle,
  RotateCcw,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Check,
  GraduationCap
} from 'lucide-react';

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, onCloseMobile }) => {
  const {
    phalanxes,
    activePhalanxId,
    setActivePhalanxId,
    feedSort,
    setFeedSort,
    user,
    openRankGuide,
    openCreatePost,
    toggleJoinPhalanx,
    resetDemoData,
  } = useApp();

  const feedItems: { id: FeedSort; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'hot', label: 'Trending on Campus', icon: <Flame className="w-4 h-4 text-pink-500" /> },
    { id: 'new', label: 'Fresh Spartan Posts', icon: <Sparkles className="w-4 h-4 text-rose-500" /> },
    { id: 'top', label: 'Top of All Time', icon: <Trophy className="w-4 h-4 text-pink-600" /> },
    {
      id: 'polls',
      label: 'Campus Battle Polls',
      icon: <BarChart2 className="w-4 h-4 text-pink-500" />,
      badge: 'Live',
    },
  ];

  const enlistedPhalanxes = phalanxes.filter(ph => user.joinedPhalanxes.includes(ph.id));
  const otherPhalanxes = phalanxes.filter(ph => !user.joinedPhalanxes.includes(ph.id));

  const handleSelectFeed = (sortId: FeedSort) => {
    setFeedSort(sortId);
    if (onCloseMobile) onCloseMobile();
  };

  const handleSelectPhalanx = (phalanxId: string | null) => {
    setActivePhalanxId(phalanxId);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-pink-950/30 backdrop-blur-xs z-40 md:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed md:sticky top-16 z-40 md:z-10 h-[calc(100vh-4rem)] w-64 md:w-60 lg:w-64 shrink-0 overflow-y-auto bg-white/95 md:bg-transparent border-r border-pink-100 md:border-transparent p-3.5 space-y-5 transition-transform duration-300 ease-in-out ${
          isMobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Spartan Student Standing Mini Banner */}
        <div
          onClick={openRankGuide}
          className="p-3.5 rounded-2xl bg-white border border-pink-200/80 hover:border-pink-400 cursor-pointer transition-all shadow-xs group"
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-pink-600 flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5" />
              Spartan Standing
            </span>
            <ShieldCheck className="w-4 h-4 text-pink-500 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-xs font-bold text-slate-800">{user.rank}</div>
          <div className="text-[11px] text-slate-500 flex items-center justify-between mt-1">
            <span>🛡️ {user.gloryKarma.toLocaleString()} Glories</span>
            <span className="text-pink-600 font-bold text-[10px]">Senior</span>
          </div>

          {/* Progress bar in vibrant pink */}
          <div className="w-full bg-pink-100 h-2 rounded-full mt-2 overflow-hidden">
            <div className="bg-gradient-to-r from-pink-500 to-rose-400 h-full w-[78%] rounded-full" />
          </div>
          <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
            <span>Next: Tower Hall Legend</span>
            <span className="font-semibold text-pink-600">78%</span>
          </div>
        </div>

        {/* Feed Filters */}
        <div className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-pink-600/80">
            Campus Feeds
          </div>

          <button
            onClick={() => handleSelectPhalanx(null)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
              activePhalanxId === null && feedSort === 'hot'
                ? 'bg-pink-100/80 text-pink-700 font-bold border border-pink-200 shadow-xs'
                : 'text-slate-600 hover:bg-pink-50 hover:text-pink-700'
            }`}
          >
            <span className="text-base">🏛️</span>
            <span>All SJSU Feeds</span>
          </button>

          {feedItems.map(item => {
            const isActive = feedSort === item.id && activePhalanxId === null;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectFeed(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-pink-100/80 text-pink-700 font-bold border border-pink-200 shadow-xs'
                    : 'text-slate-600 hover:bg-pink-50 hover:text-pink-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase bg-pink-500 text-white shadow-xs">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Enlisted Phalanxes (Sub-vibes) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-pink-600/80">
            <span>My SJSU Sub-Vibes</span>
            <span className="text-pink-500 font-bold text-[10px] bg-pink-100 px-1.5 py-0.2 rounded-full">
              {enlistedPhalanxes.length}
            </span>
          </div>

          {enlistedPhalanxes.map(ph => {
            const isActive = activePhalanxId === ph.id;
            return (
              <div
                key={ph.id}
                onClick={() => handleSelectPhalanx(ph.id)}
                className={`group w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                  isActive
                    ? 'bg-pink-100/80 text-pink-700 font-bold border border-pink-200 shadow-xs'
                    : 'text-slate-600 hover:bg-pink-50 hover:text-pink-700'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <span className="text-base">{ph.icon}</span>
                  <span className="truncate">{ph.name}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-medium">
                  {(ph.memberCount / 1000).toFixed(0)}k
                </span>
              </div>
            );
          })}
        </div>

        {/* Discover More Sub-Vibes */}
        {otherPhalanxes.length > 0 && (
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-pink-600/80">
              Explore More Sub-Vibes
            </div>

            {otherPhalanxes.map(ph => (
              <div
                key={ph.id}
                className="flex items-center justify-between px-3 py-1.5 rounded-xl text-xs hover:bg-pink-50 text-slate-700 group"
              >
                <div
                  onClick={() => handleSelectPhalanx(ph.id)}
                  className="flex items-center gap-2 truncate cursor-pointer flex-1"
                >
                  <span className="text-sm">{ph.icon}</span>
                  <span className="truncate font-semibold">{ph.name}</span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleJoinPhalanx(ph.id);
                  }}
                  className="px-2 py-0.5 rounded-full text-[10px] font-bold text-pink-600 bg-pink-100/80 hover:bg-pink-200 border border-pink-200 transition-colors"
                >
                  Join
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Quick Links & Reset */}
        <div className="pt-2 border-t border-pink-100 space-y-2">
          <button
            onClick={openRankGuide}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-pink-600 hover:bg-pink-50 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-pink-500" />
              <span>Spartan Ranks & Honors</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-pink-400" />
          </button>

          <button
            onClick={resetDemoData}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] font-medium text-slate-500 hover:text-pink-700 hover:bg-pink-50 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-pink-400" />
            <span>Reset Demo SJSU Data</span>
          </button>
        </div>
      </aside>
    </>
  );
};
