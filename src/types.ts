export type PostType = 'text' | 'poll' | 'battle' | 'rating' | 'image' | 'link';

export interface RatingSubject {
  id: string;
  categoryId: string;
  name: string;
  average: number | null;
  ratingCount: number;
}

export interface TopicRating extends RatingSubject {
  userScore: number | null;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  question: string;
  options: PollOption[];
  totalVotes: number;
  userVotedOptionId?: string;
  expiresAt: string; // ISO date string or formatted
  isClosed?: boolean;
}

export interface SpartanAward {
  id: 'shield' | 'laurel' | 'spear';
  name: string;
  icon: string;
  count: number;
  description: string;
}

export interface Comment {
  id: string;
  postId: string;
  parentId?: string | null;
  author: {
    username: string;
    displayName?: string;
    avatar: string;
    rank: string;
    flair?: string;
  };
  content: string;
  createdAt: string;
  upvotes: number;
  downvotes: number;
  userVote: 1 | -1 | 0;
  replies?: Comment[];
}

export interface Post {
  id: string;
  phalanxId: string;
  phalanxName: string;
  author: {
    username: string;
    displayName?: string;
    avatar: string;
    rank: string;
    flair?: string;
  };
  title: string;
  content: string;
  type: PostType;
  mediaUrl?: string;
  linkUrl?: string;
  poll?: Poll;
  rating?: TopicRating;
  upvotes: number;
  downvotes: number;
  userVote: 1 | -1 | 0;
  commentCount: number;
  comments?: Comment[];
  createdAt: string;
  pinned?: boolean;
  updatedAt?: string;
  tags?: string[];
  awards: {
    shield: number;
    laurel: number;
    spear: number;
  };
  userSaved?: boolean;
  participantCount?: number;
  weeklyParticipantCount?: number;
}

export interface Phalanx {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  bannerGradient: string;
  memberCount: number;
  activeNow: number;
  isJoined?: boolean;
  rules: string[];
}

export interface UserProfile {
  id?: string;
  email?: string;
  emailVerified?: boolean;
  canParticipate?: boolean;
  canModerate?: boolean;
  joinedAt?: string;
  bio?: string;
  username: string;
  displayName: string;
  avatar: string;
  rank: string;
  rankLevel: number;
  gloryKarma: number;
  shieldCount: number;
  joinedPhalanxes: string[];
  savedPostIds: string[];
}

export interface ModerationReport {
  id: string;
  postId: string;
  commentId: string | null;
  reason: string;
  details: string;
  excerpt: string;
  status: 'pending' | 'dismissed' | 'hidden';
  createdAt: string;
  reviewedAt: string | null;
  note: string | null;
  reporterName: string;
  reviewerName: string | null;
}

export interface CreatePostInput {
  title: string;
  content: string;
  type: PostType;
  phalanxId: string;
  mediaUrl?: string;
  linkUrl?: string;
  pollQuestion?: string;
  pollOptions?: string[];
  pollDurationDays?: number;
  ratingSubjectId?: string;
  tags?: string[];
}

export interface EditPostInput {
  title?: string;
  phalanxId?: string;
  content: string;
  mediaUrl?: string | null;
}

export type RegisterInput =
  | { username: string; password: string }
  | { email: string; displayName: string; password: string };
