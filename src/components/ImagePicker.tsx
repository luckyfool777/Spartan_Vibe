import { useEffect, useId, useRef, useState } from 'react';
import { api } from '../api';

const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export function useImageDraft(initialUrl: string | null = null) {
  const [url, setUrl] = useState(initialUrl);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState('');
  const uploaded = useRef<{ file: File; url: string } | null>(null);

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  function reset(nextUrl: string | null = null) {
    setUrl(nextUrl);
    setFile(null);
    setError('');
    uploaded.current = null;
  }

  function choose(nextFile: File) {
    if (!ACCEPTED.includes(nextFile.type) || nextFile.size === 0 || nextFile.size > MAX_BYTES) {
      setError('Choose a PNG, JPEG, or WebP image up to 5 MiB.');
      return;
    }
    setError('');
    setFile(nextFile);
    uploaded.current = null;
  }

  async function saveImage() {
    if (error) throw new Error(error);
    if (!file) return url;
    if (uploaded.current?.file === file) return uploaded.current.url;
    const result = await api.uploadImage(file);
    uploaded.current = { file, url: result.url };
    return result.url;
  }

  return { preview: file ? preview : url, error, choose, reset, saveImage };
}

export function ImagePicker({ label, draft }: { label: string; draft: ReturnType<typeof useImageDraft> }) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  return <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
    <label htmlFor={inputId} className="block text-xs font-semibold">{label}</label>
    <input
      ref={input}
      id={inputId}
      type="file"
      accept={ACCEPTED.join(',')}
      onChange={event => {
        const file = event.currentTarget.files?.[0];
        if (file) draft.choose(file);
        event.currentTarget.value = '';
      }}
      tabIndex={-1}
      className="sr-only"
    />
    <button type="button" onClick={() => input.current?.click()} className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-[#0055a2]">Choose image</button>
    <p className="text-xs text-slate-500">PNG, JPEG, or WebP up to 5 MiB.</p>
    {draft.error && <p role="alert" className="text-xs text-rose-700">{draft.error}</p>}
    {draft.preview && <img className="max-h-36 max-w-full rounded-lg object-contain" src={draft.preview} alt="Image preview" />}
    {(draft.preview || draft.error) && <button type="button" onClick={() => draft.reset()} className="text-xs font-semibold text-[#0055a2] underline">Remove image</button>}
  </div>;
}
