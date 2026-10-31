import React from 'react';
import { useApp } from '../context/AppContext';
import { Bookmark, RotateCcw, Award, Check, LogOut } from 'lucide-react';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';
import { SJSU_USERS } from '../data/initialData';

export const ProfileTab: React.FC = () => {
  const { user, posts, resetDemoData, openRankGuide, switchUser, logout } = useApp();

  const savedPosts = posts.filter(p => (user?.savedPostIds || []).includes(p.id));

  return (
    <div className="space-y-4 pb-24">
      {/* Current User Card */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs text-center relative overflow-hidden">
        <div className="flex justify-center mb-2">
          <UserAvatar name={user?.displayName || 'S'} size="xl" className="shadow-md" />
        </div>
        <h2 className="font-spartan font-bold text-base text-slate-900">
          {user?.displayName || 'Spartan'}
        </h2>
        <span className="inline-block mt-0.5 px-3 py-0.5 rounded-full text-xs font-bold bg-[#e5a823]/20 text-[#996500] border border-[#e5a823]/30">
          {user?.rank || 'Spartan'}
        </span>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-100">
          <div className="bg-blue-50/60 p-2.5 rounded-2xl border border-blue-100/60">
            <div className="text-lg font-black font-mono text-[#0055a2]">
              {(user?.gloryKarma ?? 0).toLocaleString()}
            </div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Spartan Glories</div>
          </div>
          <div className="bg-amber-50/60 p-2.5 rounded-2xl border border-amber-100/60">
            <div className="text-lg font-black font-mono text-[#996500]">
              {user?.joinedPhalanxes?.length ?? 0}
            </div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Sub-Vibes Joined</div>
          </div>
        </div>

        <button
          onClick={openRankGuide}
          className="w-full mt-3 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-[#0055a2] text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
        >
          <Award className="w-4 h-4 text-[#e5a823]" />
          <span>View Spartan Standing & Ladder</span>
        </button>
      </div>

      {/* Switch Between The 4 Users: Skye, Hoang, Jingfu, Meron */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0055a2]">
            Switch Active User (4 Spartans)
          </span>
          <span className="text-[10px] text-slate-400 font-semibold">1-Tap Switch</span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {SJSU_USERS.map((u) => {
            const isCurrent = (user?.username || '').toLowerCase() === u.username.toLowerCase();
            return (
              <button
                key={u.username}
                onClick={() => switchUser(u.username)}
                className={`p-2.5 rounded-2xl border transition-all text-left flex items-center gap-2.5 ${
                  isCurrent
                    ? 'border-[#0055a2] bg-blue-50/80 ring-2 ring-[#0055a2]/20'
                    : 'border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50'
                }`}
              >
                <UserAvatar name={u.displayName} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs text-slate-900 truncate flex items-center justify-between">
                    <span>{u.displayName}</span>
                    {isCurrent && <Check className="w-3.5 h-3.5 text-[#0055a2] shrink-0" />}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    u/{u.username}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved Posts Section */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-[#0055a2]">
          <Bookmark className="w-4 h-4 text-[#0055a2]" />
          <span>Saved Posts ({savedPosts.length})</span>
        </div>

        {savedPosts.length > 0 ? (
          <div className="space-y-3">
            {savedPosts.map(p => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        ) : (
          <div className="p-6 text-center rounded-2xl bg-white border border-slate-200 text-xs text-slate-400">
            No saved posts yet. Tap the bookmark icon on any post to save it here.
          </div>
        )}
      </div>

      {/* Log Out & Reset Data */}
      <div className="pt-2 space-y-2">
        <button
          onClick={logout}
          className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-slate-200 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out of Spartan Vibe</span>
        </button>

        <button
          onClick={resetDemoData}
          className="w-full py-2 rounded-xl bg-white border border-slate-200 text-[11px] font-semibold text-slate-400 hover:text-[#0055a2] flex items-center justify-center gap-1.5"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset Sample SJSU Data</span>
        </button>
      </div>
    </div>
  );
};
