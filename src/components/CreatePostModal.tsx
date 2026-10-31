import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { PostType } from '../types';
import {
  X,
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
    activePhalanxId,
    createPost,
    showToast,
  } = useApp();

  const [postType, setPostType] = useState<PostType>('text');
  const [selectedPhalanxId, setSelectedPhalanxId] = useState<string>(
    activePhalanxId || phalanxes[0]?.id || 'sjsu_campus'
  );
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>([
    'Option 1',
    'Option 2',
  ]);

  useEffect(() => {
    if (isCreatePostOpen) {
      setPostType(initialCreateType);
      if (activePhalanxId) {
        setSelectedPhalanxId(activePhalanxId);
      }
    }
  }, [isCreatePostOpen, initialCreateType, activePhalanxId]);

  if (!isCreatePostOpen) return null;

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      showToast('Title Required', 'Please provide a title.', 'info');
      return;
    }

    if (postType === 'poll') {
      const clean = pollOptions.map(o => o.trim()).filter(Boolean);
      if (clean.length < 2) {
        showToast('Invalid Poll', 'Provide at least 2 options.', 'info');
        return;
      }
    }

    createPost({
      title: title.trim(),
      content: content.trim(),
      type: postType,
      phalanxId: selectedPhalanxId,
      mediaUrl: postType === 'image' ? mediaUrl.trim() : undefined,
      pollOptions: postType === 'poll' ? pollOptions.map(o => o.trim()).filter(Boolean) : undefined,
    });

    // Reset
    setTitle('');
    setContent('');
    setMediaUrl('');
    setPollOptions(['Option 1', 'Option 2']);
  };

  const presetImages = [
    { label: 'Tower Hall', url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=900&auto=format&fit=crop&q=80' },
    { label: 'MLK Library', url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=900&auto=format&fit=crop&q=80' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#f4f7fb] flex flex-col animate-in fade-in duration-150">
      {/* Top Mobile Bar */}
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200 h-14 px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={closeCreatePost}
          className="text-xs font-bold text-slate-500 hover:text-slate-800"
        >
          Cancel
        </button>

        <span className="font-spartan font-bold text-sm text-[#0055a2]">
          New SJSU Post
        </span>

        <button
          onClick={handleSubmit}
          className="px-4 py-1.5 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white font-bold text-xs shadow-xs"
        >
          Publish
        </button>
      </header>

      {/* Form Content */}
      <div className="flex-1 overflow-y-auto p-4 max-w-md mx-auto w-full space-y-4">
        {/* Sub-vibe Picker */}
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[#0055a2] mb-1">
            Topic
          </label>
          <select
            value={selectedPhalanxId}
            onChange={(e) => setSelectedPhalanxId(e.target.value)}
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
        <div className="flex rounded-xl bg-slate-100 p-1 border border-slate-200">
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
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={postType === 'poll' ? 'Ask a question for Spartans to vote...' : 'Title of your post...'}
          className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0055a2]"
          required
        />

        {/* Poll Options */}
        {postType === 'poll' && (
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0055a2]">
              Poll Choices (2 - 6)
            </span>
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  value={opt}
                  onChange={(e) => handleUpdatePollOption(idx, e.target.value)}
                  placeholder={`Choice ${idx + 1}`}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0055a2]"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => handleRemovePollOption(idx)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}

            {pollOptions.length < 6 && (
              <button
                type="button"
                onClick={handleAddPollOption}
                className="w-full py-1.5 rounded-lg border border-dashed border-blue-300 text-xs font-bold text-[#0055a2] hover:bg-blue-50 flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Choice</span>
              </button>
            )}
          </div>
        )}

        {/* Image Input */}
        {postType === 'image' && (
          <div className="space-y-2">
            <input
              type="url"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="Paste image URL..."
              className="w-full px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0055a2]"
            />
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400">Presets:</span>
              {presetImages.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setMediaUrl(p.url)}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#0055a2] border border-blue-200"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Body content */}
        <textarea
          rows={5}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Details or thoughts..."
          className="w-full p-3.5 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#0055a2] resize-none"
        />
      </div>
    </div>
  );
};
