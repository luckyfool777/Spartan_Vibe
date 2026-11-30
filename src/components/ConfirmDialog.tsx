import { useEffect, useId, useRef } from 'react';

interface Props {
  title: string;
  message: string;
  action: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ title, message, action, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return <dialog ref={ref} aria-labelledby={titleId} aria-describedby={messageId}
    onCancel={event => { event.preventDefault(); onCancel(); }} onClick={event => event.stopPropagation()}
    className="m-auto w-[calc(100%_-_2rem)] max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-slate-800 shadow-xl backdrop:bg-slate-900/45">
    <h2 id={titleId} className="text-base font-bold text-[#0055a2]">{title}</h2>
    <p id={messageId} className="text-sm text-slate-600">{message}</p>
    <div className="flex justify-end gap-2 pt-2">
      <button type="button" onClick={onCancel} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold">Cancel</button>
      <button type="button" onClick={onConfirm} className="rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white">{action}</button>
    </div>
  </dialog>;
}
