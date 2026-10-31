import React from 'react';
import { useApp } from '../context/AppContext';
import { SPARTAN_AWARDS_CATALOG } from '../data/initialData';
import { X, Award, Sparkles } from 'lucide-react';

export const AwardModal: React.FC = () => {
  const { awardModalPostId, closeAwardModal, giveAward, posts } = useApp();

  if (!awardModalPostId) return null;

  const targetPost = posts.find(p => p.id === awardModalPostId);
  if (!targetPost) return null;

  return (
    <div
      onClick={closeAwardModal}
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex justify-center p-4 animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md my-auto rounded-3xl bg-white border border-blue-200 shadow-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#e5a823]" />
            <h3 className="font-spartan font-bold text-base text-slate-900">
              Bestow Spartan Award
            </h3>
          </div>
          <button
            onClick={closeAwardModal}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-slate-600">
          Award <span className="font-bold text-[#0055a2]">u/{targetPost.author.username}</span> for their post: <span className="italic text-slate-800">"{targetPost.title.slice(0, 50)}..."</span>
        </p>

        <div className="space-y-2.5">
          {SPARTAN_AWARDS_CATALOG.map((award) => (
            <div
              key={award.id}
              onClick={() => giveAward(targetPost.id, award.id)}
              className="group p-3.5 rounded-2xl border border-slate-200 hover:border-[#0055a2] bg-slate-50/50 hover:bg-blue-50/40 cursor-pointer transition-all flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <span className="text-3xl group-hover:scale-110 transition-transform">
                  {award.icon}
                </span>
                <div>
                  <div className="text-xs font-bold text-slate-900 group-hover:text-[#0055a2]">
                    {award.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {award.description}
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-1 px-3 py-1 rounded-full bg-[#0055a2]/10 text-[#0055a2] font-bold text-xs">
                <Sparkles className="w-3 h-3 text-[#e5a823]" />
                <span>Award</span>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center text-[11px] text-slate-400 pt-1 font-medium">
          Bestowing Blue & Gold honors increases your campus standing!
        </div>
      </div>
    </div>
  );
};
