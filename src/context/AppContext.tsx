import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Post, Phalanx, RatingSubject, UserProfile, CreatePostInput, EditPostInput, PostType, RegisterInput } from '../types';
import { api, ApiError, type AppState } from '../api';
import { navigate, NAVIGATION_EVENT, params } from '../lib/navigation';

import type { FeedSort } from '../lib/feed';
export type { FeedSort } from '../lib/feed';
interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  type?: 'success' | 'info' | 'war';
}
interface AppContextType {
  posts: Post[];
  phalanxes: Phalanx[];
  ratingSubjects: RatingSubject[];
  user: UserProfile;
  activePhalanxId: string | null;
  feedSort: FeedSort;
  searchQuery: string;
  selectedPost: Post | null;
  isCreatePostOpen: boolean;
  editingPost: Post | null;
  initialCreateType: PostType;
  isRankGuideOpen: boolean;
  awardModalPostId: string | null;
  toasts: ToastMessage[];
  isAuthenticated: boolean;
  isShowcase: boolean;
  isCourseDemo: boolean;
  emailVerification: boolean;
  firebaseAuth: boolean;
  isLoading: boolean;
  loadError: string | null;
  login: (username: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<string | undefined>;
  logout: () => Promise<void>;
  closeAccount: (password?: string) => Promise<void>;
  refresh: () => Promise<void>;
  updateProfile: (input: { displayName: string; bio?: string; avatar?: string }) => Promise<boolean>;
  setActivePhalanxId: (id: string | null) => void;
  setFeedSort: (sort: FeedSort) => void;
  setSearchQuery: (query: string) => void;
  setSelectedPost: (post: Post | null) => void;
  openCreatePost: (type?: PostType) => void;
  closeCreatePost: () => void;
  openEditPost: (post: Post) => void;
  closeEditPost: () => void;
  editPost: (id: string, input: EditPostInput) => Promise<boolean>;
  openRankGuide: () => void;
  closeRankGuide: () => void;
  openAwardModal: (postId: string) => void;
  closeAwardModal: () => void;
  showToast: (title: string, message?: string, type?: ToastMessage['type']) => void;
  votePost: (postId: string, direction: 1 | -1) => Promise<boolean>;
  votePoll: (postId: string, optionId: string) => Promise<boolean>;
  voteComment: (postId: string, commentId: string, direction: 1 | -1) => Promise<boolean>;
  createPost: (input: CreatePostInput) => Promise<boolean>;
  ratePost: (id: string, score: number) => Promise<boolean>;
  addComment: (postId: string, parentId: string | null, content: string) => Promise<boolean>;
  editComment: (postId: string, commentId: string, content: string) => Promise<boolean>;
  deleteComment: (postId: string, commentId: string) => Promise<boolean>;
  toggleSavePost: (postId: string) => Promise<boolean>;
  toggleJoinPhalanx: (phalanxId: string) => Promise<boolean>;
  giveAward: (postId: string, type: 'shield' | 'laurel' | 'spear') => void;
  deletePost: (postId: string) => Promise<boolean>;
  reportPost: (postId: string, reason: string, details?: string, commentId?: string) => Promise<boolean>;
}

const EMPTY_USER: UserProfile = {
  username: '', displayName: '', avatar: 'S', rank: 'Spartan', rankLevel: 1,
  gloryKarma: 0, shieldCount: 0, joinedPhalanxes: [], savedPostIds: [],
};
const EMPTY_DATA: AppState = { posts: [], phalanxes: [], ratingSubjects: [], user: EMPTY_USER };
const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<AppState>(EMPTY_DATA);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isShowcase, setIsShowcase] = useState(false);
  const [isCourseDemo, setIsCourseDemo] = useState(false);
  const [emailVerification, setEmailVerification] = useState(false);
  const [firebaseAuth, setFirebaseAuth] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [url, setUrl] = useState(() => params());
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [initialCreateType, setInitialCreateType] = useState<PostType>('text');
  const [isRankGuideOpen, setIsRankGuideOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const requestVersion = useRef(0);
  const pending = useRef(new Set<string>());

  const showToast = useCallback((title: string, message?: string, type: ToastMessage['type'] = 'info') => {
    const id = crypto.randomUUID();
    setToasts(previous => [...previous, { id, title, message, type }]);
    window.setTimeout(() => setToasts(previous => previous.filter(toast => toast.id !== id)), 4500);
  }, []);

  const clearSession = useCallback(() => {
    requestVersion.current++;
    setData(EMPTY_DATA);
    setIsAuthenticated(false);
    setIsLoading(false);
    setLoadError(null);
    setIsCreatePostOpen(false);
    setEditingPostId(null);
    setIsRankGuideOpen(false);
  }, []);

  const loadGuest = useCallback(async () => {
    const version = ++requestVersion.current;
    try {
      const snapshot = await api.browse();
      if (version !== requestVersion.current) return;
      setData({ ...snapshot, user: EMPTY_USER });
      setLoadError(null);
    } catch (error) {
      if (version === requestVersion.current) setLoadError((error as Error).message);
    } finally {
      if (version === requestVersion.current) setIsLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    const version = ++requestVersion.current;
    try {
      const snapshot = await api.state();
      if (version !== requestVersion.current) return;
      setData(snapshot);
      setIsAuthenticated(true);
      setLoadError(null);
    } catch (error) {
      if (version !== requestVersion.current) return;
      if (error instanceof ApiError && error.status === 401) { clearSession(); await loadGuest(); }
      else setLoadError(error instanceof Error ? error.message : 'Could not load your campus feed.');
    } finally {
      if (version === requestVersion.current) setIsLoading(false);
    }
  }, [clearSession, loadGuest]);

  useEffect(() => {
    let disposed = false;
    void api.session().then(async session => {
      if (disposed) return;
      setIsShowcase(Boolean(session.showcase));
      setIsCourseDemo(Boolean(session.courseDemo));
      setEmailVerification(Boolean(session.emailVerification));
      setFirebaseAuth(Boolean(session.firebaseAuth));
      if (session.user?.canParticipate === false) {
        setData({ ...EMPTY_DATA, user: session.user });
        setIsAuthenticated(true);
      } else if (session.user) await refresh();
      else await loadGuest();
    }).catch(error => {
      if (!disposed) setLoadError(error.message);
    }).finally(() => { if (!disposed) setIsLoading(false); });
    return () => { disposed = true; };
  }, [refresh, loadGuest]);

  useEffect(() => {
    const sync = () => setUrl(params());
    window.addEventListener('popstate', sync);
    window.addEventListener(NAVIGATION_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(NAVIGATION_EVENT, sync);
    };
  }, []);

  // Refresh shared results every 10 seconds and when returning to the app.
  useEffect(() => {
    if (isShowcase || data.user.canParticipate === false) return;
    const sync = () => {
      if (document.visibilityState === 'visible') void (isAuthenticated ? refresh() : loadGuest());
    };
    const interval = window.setInterval(sync, 10_000);
    window.addEventListener('focus', sync);
    return () => { window.clearInterval(interval); window.removeEventListener('focus', sync); };
  }, [isAuthenticated, isShowcase, data.user.canParticipate, refresh, loadGuest]);

  async function authenticate(user: UserProfile) {
    setData({ ...EMPTY_DATA, user });
    setIsAuthenticated(true);
    setLoadError(null);
    navigate({ view: null }, true);
    if (user.canParticipate === false) return;
    setIsLoading(true);
    await refresh();
  }

  // Acknowledge success only after the API accepts the write. Failed drafts stay on screen.
  async function mutate(key: string, action: () => Promise<unknown>, success?: string) {
    if (!isAuthenticated || data.user.canParticipate === false) return false;
    if (pending.current.has(key)) return false;
    pending.current.add(key);
    requestVersion.current++;
    try {
      const result = await action() as { post?: Post; user?: UserProfile; ratingSubjects?: RatingSubject[] } | undefined;
      // The write response is authoritative even if the following refresh fails.
      requestVersion.current++;
      if (result?.post || result?.user || result?.ratingSubjects) setData(previous => {
        const updatedPost = result.post;
        const rating = updatedPost?.rating;
        const posts = updatedPost ? previous.posts.filter(post => post.id !== updatedPost.id) : previous.posts;
        return {
          ...previous,
          user: result.user || previous.user,
          ratingSubjects: result.ratingSubjects || previous.ratingSubjects,
          posts: updatedPost ? [updatedPost, ...posts.map(post =>
            rating && post.rating?.id === rating.id ? { ...post, rating } : post
          )] : posts,
        };
      });
      await refresh();
      if (success) showToast(success, undefined, 'success');
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) { clearSession(); await loadGuest(); }
      showToast('Could not save', error instanceof Error ? error.message : 'Please try again.');
      return false;
    } finally { pending.current.delete(key); }
  }

  const selectedPostId = url.get('post') || (window.location.hash.startsWith('#post-') ? window.location.hash.slice(6) : null);
  const selectedPost = data.posts.find(post => post.id === selectedPostId) || null;
  const editingPost = data.posts.find(post => post.id === editingPostId && post.author.username === data.user.username) || null;
  const feedSort = (['new', 'top', 'hot', 'weekly', 'recommended', 'polls'].includes(url.get('sort') || '') ? url.get('sort') : 'new') as FeedSort;

  return <AppContext.Provider value={{
    ...data, isAuthenticated, isShowcase, isCourseDemo, emailVerification, firebaseAuth, isLoading, loadError, toasts,
    activePhalanxId: url.get('category'), feedSort, searchQuery: url.get('q') || '', selectedPost,
    isCreatePostOpen, editingPost, initialCreateType, isRankGuideOpen, awardModalPostId: null,
    login: async (username, password) => authenticate((await api.login(username, password)).user),
    register: async input => {
      const result = await api.register(input);
      if (!result.user) return result.message;
      await authenticate(result.user);
    },
    logout: async () => {
      try {
        await api.logout();
        clearSession();
        navigate({ post: null, profile: null, tab: 'feed', view: null }, true);
        await loadGuest();
      }
      catch (error) { showToast('Could not sign out', (error as Error).message); }
    },
    refresh: isAuthenticated ? refresh : loadGuest, showToast,
    closeAccount: async password => {
      await api.closeAccount(password);
      clearSession();
      navigate({ tab: 'feed', post: null, profile: null, view: null }, true);
      await loadGuest();
      showToast('Account closed', 'Existing contributions are shown as Deleted user.', 'success');
    },
    updateProfile: input => mutate('profile', () => api.profile(input), 'Profile saved'),
    setActivePhalanxId: id => navigate({ category: id, subject: null, tab: 'feed', post: null }),
    setFeedSort: sort => navigate({ sort }),
    setSearchQuery: q => navigate({ q: q || null, tab: 'feed', post: null }, true),
    setSelectedPost: post => navigate({ post: post?.id || null }),
    openCreatePost: (type = 'text') => { setInitialCreateType(type); setIsCreatePostOpen(true); },
    closeCreatePost: () => setIsCreatePostOpen(false),
    openEditPost: post => setEditingPostId(post.id),
    closeEditPost: () => setEditingPostId(null),
    editPost: (id, input) => mutate('edit:' + id, () => api.editPost(id, input), 'Post updated'),
    openRankGuide: () => setIsRankGuideOpen(true), closeRankGuide: () => setIsRankGuideOpen(false),
    openAwardModal: () => showToast('Awards are not available yet', 'We are prioritizing campus discussions and polls.'),
    closeAwardModal: () => {}, giveAward: () => {},
    votePoll: (id, optionId) => mutate(`poll:${id}`, () => api.votePoll(id, optionId), 'Vote saved'),
    votePost: (id, direction) => mutate(`post-vote:${id}`, () => api.votePost(id, data.posts.find(p => p.id === id)?.userVote === direction ? 0 : direction)),
    voteComment: (id, commentId, direction) => {
      const findVote = (comments: Post['comments']): number | undefined => {
        for (const comment of comments || []) {
          if (comment.id === commentId) return comment.userVote;
          const nested = findVote(comment.replies);
          if (nested !== undefined) return nested;
        }
      };
      return mutate(`comment-vote:${commentId}`, () => api.voteComment(id, commentId, findVote(data.posts.find(p => p.id === id)?.comments) === direction ? 0 : direction));
    },
    createPost: input => mutate('create', async () => {
      const result = await api.createPost(input);
      setIsCreatePostOpen(false);
      navigate({ tab: 'feed', category: null, q: null, sort: 'new', type: null, subject: null, post: result.post.id });
      return result;
    }, 'Post published'),
    ratePost: (id, score) => mutate('rating:' + (data.posts.find(post => post.id === id)?.rating?.id || id), () => api.ratePost(id, score), 'Rating saved'),
    addComment: (id, parentId, content) => mutate(`comment:${id}:${parentId || ''}`, () => api.addComment(id, parentId, content), 'Comment added'),
    editComment: (id, commentId, content) => mutate(`comment-edit:${commentId}`, () => api.editComment(id, commentId, content), 'Comment updated'),
    deleteComment: (id, commentId) => mutate(`comment-edit:${commentId}`, () => api.deleteComment(id, commentId), 'Comment deleted'),
    toggleSavePost: id => mutate(`save:${id}`, () => api.savePost(id, !data.user.savedPostIds.includes(id))),
    toggleJoinPhalanx: id => mutate('interests', () => api.interests(data.user.joinedPhalanxes.includes(id)
      ? data.user.joinedPhalanxes.filter(value => value !== id) : [...data.user.joinedPhalanxes, id])),
    deletePost: id => mutate(`delete:${id}`, async () => {
      await api.deletePost(id);
      setData(previous => ({ ...previous, posts: previous.posts.filter(post => post.id !== id), user: { ...previous.user, savedPostIds: previous.user.savedPostIds.filter(savedId => savedId !== id) } }));
      if (selectedPostId === id) navigate({ post: null }, true);
    }, 'Post deleted'),
    reportPost: (id, reason, details, commentId) => mutate(`report:${commentId || id}`, () => api.report(id, reason, details, commentId), 'Report received'),
  }}>{children}</AppContext.Provider>;
};

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
}
