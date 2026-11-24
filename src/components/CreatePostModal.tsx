import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { PostType } from '../types';
import {
  FileText,
  BarChart2,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';

export const CreatePostModal: React.FC = () => {
  const {
    isCreatePostOpen,
    closeCreatePost,
    initialCreateType,
    phalanxes,
    ratingSubjects,
    activePhalanxId,
    createPost,
    showToast,
  } = useApp();

  const [postType, setPostType] = useState<PostType>('text');
  const [selectedPhalanxId, setSelectedPhalanxId] = useState<string>(
    activePhalanxId || phalanxes[0]?.id || 'sjsu_campus'
  );
  const [title, setTitle] = useState('');
  const [ratingSubjectId, setRatingSubjectId] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>([
    '',
    '',
  ]);
  const [pollDurationDays, setPollDurationDays] = useState(3);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const isBattle = postType === 'battle';
  const isBallot = postType === 'poll' || isBattle;
  const matchingSubjects = ratingSubjects.filter(subject => subject.categoryId === selectedPhalanxId);

  useEffect(() => {
    if (isCreatePostOpen) {
      setPostType(initialCreateType);
      setSelectedPhalanxId(activePhalanxId || phalanxes[0]?.id || 'sjsu_campus');
    }
  }, [isCreatePostOpen, initialCreateType]);

  if (!isCreatePostOpen) return null;

  const discardForm = () => {
    setTitle('');
    setRatingSubjectId('');
    setPollQuestion('');
    setContent('');
    setMediaUrl('');
    setPollOptions(['', '']);
    setPollDurationDays(3);
    setError('');
    closeCreatePost();
  };

  const handleAddPollOption = () => {
    if (pollOptions.length >= 6) {
      showToast('Limit Reached', 'Up to 6 choices allowed.', 'info');
      return;
    }
    setPollOptions([...pollOptions, '']);
  };

  const handleUpdatePollOption = (index: number, value: string) => {
    const updated = [...pollOptions];
    updated[index] = value;
    setPollOptions(updated);
  };

  const handleRemovePollOption = (index: number) => {
    if (pollOptions.length <= 2) return;
    setPollOptions(pollOptions.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!title.trim()) {
      setError('Please provide a title.');
      return;
    }

    if (postType === 'text' && !content.trim()) {
      setError('Please provide a description for your discussion.');
      return;
    }
    if (postType === 'rating' && !matchingSubjects.some(subject => subject.id === ratingSubjectId)) {
      setError('Choose a rating subject from this category.');
      return;
    }
    if (isBallot) {
      if (!pollQuestion.trim()) {
        setError('Please provide a question.');
        return;
      }
      const clean = pollOptions.map(option => option.trim());
      if (clean.length < 2 || clean.length > (isBattle ? 2 : 6) || clean.some(option => !option)) {
        setError(isBattle ? 'Provide two choices.' : 'Provide 2–6 choices and fill in every choice.');
        return;
      }
      if (new Set(clean.map(option => option.toLowerCase())).size !== clean.length) {
        setError('Each choice must be different.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const saved = await createPost({
        title: title.trim(),
        content: content.trim(),
        type: postType,
        phalanxId: selectedPhalanxId,
        mediaUrl: postType === 'image' ? mediaUrl.trim() : undefined,
        pollQuestion: isBallot ? pollQuestion.trim() : undefined,
        pollOptions: isBallot ? pollOptions.map(option => option.trim()) : undefined,
        pollDurationDays: isBallot ? pollDurationDays : undefined,
        ratingSubjectId: postType === 'rating' ? ratingSubjectId : undefined,
      });
      if (!saved) {
        setError('Your post was not published. Your draft is still here; please try again.');
        return;
      }
      discardForm();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to publish. Your draft has been kept.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="create-post-heading" className="fixed inset-0 z-50 bg-[#f4f7fb] flex flex-col animate-in fade-in duration-150">
      {/* Top Mobile Bar */}
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200 h-14 px-4 flex items-center justify-between">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={discardForm}
          className="text-xs font-bold text-slate-500 hover:text-slate-800"
        >
          Cancel
        </button>

        <span id="create-post-heading" className="font-spartan font-bold text-sm text-[#0055a2]">
          New SJSU Post
        </span>

        <button
          type="submit"
          form="create-post-form"
          disabled={isSubmitting}
          className="px-4 py-1.5 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white font-bold text-xs shadow-xs disabled:opacity-50"
        >
          {isSubmitting ? 'Publishing…' : 'Publish'}
        </button>
      </header>

      {/* Form Content */}
      <form id="create-post-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 max-w-2xl mx-auto w-full">
        <fieldset disabled={isSubmitting} className="space-y-4">
        {error && <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</p>}
        {/* Sub-vibe Picker */}
        <div>
          <label htmlFor="post-category" className="block text-[11px] font-bold uppercase tracking-wider text-[#0055a2] mb-1">
            Category
          </label>
          <select
            id="post-category"
            required
            value={selectedPhalanxId}
            onChange={(e) => { setSelectedPhalanxId(e.target.value); setRatingSubjectId(''); }}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#0055a2]"
          >
            {phalanxes.map(ph => (
              <option key={ph.id} value={ph.id}>
                {ph.icon} {ph.name}
              </option>
            ))}
          </select>
        </div>

        {/* Post Type Selector Tabs */}
        <div className="flex flex-wrap rounded-xl bg-slate-100 p-1 border border-slate-200">
          <button
            type="button"
            onClick={() => setPostType('text')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all ${
              postType === 'text' ? 'bg-white text-[#0055a2] shadow-xs' : 'text-slate-600'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Discussion</span>
          </button>

          <button
            type="button"
            onClick={() => setPostType('poll')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all ${
              postType === 'poll' ? 'bg-white text-[#0055a2] shadow-xs' : 'text-slate-600'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>Poll</span>
          </button>

          <button type="button" onClick={() => {
            setPollOptions(options => options.slice(0, 2));
            setPostType('battle');
          }} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors ${isBattle ? 'bg-white text-[#0055a2] shadow-xs' : 'text-slate-600'}`}>
            Battle
          </button>
          <button
            type="button"
            onClick={() => {
              setPostType('rating');
              if (!matchingSubjects.length && ratingSubjects.length) {
                setSelectedPhalanxId(ratingSubjects[0].categoryId);
                setRatingSubjectId('');
              }
            }}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg ${postType === 'rating' ? 'bg-white text-[#0055a2] shadow-xs' : 'text-slate-600'}`}
          >
            Rating
          </button>
          <button
            type="button"
            onClick={() => setPostType('image')}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg flex items-center justify-center gap-1 transition-all ${
              postType === 'image' ? 'bg-white text-[#0055a2] shadow-xs' : 'text-slate-600'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Photo</span>
          </button>
        </div>

        {/* Title input */}
        <input
          type="text"
          aria-label="Post title"
          maxLength={160}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title of your post..."
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0055a2]"
          required
        />

        {postType === 'rating' && <label className="block text-xs font-semibold text-slate-700">
          Rating subject
          <select aria-label="Rating subject" required value={ratingSubjectId} onChange={event => setRatingSubjectId(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
            <option value="">Choose a subject</option>
            {matchingSubjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name}</option>)}
          </select>
          <span className="mt-1 block font-normal text-slate-600">{matchingSubjects.length
            ? 'Each subject has one shared 1–5 score across topics.'
            : 'No rating subjects in this category. Try Parking or Dining & Housing.'}</span>
        </label>}

        {/* Poll Options */}
        {isBallot && (
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              {isBattle ? 'Battle question' : 'Poll question'}
              <input
                type="text"
                required
                maxLength={160}
                value={pollQuestion}
                onChange={event => setPollQuestion(event.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0055a2]">
              {isBattle ? 'Battle choices (2)' : 'Poll choices (2–6)'}
            </span>
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  maxLength={120}
                  aria-label={`Choice ${idx + 1}`}
                  value={opt}
                  onChange={(e) => handleUpdatePollOption(idx, e.target.value)}
                  placeholder={`Choice ${idx + 1}`}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0055a2]"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove choice ${idx + 1}`}
                    onClick={() => handleRemovePollOption(idx)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}

            {!isBattle && pollOptions.length < 6 && (
              <button
                type="button"
                onClick={handleAddPollOption}
                className="w-full py-1.5 rounded-lg border border-dashed border-blue-300 text-xs font-bold text-[#0055a2] hover:bg-blue-50 flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Choice</span>
              </button>
            )}
            <div className="pt-2">
              <label htmlFor="poll-duration" className="block text-xs font-semibold text-slate-700 mb-1">Voting closes after</label>
              <select id="poll-duration" value={pollDurationDays} onChange={event => setPollDurationDays(Number(event.target.value))} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs">
                <option value={1}>1 day</option>
                <option value={3}>3 days</option>
                <option value={7}>7 days</option>
              </select>
            </div>
          </div>
        )}

        {/* Image Input */}
        {postType === 'image' && (
          <div className="space-y-2">
            <input
              type="url"
              required
              maxLength={2000}
              pattern="https?://.+"
              aria-label="Image URL"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="Paste image URL..."
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0055a2]"
            />
            <p className="text-[11px] text-slate-500">Use an http or https image link. File uploads will be added later.</p>
          </div>
        )}

        {/* Body content */}
        <textarea
          rows={5}
          required={postType === 'text'}
          aria-label="Post details"
          maxLength={10000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Details or thoughts..."
          className="w-full p-3.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0055a2] resize-none"
        />
        </fieldset>
      </form>
    </div>
  );
};
