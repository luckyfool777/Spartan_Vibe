import { useEffect, useState } from 'react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { relativeTime } from '../lib/format';
import { navigate } from '../lib/navigation';
import type { ModerationReport } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

function QueueItem({ report, onReviewed }: { report: ModerationReport; onReviewed: (id: string) => void }) {
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmHide, setConfirmHide] = useState(false);

  async function review(decision: 'dismiss' | 'hide') {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      await api.reviewReport(report.id, decision, note);
      onReviewed(report.id);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return <article className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
    <div className="flex flex-wrap justify-between gap-2">
      <h3 className="text-sm font-bold text-slate-900">{report.commentId ? 'Comment' : 'Topic'} · {report.reason}</h3>
      <span className="text-xs capitalize text-slate-600">{report.status}</span>
    </div>
    <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{report.excerpt}</p>
    {report.details && <p className="whitespace-pre-wrap break-words text-sm text-slate-600">{report.details}</p>}
    <p className="break-words text-xs text-slate-500">Reported by {report.reporterName} · {relativeTime(report.createdAt)}</p>
    {report.status === 'pending' ? <>
      <button onClick={() => navigate({ post: report.postId })} className="text-xs font-semibold text-[#0055a2] underline">
        Open topic
      </button>
      <label className="block text-xs font-semibold">Private review note
        <textarea maxLength={1000} disabled={saving} value={note} onChange={event => setNote(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 p-2" />
      </label>
      {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => void review('dismiss')} disabled={saving} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50">Dismiss report</button>
        <button onClick={() => setConfirmHide(true)} disabled={saving} className="rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Hide content'}</button>
      </div>
      {confirmHide && <ConfirmDialog title="Hide reported content?" action="Hide content"
        message={report.commentId ? 'This hides the comment and any replies.' : 'This hides the topic from browsing and direct links.'}
        onCancel={() => setConfirmHide(false)} onConfirm={() => { setConfirmHide(false); void review('hide'); }} />}
    </> : <>
      <p className="text-xs text-slate-500">Reviewed by {report.reviewerName || 'Moderator'}{report.reviewedAt ? ' · ' + relativeTime(report.reviewedAt) : ''}</p>
      {report.note && <p className="whitespace-pre-wrap break-words text-xs text-slate-600">Private note: {report.note}</p>}
    </>}
  </article>;
}

export function ModerationTab() {
  const { refresh, showToast } = useApp();
  const [status, setStatus] = useState<'pending' | 'resolved'>('pending');
  const [reports, setReports] = useState<ModerationReport[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setReports(null);
    setError('');
    void api.reportQueue(status).then(result => {
      if (active) setReports(result.reports);
    }).catch(error => {
      if (active) setError(error.message);
    });
    return () => { active = false; };
  }, [status, attempt]);

  return <section className="space-y-3 pb-24">
    <button onClick={() => navigate({ tab: 'feed' })} className="text-xs font-semibold text-[#0055a2] underline">Back to feed</button>
    <h2 className="text-lg font-bold text-[#0055a2]">Moderation queue</h2>
    <div className="flex flex-wrap gap-2">
      <button onClick={() => setStatus('pending')} aria-pressed={status === 'pending'} className="rounded-lg border bg-white px-3 py-2 text-sm aria-pressed:bg-blue-100">Open reports</button>
      <button onClick={() => setStatus('resolved')} aria-pressed={status === 'resolved'} className="rounded-lg border bg-white px-3 py-2 text-sm aria-pressed:bg-blue-100">Reviewed reports</button>
      <button onClick={() => setAttempt(value => value + 1)} className="rounded-lg border bg-white px-3 py-2 text-sm">Refresh queue</button>
    </div>
    {error ? <p role="alert" className="text-sm text-rose-700">{error}</p> : reports === null ? <p role="status" className="text-sm">Loading reports…</p>
      : reports.length === 0 ? <p className="rounded-xl bg-white p-4 text-sm">No {status === 'pending' ? 'open' : 'reviewed'} reports.</p>
      : reports.map(report => <QueueItem key={report.id} report={report} onReviewed={id => {
        setReports(current => current?.filter(report => report.id !== id) ?? null);
        showToast('Review saved', undefined, 'success');
        setAttempt(value => value + 1);
        void refresh();
      }} />)}
  </section>;
}
