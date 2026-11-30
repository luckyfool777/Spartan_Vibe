import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ArrowRight } from 'lucide-react';

interface CommunitiesTabProps {
  onSelectCommunity: (id: string | null) => void;
}

export const CommunitiesTab: React.FC<CommunitiesTabProps> = ({ onSelectCommunity }) => {
  const { phalanxes, user, toggleJoinPhalanx, isAuthenticated, isShowcase } = useApp();
  const [pendingId, setPendingId] = useState<string | null>(null);

  return (
    <div className="space-y-3 pb-24">
      <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-2xs">
        <h2 className="font-spartan font-bold text-base text-[#0055a2]">
          SJSU Sub-Vibes
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {isShowcase ? 'Choose a category to browse its sample posts.' : 'Follow categories to add them to your For you feed.'}
        </p>
      </div>

      <div className="space-y-2">
        {phalanxes.map(ph => {
          const isJoined = user.joinedPhalanxes.includes(ph.id);
          return (
            <div
              key={ph.id}
              onClick={() => onSelectCommunity(ph.id)}
              className="p-3.5 rounded-2xl bg-white border border-slate-200/90 hover:border-[#0055a2]/50 transition-all flex items-center justify-between gap-3 shadow-2xs cursor-pointer active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-xl shrink-0">
                  {ph.icon}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                    {ph.name}
                  </div>
                  <div className="text-[11px] text-[#0055a2] truncate font-semibold">
                    {ph.tagline}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {ph.memberCount.toLocaleString('en-US')} interested Spartans
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isAuthenticated && <button
                  type="button"
                  disabled={pendingId !== null}
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (pendingId) return;
                    setPendingId(ph.id);
                    try { await toggleJoinPhalanx(ph.id); }
                    finally { setPendingId(null); }
                  }}
                  className={`px-3 py-2 rounded-full text-xs font-bold transition-all disabled:opacity-50 ${
                    isJoined
                      ? 'bg-[#e5a823]/20 text-[#996500] border border-[#e5a823]/40'
                      : 'bg-[#0055a2] hover:bg-[#004585] text-white shadow-xs'
                  }`}
                >
                  {pendingId === ph.id ? 'Saving…' : isJoined ? 'Following' : 'Follow'}
                </button>}
                <ArrowRight className="w-4 h-4 text-slate-300" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
