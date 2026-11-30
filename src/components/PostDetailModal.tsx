import React, { useEffect, useState } from 'react';
import { Comment } from '../types';
import { useApp } from '../context/AppContext';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';
import { relativeTime } from '../lib/format';
import { navigate } from '../lib/navigation';
import { ReportForm } from './ReportForm';
import { ConfirmDialog } from './ConfirmDialog';
import { EnglishForm } from './EnglishForm';
import {
  ChevronLeft,
  X,
  Send,
  ArrowBigUp,
  ArrowBigDown,
  CornerDownRight,
  MessageSquare
} from 'lucide-react';

interface CommentItemProps {
  comment: Comment;
  postId: string;
  depth?: number;
}

const CommentItem: React.FC<CommentItemProps> = ({ comment, postId, depth = 0 }) => {
  const { voteComment, addComment, editComment, deleteComment, user, isAuthenticated } = useApp();
  const [isReplying, setIsReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const [editText, setEditText] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isAuthor = user.username === comment.author.username;

  const handleEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editText?.trim() || isSending) return;
    setIsSending(true);
    setError('');
    try {
      if (await editComment(postId, comment.id, editText.trim())) setEditText(null);
      else setError('Your edit could not be saved.');
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async () => {
    if (isSending) return;
    setIsSending(true);
    setError('');
    try {
      if (!(await deleteComment(postId, comment.id))) setError('The comment could not be deleted.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || isSending) return;
    setIsSending(true);
    setError('');
    try {
      if (await addComment(postId, comment.id, replyText.trim())) {
        setReplyText('');
        setIsReplying(false);
      } else {
        setError('Reply was not saved. Please try again.');
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save reply.');
    } finally {
      setIsSending(false);
    }
  };

  const totalGlory = (comment?.upvotes ?? 0) - (comment?.downvotes ?? 0);
  const commentAuthor = comment.author.displayName || comment.author.username || 'Spartan';

  return (
    <div className={`relative ${depth > 0 ? 'ml-3 pl-2.5 border-l-2 border-blue-200' : ''} my-2.5`}>
      <div className="flex items-start gap-2">
        <UserAvatar name={commentAuthor} avatar={comment.author.avatar} size="sm" />

        <div className="flex-1 min-w-0">
          {/* Comment Author Header */}
          <div className="flex items-center gap-1.5 text-xs mb-0.5">
            <span className="font-bold text-slate-800 text-[11px] capitalize">
              {commentAuthor}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-[10px] text-slate-400">{relativeTime(comment.createdAt)}</span>
          </div>

          {/* Comment Content */}
          <div className="text-xs text-slate-700 whitespace-pre-line break-words [overflow-wrap:anywhere] leading-relaxed mb-1">
            {comment.content}
          </div>

          {/* Vote & Reply Buttons */}
          {isAuthenticated && <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
            <div className="flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.2 rounded-full border border-slate-200">
              <button
                onClick={() => voteComment(postId, comment.id, 1)}
                aria-label={`Upvote comment by ${commentAuthor}`}
                className={`p-0.5 ${comment.userVote === 1 ? 'text-[#0055a2]' : 'text-slate-400 hover:text-[#0055a2]'}`}
              >
                <ArrowBigUp className={`w-3.5 h-3.5 ${comment.userVote === 1 ? 'fill-[#0055a2]' : ''}`} />
              </button>
              <span className="text-[10px] font-bold text-slate-700 font-mono">
                {totalGlory}
              </span>
              <button
                onClick={() => voteComment(postId, comment.id, -1)}
                aria-label={`Downvote comment by ${commentAuthor}`}
                className={`p-0.5 ${comment.userVote === -1 ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'}`}
              >
                <ArrowBigDown className={`w-3.5 h-3.5 ${comment.userVote === -1 ? 'fill-rose-500' : ''}`} />
              </button>
            </div>

            {depth === 0 && <button
              disabled={isSending}
              onClick={() => setIsReplying(!isReplying)}
              className="text-[10px] font-bold text-[#0055a2] hover:underline flex items-center gap-0.5"
            >
              <CornerDownRight className="w-3 h-3" />
              <span>Reply</span>
            </button>}
            {isAuthor && <>
              <button type="button" disabled={isSending} onClick={() => { setEditText(comment.content); setIsReplying(false); setError(''); }} className="font-semibold text-[#0055a2]">Edit</button>
              <button type="button" disabled={isSending} onClick={() => setConfirmDelete(true)} className="font-semibold text-rose-700">Delete</button>
            </>}
            <button type="button" onClick={() => setReportOpen(open => !open)} className="text-xs text-slate-600" aria-label={'Report comment by ' + commentAuthor}>Report</button>
          </div>}
          {isAuthenticated && reportOpen && <ReportForm postId={postId} commentId={comment.id} onClose={() => setReportOpen(false)} />}
          {confirmDelete && <ConfirmDialog title={depth === 0 ? 'Delete this comment?' : 'Delete this reply?'} action={depth === 0 ? 'Delete comment' : 'Delete reply'}
            message={depth === 0 ? 'This permanently deletes the comment and any replies.' : 'This permanently deletes the reply.'}
            onCancel={() => setConfirmDelete(false)} onConfirm={() => { setConfirmDelete(false); void handleDelete(); }} />}

          {editText !== null && (
            <EnglishForm onSubmit={handleEdit} className="mt-2 space-y-2">
              <textarea required maxLength={2000} aria-label="Edit comment" disabled={isSending} value={editText} onChange={event => setEditText(event.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs" />
              <button type="submit" disabled={isSending || !editText.trim()} className="mr-3 rounded-lg bg-[#0055a2] px-3 py-1.5 text-xs text-white disabled:opacity-50">{isSending ? 'Saving…' : 'Save edit'}</button>
              <button type="button" disabled={isSending} onClick={() => { setEditText(null); setError(''); }} className="text-xs">Cancel</button>
            </EnglishForm>
          )}
          {/* Inline Reply Form */}
          {isReplying && (
            <EnglishForm onSubmit={handleSendReply} className="mt-2 flex flex-wrap items-center gap-1.5">
              <input
                type="text"
                required
                maxLength={2000}
                aria-label={`Reply to ${commentAuthor}`}
                disabled={isSending}
                autoFocus
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                className="min-w-0 flex-1 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0055a2]"
              />
              <button
                type="submit"
                disabled={!replyText.trim() || isSending}
                className="px-3 py-1.5 rounded-full bg-[#0055a2] text-white font-bold text-xs disabled:opacity-40"
              >
                {isSending ? 'Saving…' : 'Send'}
              </button>
            </EnglishForm>
          )}
          {error && <p role="alert" className="mt-2 text-xs text-rose-700">{error}</p>}

          {/* Nested Replies */}
          {comment.replies && comment.replies.length > 0 && (
            <div className="mt-1">
              {comment.replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  postId={postId}
                  depth={depth + 1}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const PostDetailModal: React.FC = () => {
  const { selectedPost, setSelectedPost, addComment, user, isAuthenticated, isShowcase } = useApp();
  const [commentText, setCommentText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setCommentText('');
    setError('');
  }, [selectedPost?.id, user.username]);

  if (!selectedPost) return null;

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || isSending) return;
    setIsSending(true);
    setError('');
    try {
      if (await addComment(selectedPost.id, null, commentText.trim())) {
        setCommentText('');
      } else {
        setError('Comment was not saved. Please try again.');
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save comment.');
    } finally {
      setIsSending(false);
    }
  };

  const comments = selectedPost.comments || [];

  return (
    <div role="dialog" aria-modal="true" aria-label="Post details" className="fixed inset-0 z-50 bg-[#f4f7fb] flex flex-col animate-in fade-in duration-150">
      {/* Sticky Mobile Header */}
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200 h-14 px-3 flex items-center justify-between">
        <button
          onClick={() => setSelectedPost(null)}
          aria-label="Close post details"
          className="flex items-center gap-1 text-xs font-bold text-[#0055a2] p-1"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>Back</span>
        </button>

        <span className="text-xs font-bold text-slate-800 truncate max-w-[200px]">
          {selectedPost.phalanxName}
        </span>

        <button
          onClick={() => setSelectedPost(null)}
          className="p-1 text-slate-400 hover:text-slate-600"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Scrollable Post & Comments Content */}
      <div className="flex-1 overflow-y-auto p-3 pb-24 max-w-2xl mx-auto w-full space-y-3.5">
        {/* Post Card */}
        <PostCard post={selectedPost} isDetailed={true} />

        {/* Comments Section */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200/90 shadow-2xs space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800 border-b border-slate-100 pb-2">
            <span className="flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#0055a2]" />
              <span>Comments ({selectedPost.commentCount})</span>
            </span>
            <span className="text-[11px] text-[#e5a823] font-bold">Active Discussion</span>
          </div>

          {comments.length > 0 ? (
            <div className="space-y-1">
              {comments.map((comment) => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  postId={selectedPost.id}
                  depth={0}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-slate-400 text-xs">
              No comments yet. Start the conversation!
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom Comment Bar (Phone Friendly) */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-white/95 backdrop-blur-md border-t border-slate-200 p-2.5 shadow-lg">
        {error && <p role="alert" className="max-w-2xl mx-auto mb-2 text-xs text-rose-700">{error}</p>}
        {isAuthenticated ? <EnglishForm onSubmit={handleSendComment} className="max-w-2xl mx-auto flex flex-wrap items-center gap-2">
          <input
            type="text"
            required
            maxLength={2000}
            disabled={isSending}
            aria-label="Add a comment"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={`Comment as ${user.displayName}…`}
            className="min-w-0 flex-1 px-4 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0055a2]"
          />
          <button
            type="submit"
            disabled={!commentText.trim() || isSending}
            className="w-9 h-9 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white flex items-center justify-center disabled:opacity-40 shadow-xs active:scale-95 transition-transform shrink-0"
            aria-label={isSending ? 'Saving comment' : 'Send comment'}
          >
            <Send className="w-4 h-4" />
          </button>
        </EnglishForm> : isShowcase ? <p className="py-2 text-center text-xs text-slate-600">Sample content · Read-only showcase</p> : <div className="text-center">
          <button onClick={() => navigate({ view: 'login', post: selectedPost.id })} className="rounded-full bg-[#0055a2] px-4 py-2 text-xs font-bold text-white">Sign in to participate</button>
        </div>}
      </div>
    </div>
  );
};
