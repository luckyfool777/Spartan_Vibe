import React, { useEffect, useId, useState } from 'react';
import { Poll } from '../types';
import { useApp } from '../context/AppContext';
import { CheckCircle2, Clock, Users, BarChart3, ChevronRight } from 'lucide-react';

interface PollWidgetProps {
  postId: string;
  poll: Poll;
  compact?: boolean;
  battle?: boolean;
}

export const PollWidget: React.FC<PollWidgetProps> = ({ postId, poll, compact = false, battle = false }) => {
  const { votePoll, user, isAuthenticated } = useApp();
  const radioGroupId = useId();
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(
    poll.userVotedOptionId || null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    setSelectedOptionId(poll.userVotedOptionId || null);
    setError('');
  }, [user.username, poll.id, poll.userVotedOptionId]);

  useEffect(() => {
    const delay = Date.parse(poll.expiresAt) - Date.now();
    if (!Number.isFinite(delay) || delay <= 0) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(delay + 50, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [poll.expiresAt]);

  const hasVoted = Boolean(poll.userVotedOptionId);
  const deadline = Date.parse(poll.expiresAt);
  const isClosed = Boolean(poll.isClosed) || (Number.isFinite(deadline) && deadline <= now);
  const showResults = hasVoted || isClosed || !isAuthenticated;
  const deadlineLabel = Number.isFinite(deadline)
    ? new Date(deadline).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : poll.expiresAt;

  const handleSelectOption = (optId: string) => {
    if (isClosed || isSubmitting) return;
    setSelectedOptionId(optId);
    setError('');
  };

  const handleCastVote = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!selectedOptionId || isClosed || isSubmitting) return;
    setIsSubmitting(true);
    setError('');
    try {
      const saved = await votePoll(postId, selectedOptionId);
      if (!saved) setError('Your vote was not saved. Please try again.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save your vote.');
    } finally {
      setIsSubmitting(false);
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
          <span>{battle ? 'Battle' : 'Spartan Ballot'}</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
          <Clock className="w-3.5 h-3.5 text-[#e5a823]" />
          <span>{isClosed ? 'Closed' : 'Closes'} {deadlineLabel}</span>
        </div>
      </div>

      {poll.question && (
        <h4 className="text-sm md:text-base font-bold text-slate-900 mb-3 leading-snug">
          {poll.question}
        </h4>
      )}

      {/* Options list */}
      <fieldset disabled={isClosed || isSubmitting || !isAuthenticated} className="space-y-2.5" aria-label={poll.question || 'Poll choices'}>
        {poll.options.map((option) => {
          const isUserPick = poll.userVotedOptionId === option.id;
          const isSelected = selectedOptionId === option.id;
          const percentage = Math.round((option.votes / (poll.totalVotes || 1)) * 100);

          return (
            <label
              key={option.id}
              className={`block relative overflow-hidden group transition-all duration-200 rounded-xl border p-3 ${isClosed || isSubmitting ? 'cursor-default' : 'cursor-pointer'} ${
                isUserPick
                  ? 'border-[#0055a2] bg-blue-50/60 ring-1 ring-[#0055a2]/30'
                  : isSelected
                  ? 'border-blue-300 bg-blue-50/30'
                  : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50/50'
              }`}
            >
              {/* Animated Progress Bar behind content */}
              {showResults && (
                <div
                  aria-hidden="true"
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
                  <input type="radio" name={radioGroupId} value={option.id} checked={isSelected} onChange={() => handleSelectOption(option.id)} className="w-4 h-4 shrink-0 accent-[#0055a2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0055a2]" />
                  <span
                    className={`break-words font-medium text-xs md:text-sm ${
                      isUserPick ? 'text-[#0055a2] font-bold' : 'text-slate-800'
                    }`}
                  >
                    {option.text}
                  </span>
                </div>

                {/* Vote stats */}
                <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
                  {showResults && (
                    <span
                      className={`font-bold ${
                        isUserPick ? 'text-[#0055a2]' : 'text-slate-600'
                      }`}
                    >
                      {percentage}%
                    </span>
                  )}
                  {showResults && !compact && (
                    <span className="text-[11px] text-slate-400 font-sans">
                      ({(option.votes ?? 0).toLocaleString('en-US')} votes)
                    </span>
                  )}
                  {isUserPick && (
                    <CheckCircle2 className="w-4 h-4 text-[#0055a2] shrink-0" />
                  )}
                </div>
              </div>
            </label>
          );
        })}
      </fieldset>

      {error && <p role="alert" className="mt-3 text-xs text-rose-700">{error}</p>}

      {/* Footer action bar */}
      <div className="mt-3 pt-2.5 flex items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-100">
        <div className="flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#0055a2]" />
          <span className="font-bold text-slate-800">{(poll.totalVotes ?? 0).toLocaleString('en-US')}</span>
          <span>{poll.totalVotes === 1 ? 'Spartan voted' : 'Spartans voted'}</span>
        </div>

        <div className="flex items-center gap-2">
          {!isClosed && (!hasVoted || selectedOptionId !== poll.userVotedOptionId) && selectedOptionId && (
            <button
              type="button"
              onClick={handleCastVote}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#0055a2] to-[#006bd1] hover:from-[#004585] hover:to-[#0055a2] text-white font-bold text-xs uppercase tracking-wider shadow-xs transition-all active:scale-95 disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Saving…' : hasVoted ? 'Change Vote' : 'Cast Vote'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          {isClosed ? <span className="font-semibold text-slate-600">Voting closed</span> : hasVoted && selectedOptionId === poll.userVotedOptionId && (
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
