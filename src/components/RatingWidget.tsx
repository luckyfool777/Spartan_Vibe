import { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import type { TopicRating } from '../types';
import { EnglishForm } from './EnglishForm';

export function RatingSummary({ rating }: { rating: TopicRating }) {
  return <p className="text-xs text-slate-600" aria-live="polite">
    {rating.average === null ? 'No ratings yet' : `${rating.average.toFixed(2)}/5 · ${rating.ratingCount} ${rating.ratingCount === 1 ? 'rating' : 'ratings'}`}
  </p>;
}

export function RatingWidget({ postId, rating }: { postId: string; rating: TopicRating }) {
  const { ratePost, isAuthenticated } = useApp();
  const [draft, setDraft] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const score = draft ?? rating.userScore;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (score === null || pending) return;
    setPending(true);
    try {
      if (await ratePost(postId, score)) setDraft(null);
    } finally {
      setPending(false);
    }
  }

  return <section className="my-3 space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
    <h3 className="text-sm font-semibold">{rating.name}</h3>
    <RatingSummary rating={rating} />
    {rating.userScore !== null && <p className="text-xs font-semibold text-[#0055a2]">Your rating: {rating.userScore}/5</p>}
    {isAuthenticated && <EnglishForm onSubmit={submit} className="space-y-2">
      <label className="block text-xs font-semibold">
        Rate this subject
        <select aria-label="Rate this subject" value={score ?? ''} onChange={event => setDraft(Number(event.target.value))} disabled={pending} className="mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2">
          <option value="" disabled>Choose a rating</option>
          <option value={1}>1 — Very poor</option>
          <option value={2}>2 — Poor</option>
          <option value={3}>3 — Fair</option>
          <option value={4}>4 — Good</option>
          <option value={5}>5 — Excellent</option>
        </select>
      </label>
      <button type="submit" disabled={pending || score === null || score === rating.userScore} className="rounded-full bg-[#0055a2] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">
        {pending ? 'Saving…' : 'Save rating'}
      </button>
    </EnglishForm>}
  </section>;
}
