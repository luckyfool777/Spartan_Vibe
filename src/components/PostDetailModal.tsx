import React, { useState } from 'react';
import { Post, Comment } from '../types';
import { useApp } from '../context/AppContext';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';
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
  const { voteComment, addComment } = useApp();
  const [isReplying, setIsReplying] = useState(false);
  const [replyText, setReplyText] = useState('');

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    addComment(postId, comment.id, replyText);
    setReplyText('');
    setIsReplying(false);
  };

  const totalGlory = (comment?.upvotes ?? 0) - (comment?.downvotes ?? 0);
  const commentAuthor = comment?.author?.username || 'Spartan';

  return (
    <div className={`relative ${depth > 0 ? 'ml-3 pl-2.5 border-l-2 border-blue-200' : ''} my-2.5`}>
      <div className="flex items-start gap-2">
        <UserAvatar name={commentAuthor} size="sm" />

        <div className="flex-1 min-w-0">
          {/* Comment Author Header */}
          <div className="flex items-center gap-1.5 text-xs mb-0.5">
            <span className="font-bold text-slate-800 text-[11px] capitalize">
              {commentAuthor}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-[10px] text-slate-400">{comment?.createdAt || 'Just now'}</span>
          </div>

          {/* Comment Content */}
          <div className="text-xs text-slate-700 whitespace-pre-line leading-relaxed mb-1">
            {comment.content}
          </div>

          {/* Vote & Reply Buttons */}
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <div className="flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.2 rounded-full border border-slate-200">
              <button
                onClick={() => voteComment(postId, comment.id, 1)}
                className={`p-0.5 ${comment.userVote === 1 ? 'text-[#0055a2]' : 'text-slate-400 hover:text-[#0055a2]'}`}
              >
                <ArrowBigUp className={`w-3.5 h-3.5 ${comment.userVote === 1 ? 'fill-[#0055a2]' : ''}`} />
              </button>
              <span className="text-[10px] font-bold text-slate-700 font-mono">
                {totalGlory}
              </span>
              <button
                onClick={() => voteComment(postId, comment.id, -1)}
                className={`p-0.5 ${comment.userVote === -1 ? 'text-rose-500' : 'text-slate-400 hover:text-rose-500'}`}
              >
                <ArrowBigDown className={`w-3.5 h-3.5 ${comment.userVote === -1 ? 'fill-rose-500' : ''}`} />
              </button>
            </div>

            <button
              onClick={() => setIsReplying(!isReplying)}
              className="text-[10px] font-bold text-[#0055a2] hover:underline flex items-center gap-0.5"
            >
              <CornerDownRight className="w-3 h-3" />
              <span>Reply</span>
            </button>
          </div>

          {/* Inline Reply Form */}
          {isReplying && (
            <form onSubmit={handleSendReply} className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a reply..."
                className="flex-1 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0055a2]"
              />
              <button
                type="submit"
                disabled={!replyText.trim()}
                className="px-3 py-1.5 rounded-full bg-[#0055a2] text-white font-bold text-xs disabled:opacity-40"
              >
                Send
              </button>
            </form>
          )}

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
  const { selectedPost, setSelectedPost, addComment, user } = useApp();
  const [commentText, setCommentText] = useState('');

  if (!selectedPost) return null;

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(selectedPost.id, null, commentText);
    setCommentText('');
  };

  const comments = selectedPost.comments || [];

  return (
    <div className="fixed inset-0 z-50 bg-[#f4f7fb] flex flex-col animate-in fade-in duration-150">
      {/* Sticky Mobile Header */}
      <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200 h-14 px-3 flex items-center justify-between">
        <button
          onClick={() => setSelectedPost(null)}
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
      <div className="flex-1 overflow-y-auto p-3 pb-24 max-w-md mx-auto w-full space-y-3.5">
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
        <form onSubmit={handleSendComment} className="max-w-md mx-auto flex items-center gap-2">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Add a comment as Spartan..."
            className="flex-1 px-4 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#0055a2]"
          />
          <button
            type="submit"
            disabled={!commentText.trim()}
            className="w-9 h-9 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white flex items-center justify-center disabled:opacity-40 shadow-xs active:scale-95 transition-transform shrink-0"
            aria-label="Send comment"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
