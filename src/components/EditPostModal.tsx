import { useState, type FormEvent } from 'react';
import type { Post } from '../types';
import { useApp } from '../context/AppContext';
import { ImagePicker, useImageDraft } from './ImagePicker';
import { EnglishForm } from './EnglishForm';

export function EditPostModal({ post }: { post: Post }) {
  const { phalanxes, closeEditPost, editPost } = useApp();
  const [title, setTitle] = useState(post.title);
  const [category, setCategory] = useState(post.phalanxId);
  const [content, setContent] = useState(post.content);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const image = useImageDraft(post.mediaUrl);
  const fieldsLocked = Boolean(post.poll || post.rating);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError('');
    if (!title.trim() || (post.type === 'text' && !content.trim())) {
      setError('Enter a title and description.');
      return;
    }
    setPending(true);
    try {
      const mediaUrl = await image.saveImage();
      const saved = await editPost(post.id, {
        content: content.trim(),
        mediaUrl: mediaUrl === (post.mediaUrl || null) ? undefined : mediaUrl,
        ...(!fieldsLocked ? { title: title.trim(), phalanxId: category } : {}),
      });
      if (saved) closeEditPost();
      else setError('The post could not be saved. Your edits are still here.');
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  const field = 'mt-1 block w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm';

  return <div role="dialog" aria-modal="true" aria-labelledby="edit-post-heading" className="fixed inset-0 z-[60] flex flex-col bg-[#f4f7fb]"
    onKeyDown={event => {
      if (event.key === 'Escape' && !pending) {
        event.stopPropagation();
        closeEditPost();
      }
    }}>
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-14 max-w-2xl items-center justify-between gap-3 px-4">
        <button type="button" disabled={pending} onClick={closeEditPost} className="text-xs font-semibold text-slate-600">Cancel</button>
        <h2 id="edit-post-heading" className="text-sm font-bold text-[#0055a2]">Edit post</h2>
        <button type="submit" form="edit-post-form" disabled={pending} className="rounded-full bg-[#0055a2] px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50">{pending ? 'Saving…' : 'Save changes'}</button>
      </div>
    </header>
    <EnglishForm id="edit-post-form" onSubmit={save} className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto p-4">
      <fieldset disabled={pending} className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
        <label className="block text-xs font-semibold">Post title
          <input autoFocus={!fieldsLocked} required maxLength={160} readOnly={fieldsLocked} value={title} onChange={event => setTitle(event.target.value)} className={field} />
        </label>
        {fieldsLocked ? <p className="text-xs text-slate-600">
          {post.poll ? 'The title, category, question, choices, and deadline are fixed after publication.' : 'The title, category, and rating subject are fixed after publication.'}
        </p> : <label className="block text-xs font-semibold">Category
          <select aria-label="Category" value={category} onChange={event => setCategory(event.target.value)} className={field}>
            {phalanxes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>}
        <label className="block text-xs font-semibold">Post details
          <textarea autoFocus={fieldsLocked} value={content} onChange={event => setContent(event.target.value)} required={post.type === 'text'} rows={6} maxLength={10000} className={field} />
        </label>
        <ImagePicker label="Attach an image (optional)" draft={image} />
      </fieldset>
    </EnglishForm>
  </div>;
}
