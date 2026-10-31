import React, { useState } from 'react';
import { Poll } from '../types';
import { useApp } from '../context/AppContext';
import { CheckCircle2, Clock, Users, BarChart3, ChevronRight } from 'lucide-react';

interface PollWidgetProps {
  postId: string;
  poll: Poll;
  compact?: boolean;
}

export const PollWidget: React.FC<PollWidgetProps> = ({ postId, poll, compact = false }) => {
  const { votePoll } = useApp();
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    poll.userVotedOptionId || null
  );

  const hasVoted = Boolean(poll.userVotedOptionId);
  const totalVotes = Math.max(poll.totalVotes, 1);

  const handleSelectOption = (optId: string) => {
    setSelectedOptionId(optId);
  };

  const handleCastVote = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (selectedOptionId) {
      votePoll(postId, selectedOptionId);
    }
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="my-3 p-4 rounded-2xl border border-blue-100 bg-gradient-to-b from-white to-blue-50/30 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-blue-100/80">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0055a2]">
          <BarChart3 className="w-4 h-4 text-[#0055a2]" />
          <span>Spartan Ballot</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
          <Clock className="w-3.5 h-3.5 text-[#e5a823]" />
          <span>{poll.expiresAt}</span>
        </div>
      </div>

      {poll.question && (
        <h4 className="text-sm md:text-base font-bold text-slate-900 mb-3 leading-snug">
          {poll.question}
        </h4>
      )}

      {/* Options list */}
      <div className="space-y-2.5">
        {poll.options.map((option) => {
          const isUserPick = poll.userVotedOptionId === option.id;
          const isSelected = selectedOptionId === option.id;
          const percentage = Math.round((option.votes / (poll.totalVotes || 1)) * 100);

          return (
            <div
              key={option.id}
              onClick={() => handleSelectOption(option.id)}
              className={`relative overflow-hidden group cursor-pointer transition-all duration-200 rounded-xl border p-3 ${
                isUserPick
                  ? 'border-[#0055a2] bg-blue-50/60 ring-1 ring-[#0055a2]/30'
                  : isSelected
                  ? 'border-blue-300 bg-blue-50/30'
                  : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50/50'
              }`}
            >
              {/* Animated Progress Bar behind content */}
              {hasVoted && (
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-700 ease-out rounded-lg ${
                    isUserPick
                      ? 'bg-gradient-to-r from-blue-200/90 to-[#e5a823]/30 border-r-2 border-[#0055a2]'
                      : 'bg-slate-100'
                  }`}
                  style={{ width: `${percentage}%` }}
                />
              )}

              {/* Option Content */}
              <div className="relative z-10 flex items-center justify-between gap-3 text-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                      isUserPick
                        ? 'border-[#0055a2] bg-[#0055a2] text-white'
                        : isSelected
                        ? 'border-[#0055a2] bg-blue-100'
                        : 'border-slate-300 group-hover:border-[#0055a2]'
                    }`}
                  >
                    {isUserPick && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    {!isUserPick && isSelected && (
                      <div className="w-1.5 h-1.5 rounded-full bg-[#0055a2]" />
                    )}
                  </div>
                  <span
                    className={`truncate font-medium text-xs md:text-sm ${
                      isUserPick ? 'text-[#0055a2] font-bold' : 'text-slate-800'
                    }`}
                  >
                    {option.text}
                  </span>
                </div>

                {/* Vote stats */}
                <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
                  {hasVoted && (
                    <span
                      className={`font-bold ${
                        isUserPick ? 'text-[#0055a2]' : 'text-slate-600'
                      }`}
                    >
                      {percentage}%
                    </span>
                  )}
                  {hasVoted && !compact && (
                    <span className="text-[11px] text-slate-400 font-sans">
                      ({(option.votes ?? 0).toLocaleString()} votes)
                    </span>
                  )}
                  {isUserPick && (
                    <CheckCircle2 className="w-4 h-4 text-[#0055a2] shrink-0" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer action bar */}
      <div className="mt-3 pt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#0055a2]" />
          <span className="font-bold text-slate-800">{(poll.totalVotes ?? 0).toLocaleString()}</span>
          <span>Spartans voted</span>
        </div>

        <div className="flex items-center gap-2">
          {(!hasVoted || selectedOptionId !== poll.userVotedOptionId) && selectedOptionId && (
            <button
              onClick={handleCastVote}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#0055a2] to-[#006bd1] hover:from-[#004585] hover:to-[#0055a2] text-white font-bold text-xs uppercase tracking-wider shadow-xs transition-all active:scale-95"
            >
              <span>{hasVoted ? 'Change Vote' : 'Cast Vote'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          {hasVoted && selectedOptionId === poll.userVotedOptionId && (
            <span className="text-[11px] font-bold text-[#0055a2] flex items-center gap-1 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0055a2]" />
              Ballot Cast
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
