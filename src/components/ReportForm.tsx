import { useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { EnglishForm } from './EnglishForm';

export function ReportForm({ postId, commentId, onClose }: { postId: string; commentId?: string; onClose: () => void }) {
  const { reportPost } = useApp();
  const [reason, setReason] = useState('Spam');
  const [details, setDetails] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      if (await reportPost(postId, reason, details, commentId)) onClose();
    } finally {
      setPending(false);
    }
  }

  return <EnglishForm aria-label={commentId ? 'Report comment form' : 'Report post form'} onClick={event => event.stopPropagation()} onSubmit={submit} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
    <label className="block text-xs font-bold">Report reason
      <select aria-label="Report reason" value={reason} onChange={event => setReason(event.target.value)} disabled={pending} className="mt-1 block w-full rounded-lg border border-slate-200 p-2">
        <option>Spam</option><option>Harassment</option><option>Inappropriate content</option><option>Other</option>
      </select>
    </label>
    <textarea aria-label="Report details" value={details} onChange={event => setDetails(event.target.value)} disabled={pending} maxLength={1000} placeholder="Additional details (optional)" className="w-full rounded-lg border border-slate-200 p-2 text-xs" />
    <div className="flex gap-3">
      <button type="submit" disabled={pending} className="rounded-full bg-[#0055a2] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50">{pending ? 'Sending…' : 'Submit report'}</button>
      <button type="button" disabled={pending} onClick={onClose} className="text-xs text-slate-600">Cancel</button>
    </div>
  </EnglishForm>;
}
