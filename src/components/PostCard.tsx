import React from 'react';
import { Post } from '../types';
import { useApp } from '../context/AppContext';
import {
  MessageSquare,
  Share2,
  Bookmark,
  Pin,
  ExternalLink,
  Trash2,
  ArrowBigUp,
  ArrowBigDown
} from 'lucide-react';
import { PollWidget } from './PollWidget';
import { UserAvatar } from './UserAvatar';

interface PostCardProps {
  post: Post;
  isDetailed?: boolean;
}

export const PostCard: React.FC<PostCardProps> = ({ post, isDetailed = false }) => {
  const {
    votePost,
    setSelectedPost,
    setActivePhalanxId,
    toggleSavePost,
    openAwardModal,
    deletePost,
    user,
    showToast,
  } = useApp();

  const authorName = post?.author?.username || 'Spartan';
  const isAuthor = authorName.toLowerCase() === (user?.username || '').toLowerCase();
  const isSaved = (user?.savedPostIds || []).includes(post?.id);
  const totalGlory = (post?.upvotes ?? 0) - (post?.downvotes ?? 0);

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/#post-${post.id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl);
      showToast('Link Copied! 💙💛', 'Copied to clipboard.', 'info');
    } else {
      showToast('Post Ready', `Reference: #${post.id}`, 'info');
    }
  };

  const handlePhalanxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (post?.phalanxId) {
      setActivePhalanxId(post.phalanxId);
    }
  };

  const awards = post?.awards || { shield: 0, laurel: 0, spear: 0 };
  const hasAwards = (awards.shield ?? 0) > 0 || (awards.laurel ?? 0) > 0 || (awards.spear ?? 0) > 0;

  return (
    <article
      onClick={() => {
        if (!isDetailed) setSelectedPost(post);
      }}
      className={`rounded-2xl border transition-all duration-150 bg-white shadow-2xs overflow-hidden ${
        post?.pinned
          ? 'border-[#e5a823]/80 ring-1 ring-[#e5a823]/30'
          : 'border-slate-200/90 hover:border-[#0055a2]/40'
      } ${!isDetailed ? 'cursor-pointer active:bg-slate-50/50' : ''}`}
    >
      <div className="p-3.5 sm:p-4">
        {/* Author & Community Row */}
        <div className="flex items-center justify-between gap-2 mb-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <UserAvatar name={authorName} size="md" />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 leading-tight truncate">
                <button
                  onClick={handlePhalanxClick}
                  className="font-bold text-[#0055a2] hover:underline truncate"
                >
                  {post?.phalanxName || 's/SJSU_Campus'}
                </button>
                <span className="text-slate-300">•</span>
                <span className="text-slate-700 font-bold truncate text-[11px] capitalize">
                  {authorName}
                </span>
              </div>
              <span className="text-[10px] text-slate-400">{post?.createdAt || 'Just now'}</span>
            </div>
          </div>

          {post?.pinned && (
            <span className="shrink-0 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-[#e5a823]/20 text-[#996500] border border-[#e5a823]/40 flex items-center gap-1">
              <Pin className="w-2.5 h-2.5 fill-[#e5a823] text-[#e5a823]" />
              Spartan Pick
            </span>
          )}
        </div>

        {/* Awards Row (if any) */}
        {hasAwards && (
          <div className="flex items-center gap-1.5 mb-2">
            {(awards.shield ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.2 rounded-full bg-blue-50 border border-blue-200 text-[#0055a2] font-semibold">
                <span>🛡️</span>
                <span>{awards.shield}</span>
              </span>
            )}
            {(awards.laurel ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.2 rounded-full bg-amber-50 border border-amber-200 text-[#996500] font-semibold">
                <span>🏛️</span>
                <span>{awards.laurel}</span>
              </span>
            )}
            {(awards.spear ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.2 rounded-full bg-yellow-50 border border-yellow-200 text-yellow-800 font-semibold">
                <span>⚔️</span>
                <span>{awards.spear}</span>
              </span>
            )}
          </div>
        )}

        {/* Post Title */}
        <h2
          className={`font-bold text-slate-900 mb-1.5 leading-snug ${
            isDetailed ? 'text-lg font-spartan' : 'text-sm sm:text-base'
          }`}
        >
          {post.title}
        </h2>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {post.tags.map((tag, idx) => (
              <span
                key={idx}
                className="px-2 py-0.2 rounded-md text-[10px] font-semibold bg-[#0055a2]/10 text-[#0055a2] border border-[#0055a2]/20"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* Content Body */}
        {post.content && (
          <p
            className={`text-xs sm:text-sm text-slate-600 whitespace-pre-line leading-relaxed mb-2.5 ${
              !isDetailed ? 'line-clamp-3' : ''
            }`}
          >
            {post.content}
          </p>
        )}

        {/* Poll Component */}
        {post.type === 'poll' && post.poll && (
          <PollWidget postId={post.id} poll={post.poll} compact={false} />
        )}

        {/* Media / Image */}
        {post.type === 'image' && post.mediaUrl && (
          <div className="my-2.5 rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <img
              src={post.mediaUrl}
              alt={post.title}
              loading="lazy"
              className={`w-full object-cover max-h-80 ${isDetailed ? 'max-h-[500px]' : ''}`}
            />
          </div>
        )}

        {/* External Link Card */}
        {post.type === 'link' && post.linkUrl && (
          <a
            href={post.linkUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="my-2.5 p-2.5 rounded-xl border border-slate-200 bg-blue-50/40 hover:bg-blue-50 flex items-center justify-between gap-2 transition-colors"
          >
            <span className="text-xs font-semibold text-[#0055a2] truncate">{post.linkUrl}</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#0055a2] shrink-0" />
          </a>
        )}

        {/* Mobile Action Bar: Clean, Streamlined Touch Targets */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex items-center justify-between gap-1 pt-2.5 border-t border-slate-100 text-xs text-slate-500"
        >
          {/* Vote Pill */}
          <div className="flex items-center bg-slate-100/80 border border-slate-200 rounded-full px-1 py-0.5">
            <button
              onClick={() => votePost(post.id, 1)}
              className={`p-1 rounded-full transition-colors ${
                post.userVote === 1 ? 'text-[#0055a2] bg-blue-100' : 'text-slate-400 hover:text-[#0055a2]'
              }`}
              aria-label="Upvote"
            >
              <ArrowBigUp className={`w-4 h-4 ${post.userVote === 1 ? 'fill-[#0055a2]' : ''}`} />
            </button>
            <span
              className={`px-1.5 font-bold font-mono text-xs ${
                post.userVote === 1
                  ? 'text-[#0055a2]'
                  : post.userVote === -1
                  ? 'text-rose-600'
                  : 'text-slate-700'
              }`}
            >
              {totalGlory}
            </span>
            <button
              onClick={() => votePost(post.id, -1)}
              className={`p-1 rounded-full transition-colors ${
                post.userVote === -1 ? 'text-rose-600 bg-rose-100' : 'text-slate-400 hover:text-rose-600'
              }`}
              aria-label="Downvote"
            >
              <ArrowBigDown className={`w-4 h-4 ${post.userVote === -1 ? 'fill-rose-600' : ''}`} />
            </button>
          </div>

          {/* Comment Button */}
          <button
            onClick={() => setSelectedPost(post)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100/70 hover:bg-blue-50 text-slate-700 hover:text-[#0055a2] font-semibold transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#0055a2]" />
            <span>{post.commentCount}</span>
          </button>

          {/* Award */}
          <button
            onClick={() => openAwardModal(post.id)}
            className="p-2 rounded-full hover:bg-amber-50 text-slate-400 hover:text-[#e5a823] transition-colors"
            title="Bestow Award"
          >
            <span className="text-xs">🏆</span>
          </button>

          {/* Share */}
          <button
            onClick={handleShare}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-[#0055a2] transition-colors"
            title="Share"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          {/* Bookmark */}
          <button
            onClick={() => toggleSavePost(post.id)}
            className={`p-2 rounded-full hover:bg-slate-100 transition-colors ${
              isSaved ? 'text-[#0055a2]' : 'text-slate-400 hover:text-[#0055a2]'
            }`}
            title="Save"
          >
            <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#0055a2]' : ''}`} />
          </button>

          {/* Delete (if author) */}
          {isAuthor && (
            <button
              onClick={() => deletePost(post.id)}
              className="p-2 rounded-full hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors"
              title="Delete"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
