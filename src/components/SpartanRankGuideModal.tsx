import React from 'react';
import { useApp } from '../context/AppContext';
import { X, Shield, Flame, GraduationCap } from 'lucide-react';
import { UserAvatar } from './UserAvatar';

export const SpartanRankGuideModal: React.FC = () => {
  const { isRankGuideOpen, closeRankGuide, user } = useApp();

  if (!isRankGuideOpen) return null;

  const ranks = [
    { name: 'Freshman Spartan', karma: '0 - 100', icon: '🎒', desc: 'New to Washington Square. Exploring campus and voting in student polls.' },
    { name: 'Sophomore Spartan', karma: '100 - 500', icon: '📚', desc: 'Surviving general education classes. Active in SJSU discussions.' },
    { name: 'Junior Spartan', karma: '500 - 1,500', icon: '💻', desc: 'Tackling upper-division courses, labs, and sharing study guides.' },
    { name: 'Senior Spartan • Dean\'s List', karma: '1,500 - 3,000', icon: '🛡️', desc: 'Campus veteran. Mentoring newcomers and leading MLK library study groups.' },
    { name: 'Graduate Scholar', karma: '3,000 - 6,000', icon: '🏛️', desc: 'Distinguished researcher, project lead, and Silicon Valley intern.' },
    { name: 'Tower Hall Legend', karma: '6,000+', icon: '👑', desc: 'SJSU Hall of Fame. Lifelong Spartan pride carved into university lore.' },
  ];

  return (
    <div
      onClick={closeRankGuide}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl my-auto rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-[#0055a2]" />
            <h3 className="font-spartan font-bold text-lg text-slate-900">
              SJSU Spartan Standing & Glories
            </h3>
          </div>
          <button
            onClick={closeRankGuide}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current User Status */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-amber-50/40 to-white border border-blue-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <UserAvatar name={user?.displayName || 'S'} size="lg" />
            <div>
              <div className="text-xs text-[#0055a2] font-bold uppercase tracking-wider">
                Current Standing
              </div>
              <div className="text-base font-bold text-slate-900 font-spartan">
                {user?.rank || 'Spartan'}
              </div>
              <div className="text-xs text-slate-500 font-medium">
                u/{user?.username || 'skye'}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-500 font-medium">Total Glories</div>
            <div className="text-xl font-black font-mono text-[#0055a2] flex items-center justify-end gap-1">
              <Shield className="w-5 h-5 fill-[#e5a823] text-[#e5a823]" />
              <span>{(user?.gloryKarma ?? 0).toLocaleString('en-US')}</span>
            </div>
          </div>
        </div>

        {/* Rank Progression Ladder */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#0055a2]">
            The Spartan Ladder
          </h4>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {ranks.map((r, idx) => {
              const isCurrent = (user?.rank || '').toLowerCase().includes(r.name.split(' ')[0].toLowerCase());
              return (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                    isCurrent
                      ? 'border-[#0055a2] bg-blue-50/70 shadow-2xs'
                      : 'border-slate-200 bg-white hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{r.icon}</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {r.name}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-[#0055a2] text-white shadow-2xs">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 leading-tight">
                        {r.desc}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right font-mono text-xs font-bold text-[#e5a823]">
                    {r.karma}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* How to Earn Glories */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
          <div className="font-bold text-[#0055a2] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[#e5a823]" />
            <span>How to Earn Spartan Glories</span>
          </div>
          <p>• Vote in active SJSU campus and MLK Library polls (+10 Glories)</p>
          <p>• Inscribe helpful posts and advice for freshmen (+50 Glories)</p>
          <p>• Add comments and study tips to threads (+15 Glories)</p>
          <p>• Receive upvotes from fellow Spartan students (+5 Glories)</p>
        </div>
      </div>
    </div>
  );
};
