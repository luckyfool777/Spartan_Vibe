import React from 'react';
import { useApp } from '../context/AppContext';
import {
  Shield,
  Users,
  Flame,
  Award,
  BookOpen,
  Info,
  ChevronRight,
  Plus,
  Check,
  Sword,
  ScrollText,
  Sparkles,
  GraduationCap
} from 'lucide-react';
import { PollWidget } from './PollWidget';

export const RightSidebar: React.FC = () => {
  const {
    phalanxes,
    activePhalanxId,
    user,
    toggleJoinPhalanx,
    openCreatePost,
    posts,
    setSelectedPost,
  } = useApp();

  const activePhalanx = phalanxes.find(p => p.id === activePhalanxId);
  const isEnlisted = activePhalanx ? user.joinedPhalanxes.includes(activePhalanx.id) : false;

  // Find a prominent active poll to highlight on general feeds
  const highlightedPollPost = posts.find(p => p.type === 'poll' && p.poll && !p.poll.isClosed);

  return (
    <div className="w-80 shrink-0 space-y-4">
      {/* Phalanx Card (if viewing a specific phalanx) */}
      {activePhalanx ? (
        <div className="rounded-2xl border border-pink-100 bg-white overflow-hidden shadow-xs">
          {/* Banner */}
          <div className={`h-22 bg-gradient-to-r ${activePhalanx.bannerGradient} relative p-3 flex items-end`}>
            <div className="absolute top-2 right-3 text-3xl opacity-80 drop-shadow">
              {activePhalanx.icon}
            </div>
          </div>

          {/* Details */}
          <div className="p-4 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-spartan font-bold text-base text-slate-900 flex items-center gap-1.5">
                  <span>{activePhalanx.name}</span>
                </h3>
                <p className="text-xs text-pink-600 font-semibold">{activePhalanx.tagline}</p>
              </div>

              <button
                onClick={() => toggleJoinPhalanx(activePhalanx.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1 active:scale-95 ${
                  isEnlisted
                    ? 'bg-pink-100 hover:bg-rose-100 text-pink-700 border border-pink-200'
                    : 'bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white shadow-xs'
                }`}
              >
                {isEnlisted ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-pink-600" />
                    <span>Joined</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Join</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {activePhalanx.description}
            </p>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-pink-100 text-center">
              <div>
                <div className="text-sm font-bold text-slate-800 font-mono">
                  {activePhalanx.memberCount.toLocaleString('en-US')}
                </div>
                <div className="text-[10px] text-pink-600/80 uppercase font-bold">
                  Spartans Enrolled
                </div>
              </div>
              <div>
                <div className="text-sm font-bold text-emerald-600 font-mono flex items-center justify-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {activePhalanx.activeNow.toLocaleString('en-US')}
                </div>
                <div className="text-[10px] text-pink-600/80 uppercase font-bold">
                  Active Online
                </div>
              </div>
            </div>

            {/* Phalanx Community Rules */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-pink-600">
                <ScrollText className="w-3.5 h-3.5 text-pink-500" />
                <span>Community Guidelines</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {activePhalanx.rules.map((rule, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-[11px] text-slate-600">
                    <span className="font-bold text-pink-500 shrink-0">{idx + 1}.</span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Inscribe in Phalanx Button */}
            <button
              onClick={() => openCreatePost('text')}
              className="w-full py-2 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 text-xs font-bold uppercase tracking-wider text-pink-700 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Post in {activePhalanx.name}</span>
            </button>
          </div>
        </div>
      ) : (
        /* Global Spartan Vibe Card */
        <div className="rounded-2xl border border-pink-100 bg-white overflow-hidden shadow-xs p-4 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-pink-500 via-rose-500 to-pink-600 flex items-center justify-center text-white font-black text-2xl font-spartan shadow-md shadow-pink-200">
              Λ
            </div>
            <div>
              <h3 className="font-spartan font-bold text-base text-slate-900">
                SJSU Spartan Vibe
              </h3>
              <p className="text-xs text-pink-600 font-semibold">Silicon Valley's Public Ivy</p>
            </div>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Welcome to Spartan Vibe — the official digital forum for San Jose State University students, alumni, and faculty. Inscribe campus discussions, vote in lively MLK library & food polls, and connect with fellow Spartans!
          </p>

          <div className="space-y-2.5 pt-2 border-t border-pink-100">
            <button
              onClick={() => openCreatePost('poll')}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-500 via-rose-500 to-pink-600 hover:from-pink-600 hover:to-rose-600 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-pink-200 active:scale-95 transition-all"
            >
              <Sword className="w-4 h-4" />
              <span>Raise a Campus Poll</span>
            </button>

            <button
              onClick={() => openCreatePost('text')}
              className="w-full py-2 rounded-xl bg-pink-50 hover:bg-pink-100 border border-pink-200 text-pink-700 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4 text-pink-500" />
              <span>Inscribe New Post</span>
            </button>
          </div>
        </div>
      )}

      {/* Featured Campus Poll Widget */}
      {highlightedPollPost && highlightedPollPost.poll && (
        <div className="rounded-2xl border border-pink-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-pink-600">
              <Flame className="w-4 h-4 text-pink-500 animate-pulse" />
              <span>Trending Campus Poll</span>
            </div>
            <button
              onClick={() => setSelectedPost(highlightedPollPost)}
              className="text-[11px] font-semibold text-pink-600 hover:underline flex items-center gap-0.5"
            >
              <span>Discussion</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          <h4
            onClick={() => setSelectedPost(highlightedPollPost)}
            className="text-xs font-bold text-slate-800 line-clamp-2 hover:text-pink-600 cursor-pointer mb-1"
          >
            {highlightedPollPost.title}
          </h4>

          <PollWidget
            postId={highlightedPollPost.id}
            poll={highlightedPollPost.poll}
            compact={true}
          />
        </div>
      )}

      {/* Spartan Motto Card */}
      <div className="rounded-2xl border border-pink-100 bg-gradient-to-br from-pink-50/70 to-rose-50/40 p-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 translate-x-2 -translate-y-2 opacity-10 text-pink-600 font-spartan text-6xl">
          Λ
        </div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-pink-600 mb-1 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-pink-500" />
          <span>Spartan Creed</span>
        </div>
        <blockquote className="text-xs italic text-slate-700 leading-snug font-medium">
          "Powering Silicon Valley. Spartan Up!"
        </blockquote>
        <div className="text-[10px] text-pink-600/80 mt-1 font-semibold">
          — San Jose State University Motto
        </div>
      </div>
    </div>
  );
};
