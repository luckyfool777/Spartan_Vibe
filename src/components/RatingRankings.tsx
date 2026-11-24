import { useApp } from '../context/AppContext';
import { navigate, params } from '../lib/navigation';

export function RatingRankings() {
  const { ratingSubjects, phalanxes } = useApp();
  const categories = phalanxes.filter(category => ratingSubjects.some(subject => subject.categoryId === category.id));
  const requested = params().get('rankCategory');
  const categoryId = categories.find(category => category.id === requested)?.id ?? categories[0]?.id;
  const ranked = ratingSubjects.filter(subject => subject.categoryId === categoryId && subject.ratingCount > 0);

  return <section className="mb-24 space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
    <button onClick={() => navigate({ tab: 'feed' })} className="text-xs font-semibold text-[#0055a2] underline">Back to feed</button>
    <h2 className="font-spartan text-base font-bold text-[#0055a2]">Rating rankings</h2>
    <p className="text-xs text-slate-600">Ranked by average score out of 5, then by number of ratings.</p>
    {categories.length > 0 && <label className="block text-xs font-semibold">
      Ranking category
      <select aria-label="Ranking category" value={categoryId} onChange={event => navigate({ rankCategory: event.target.value })} className="ml-2 rounded-lg border border-slate-200 p-2">
        {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select>
    </label>}
    {ranked.length === 0 ? <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">No rated subjects in this category yet.</p> : <ol className="divide-y divide-slate-100">
      {ranked.map((subject, index) => <li key={subject.id} className="flex items-center justify-between gap-3 py-3">
        <div>
          <p className="text-sm font-bold">{index + 1}. {subject.name}</p>
          <p className="text-xs text-slate-600">{subject.average?.toFixed(2)}/5 · {subject.ratingCount} {subject.ratingCount === 1 ? 'rating' : 'ratings'}</p>
        </div>
        <button
          className="shrink-0 text-xs font-semibold text-[#0055a2] underline"
          onClick={() => navigate({ tab: 'feed', category: subject.categoryId, type: 'rating', subject: subject.id, post: null, q: null })}>
          View topics
        </button>
      </li>)}
    </ol>}
  </section>;
}
