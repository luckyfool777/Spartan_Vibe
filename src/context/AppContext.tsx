import React, { createContext, useContext, useState, useEffect } from 'react';
import { Post, Phalanx, UserProfile, Comment, PostType } from '../types';
import { INITIAL_POSTS, INITIAL_PHALANXES, INITIAL_USER, SJSU_USERS, SPARTAN_AWARDS_CATALOG } from '../data/initialData';

export type FeedSort = 'hot' | 'new' | 'top' | 'polls';

interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  type?: 'success' | 'info' | 'war';
}

interface AppContextType {
  posts: Post[];
  phalanxes: Phalanx[];
  user: UserProfile;
  activePhalanxId: string | null;
  feedSort: FeedSort;
  searchQuery: string;
  selectedPost: Post | null;
  isCreatePostOpen: boolean;
  initialCreateType: PostType;
  isRankGuideOpen: boolean;
  awardModalPostId: string | null;
  toasts: ToastMessage[];
  isAuthenticated: boolean;

  // Actions
  login: (username: string) => void;
  logout: () => void;
  setActivePhalanxId: (id: string | null) => void;
  setFeedSort: (sort: FeedSort) => void;
  setSearchQuery: (query: string) => void;
  setSelectedPost: (post: Post | null) => void;
  openCreatePost: (type?: PostType) => void;
  closeCreatePost: () => void;
  openRankGuide: () => void;
  closeRankGuide: () => void;
  openAwardModal: (postId: string) => void;
  closeAwardModal: () => void;
  showToast: (title: string, message?: string, type?: 'success' | 'info' | 'war') => void;
  switchUser: (username: string) => void;

  votePost: (postId: string, direction: 1 | -1) => void;
  votePoll: (postId: string, optionId: string) => void;
  voteComment: (postId: string, commentId: string, direction: 1 | -1) => void;
  createPost: (newPostData: {
    title: string;
    content: string;
    type: PostType;
    phalanxId: string;
    mediaUrl?: string;
    linkUrl?: string;
    pollOptions?: string[];
    pollDurationDays?: number;
    tags?: string[];
  }) => void;
  addComment: (postId: string, parentCommentId: string | null, content: string) => void;
  toggleSavePost: (postId: string) => void;
  toggleJoinPhalanx: (phalanxId: string) => void;
  giveAward: (postId: string, awardType: 'shield' | 'laurel' | 'spear') => void;
  deletePost: (postId: string) => void;
  resetDemoData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  POSTS: 'spartan_vibe_posts_v5',
  USER: 'spartan_vibe_user_v5',
  PHALANXES: 'spartan_vibe_phalanxes_v5',
  AUTH: 'spartan_vibe_auth_v5',
};

// Safe normalizer for posts loaded from storage
const sanitizePosts = (rawList: unknown): Post[] => {
  if (!Array.isArray(rawList)) return INITIAL_POSTS;
  return rawList
    .filter((p): p is Post => Boolean(p && typeof p === 'object' && 'id' in p && 'title' in p))
    .map(p => ({
      ...p,
      author: {
        username: p.author?.username || 'Spartan',
        avatar: p.author?.avatar || 'S',
        rank: p.author?.rank || 'Spartan Citizen',
      },
      upvotes: typeof p.upvotes === 'number' ? p.upvotes : 1,
      downvotes: typeof p.downvotes === 'number' ? p.downvotes : 0,
      userVote: p.userVote ?? 0,
      commentCount: typeof p.commentCount === 'number' ? p.commentCount : (p.comments?.length || 0),
      comments: Array.isArray(p.comments) ? p.comments : [],
      awards: {
        shield: p.awards?.shield ?? 0,
        laurel: p.awards?.laurel ?? 0,
        spear: p.awards?.spear ?? 0,
      },
      tags: Array.isArray(p.tags) ? p.tags : [],
    }));
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [posts, setPosts] = useState<Post[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.POSTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        const cleaned = sanitizePosts(parsed);
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      // fallback
    }
    return INITIAL_POSTS;
  });

  const [phalanxes, setPhalanxes] = useState<Phalanx[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.PHALANXES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]?.tagline) {
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    return INITIAL_PHALANXES;
  });

  const [user, setUser] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.username) {
          return {
            ...INITIAL_USER,
            ...parsed,
            gloryKarma: typeof parsed.gloryKarma === 'number' ? parsed.gloryKarma : INITIAL_USER.gloryKarma,
            displayName: parsed.displayName || INITIAL_USER.displayName,
            username: parsed.username || INITIAL_USER.username,
            avatar: parsed.avatar || INITIAL_USER.avatar,
            rank: parsed.rank || INITIAL_USER.rank,
            savedPostIds: Array.isArray(parsed.savedPostIds) ? parsed.savedPostIds : INITIAL_USER.savedPostIds,
            joinedPhalanxes: Array.isArray(parsed.joinedPhalanxes) ? parsed.joinedPhalanxes : INITIAL_USER.joinedPhalanxes,
          };
        }
      }
    } catch {
      // fallback
    }
    return INITIAL_USER;
  });

  const [activePhalanxId, setActivePhalanxId] = useState<string | null>(null);
  const [feedSort, setFeedSort] = useState<FeedSort>('hot');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [isCreatePostOpen, setIsCreatePostOpen] = useState(false);
  const [initialCreateType, setInitialCreateType] = useState<PostType>('text');
  const [isRankGuideOpen, setIsRankGuideOpen] = useState(false);
  const [awardModalPostId, setAwardModalPostId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      const savedAuth = localStorage.getItem(STORAGE_KEYS.AUTH);
      return savedAuth === 'true';
    } catch {
      return false;
    }
  });

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.POSTS, JSON.stringify(posts));
    } catch (e) {
      console.error(e);
    }
  }, [posts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    } catch (e) {
      console.error(e);
    }
  }, [user]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PHALANXES, JSON.stringify(phalanxes));
    } catch (e) {
      console.error(e);
    }
  }, [phalanxes]);

  // Keep selectedPost in sync with posts array
  useEffect(() => {
    if (selectedPost) {
      const fresh = posts.find(p => p.id === selectedPost.id);
      if (fresh) {
        setSelectedPost(fresh);
      }
    }
  }, [posts]);

  const showToast = (title: string, message?: string, type: 'success' | 'info' | 'war' = 'info') => {
    const id = Date.now().toString() + Math.random().toString();
    setToasts(prev => [...prev, { id, title, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3800);
  };

  // Upvote or Downvote a Post (Spear up / Shield down)
  const votePost = (postId: string, direction: 1 | -1) => {
    setPosts(prev =>
      prev.map(p => {
        if (p.id !== postId) return p;

        let newVote: 1 | -1 | 0 = direction;
        let upChange = 0;
        let downChange = 0;

        if (p.userVote === direction) {
          // undo vote
          newVote = 0;
          if (direction === 1) upChange = -1;
          else downChange = -1;
        } else if (p.userVote === 0) {
          // fresh vote
          if (direction === 1) upChange = 1;
          else downChange = 1;
        } else {
          // switched vote
          if (direction === 1) {
            upChange = 1;
            downChange = -1;
          } else {
            upChange = -1;
            downChange = 1;
          }
        }

        return {
          ...p,
          userVote: newVote,
          upvotes: Math.max(0, p.upvotes + upChange),
          downvotes: Math.max(0, p.downvotes + downChange),
        };
      })
    );

    // Update user glory
    setUser(u => ({
      ...u,
      gloryKarma: u.gloryKarma + (direction === 1 ? 5 : -1),
    }));
  };

  // Vote on a Poll
  const votePoll = (postId: string, optionId: string) => {
    setPosts(prev =>
      prev.map(post => {
        if (post.id !== postId || !post.poll) return post;

        const poll = post.poll;
        const prevOptionId = poll.userVotedOptionId;

        // If clicking same option, do nothing or show toast
        if (prevOptionId === optionId) {
          showToast('Vote Registered', 'You have already placed your spear on this option.', 'info');
          return post;
        }

        const updatedOptions = poll.options.map(opt => {
          if (opt.id === optionId) {
            return { ...opt, votes: opt.votes + 1 };
          }
          if (prevOptionId && opt.id === prevOptionId) {
            return { ...opt, votes: Math.max(0, opt.votes - 1) };
          }
          return opt;
        });

        const totalVotes = prevOptionId ? poll.totalVotes : poll.totalVotes + 1;

        showToast('Spartan Vote Cast! 🌸', `Your voice counts at SJSU.`, 'war');

        return {
          ...post,
          poll: {
            ...poll,
            options: updatedOptions,
            totalVotes,
            userVotedOptionId: optionId,
          },
        };
      })
    );

    setUser(u => ({ ...u, gloryKarma: u.gloryKarma + 10 }));
  };

  // Vote on Comment
  const voteComment = (postId: string, commentId: string, direction: 1 | -1) => {
    const updateCommentTree = (comments: Comment[]): Comment[] => {
      return comments.map(c => {
        if (c.id === commentId) {
          let newVote: 1 | -1 | 0 = direction;
          let upChange = 0;
          let downChange = 0;

          if (c.userVote === direction) {
            newVote = 0;
            if (direction === 1) upChange = -1;
            else downChange = -1;
          } else if (c.userVote === 0) {
            if (direction === 1) upChange = 1;
            else downChange = 1;
          } else {
            if (direction === 1) {
              upChange = 1;
              downChange = -1;
            } else {
              upChange = -1;
              downChange = 1;
            }
          }

          return {
            ...c,
            userVote: newVote,
            upvotes: Math.max(0, c.upvotes + upChange),
            downvotes: Math.max(0, c.downvotes + downChange),
          };
        }

        if (c.replies && c.replies.length > 0) {
          return {
            ...c,
            replies: updateCommentTree(c.replies),
          };
        }

        return c;
      });
    };

    setPosts(prev =>
      prev.map(p => {
        if (p.id !== postId || !p.comments) return p;
        return {
          ...p,
          comments: updateCommentTree(p.comments),
        };
      })
    );
  };

  // Add Comment (top-level or nested)
  const addComment = (postId: string, parentCommentId: string | null, content: string) => {
    if (!content.trim()) return;

    const newComment: Comment = {
      id: 'c-' + Date.now(),
      postId,
      parentId: parentCommentId,
      author: {
        username: user.username,
        avatar: user.avatar,
        rank: user.rank,
      },
      content: content.trim(),
      createdAt: 'Just now',
      upvotes: 1,
      downvotes: 0,
      userVote: 1,
      replies: [],
    };

    const attachComment = (list: Comment[]): Comment[] => {
      if (!parentCommentId) {
        return [newComment, ...list];
      }

      return list.map(c => {
        if (c.id === parentCommentId) {
          return {
            ...c,
            replies: [...(c.replies || []), newComment],
          };
        }
        if (c.replies && c.replies.length > 0) {
          return {
            ...c,
            replies: attachComment(c.replies),
          };
        }
        return c;
      });
    };

    setPosts(prev =>
      prev.map(p => {
        if (p.id !== postId) return p;
        const currentComments = p.comments || [];
        const updated = attachComment(currentComments);
        return {
          ...p,
          comments: updated,
          commentCount: p.commentCount + 1,
        };
      })
    );

    setUser(u => ({ ...u, gloryKarma: u.gloryKarma + 15 }));
    showToast('Scroll Updated', 'Your laconic statement has been inscribed.', 'success');
  };

  // Create Post (Text, Media, Link, or Poll)
  const createPost = (newPostData: {
    title: string;
    content: string;
    type: PostType;
    phalanxId: string;
    mediaUrl?: string;
    linkUrl?: string;
    pollOptions?: string[];
    pollDurationDays?: number;
    tags?: string[];
  }) => {
    const phalanx = phalanxes.find(ph => ph.id === newPostData.phalanxId) || phalanxes[0];

    let pollObj = undefined;
    if (newPostData.type === 'poll' && newPostData.pollOptions && newPostData.pollOptions.length >= 2) {
      pollObj = {
        id: 'poll-' + Date.now(),
        question: newPostData.title,
        options: newPostData.pollOptions.map((optText, idx) => ({
          id: `opt-${Date.now()}-${idx}`,
          text: optText.trim(),
          votes: 0,
        })),
        totalVotes: 0,
        expiresAt: `In ${newPostData.pollDurationDays || 3} days`,
        isClosed: false,
      };
    }

    const newPost: Post = {
      id: 'post-' + Date.now(),
      phalanxId: phalanx.id,
      phalanxName: phalanx.name,
      author: {
        username: user.username,
        avatar: user.avatar,
        rank: user.rank,
      },
      title: newPostData.title,
      content: newPostData.content,
      type: newPostData.type,
      mediaUrl: newPostData.mediaUrl,
      linkUrl: newPostData.linkUrl,
      poll: pollObj,
      upvotes: 1,
      downvotes: 0,
      userVote: 1,
      commentCount: 0,
      comments: [],
      createdAt: 'Just now',
      tags: newPostData.tags && newPostData.tags.length > 0 ? newPostData.tags : [phalanx.tagline],
      awards: {
        shield: 0,
        laurel: 0,
        spear: 0,
      },
    };

    setPosts(prev => [newPost, ...prev]);
    setIsCreatePostOpen(false);
    setUser(u => ({ ...u, gloryKarma: u.gloryKarma + 50 }));
    showToast('Decree Proclaimed!', `Post published to ${phalanx.name}`, 'war');
  };

  // Toggle bookmark / save post
  const toggleSavePost = (postId: string) => {
    const isSaved = user.savedPostIds.includes(postId);
    const updatedSaved = isSaved
      ? user.savedPostIds.filter(id => id !== postId)
      : [...user.savedPostIds, postId];

    setUser(u => ({
      ...u,
      savedPostIds: updatedSaved,
    }));

    setPosts(prev =>
      prev.map(p => (p.id === postId ? { ...p, userSaved: !isSaved } : p))
    );

    showToast(
      isSaved ? 'Shield Lowered' : 'Shield Preserved',
      isSaved ? 'Removed from your war vault.' : 'Saved to your war vault.',
      'info'
    );
  };

  // Join or Leave Phalanx
  const toggleJoinPhalanx = (phalanxId: string) => {
    const isJoined = user.joinedPhalanxes.includes(phalanxId);
    const updatedJoined = isJoined
      ? user.joinedPhalanxes.filter(id => id !== phalanxId)
      : [...user.joinedPhalanxes, phalanxId];

    setUser(u => ({ ...u, joinedPhalanxes: updatedJoined }));

    setPhalanxes(prev =>
      prev.map(ph => {
        if (ph.id !== phalanxId) return ph;
        return {
          ...ph,
          memberCount: isJoined ? ph.memberCount - 1 : ph.memberCount + 1,
          isJoined: !isJoined,
        };
      })
    );

    showToast(
      isJoined ? 'Discharged from Phalanx' : 'Enlisted in Phalanx!',
      isJoined ? 'You have stood down from ranks.' : 'Your shield locks with the brotherhood.',
      isJoined ? 'info' : 'war'
    );
  };

  // Give Spartan Award
  const giveAward = (postId: string, awardType: 'shield' | 'laurel' | 'spear') => {
    const awardConfig = SPARTAN_AWARDS_CATALOG.find(a => a.id === awardType);
    if (!awardConfig) return;

    setPosts(prev =>
      prev.map(p => {
        if (p.id !== postId) return p;
        return {
          ...p,
          awards: {
            ...p.awards,
            [awardType]: (p.awards[awardType] || 0) + 1,
          },
        };
      })
    );

    setUser(u => ({ ...u, gloryKarma: u.gloryKarma + 25 }));
    setAwardModalPostId(null);
    showToast(
      `${awardConfig.icon} Award Bestowed!`,
      `You honored this warrior with the ${awardConfig.name}.`,
      'war'
    );
  };

  // Delete Post
  const deletePost = (postId: string) => {
    setPosts(prev => prev.filter(p => p.id !== postId));
    if (selectedPost?.id === postId) {
      setSelectedPost(null);
    }
    showToast('Post Dissolved', 'The scroll was consigned to the flames.', 'info');
  };

  const resetDemoData = () => {
    setPosts(INITIAL_POSTS);
    setPhalanxes(INITIAL_PHALANXES);
    setUser(INITIAL_USER);
    localStorage.removeItem(STORAGE_KEYS.POSTS);
    localStorage.removeItem(STORAGE_KEYS.PHALANXES);
    localStorage.removeItem(STORAGE_KEYS.USER);
    showToast('Assembly Restored', 'Spartan Vibe test scrolls re-initialized.', 'info');
  };

  const login = (username: string) => {
    const target = SJSU_USERS.find(u => u.username.toLowerCase() === username.toLowerCase()) || SJSU_USERS[0];
    setUser(prev => ({
      ...INITIAL_USER,
      ...prev,
      username: target.username,
      displayName: target.displayName,
      avatar: target.initial,
      rank: target.rank,
      gloryKarma: target.gloryKarma ?? prev?.gloryKarma ?? 1000,
    }));
    setIsAuthenticated(true);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTH, 'true');
    } catch (e) {
      console.error(e);
    }
    showToast(`Welcome, Spartan ${target.displayName}! 🏛️`, 'Signed in to Spartan Vibe.', 'success');
  };

  const logout = () => {
    setIsAuthenticated(false);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTH, 'false');
    } catch (e) {
      console.error(e);
    }
    showToast('Logged Out', 'Signed out from Spartan Vibe.', 'info');
  };

  const switchUser = (username: string) => {
    const target = SJSU_USERS.find(u => u.username.toLowerCase() === username.toLowerCase());
    if (target) {
      setUser(prev => ({
        ...prev,
        username: target.username,
        displayName: target.displayName,
        avatar: target.initial,
        rank: target.rank,
        gloryKarma: target.gloryKarma ?? prev?.gloryKarma ?? 1000,
      }));
      showToast(`Switched to ${target.displayName}`, `Now acting as ${target.displayName} (${target.initial})`, 'info');
    }
  };

  const openCreatePost = (type: PostType = 'text') => {
    setInitialCreateType(type);
    setIsCreatePostOpen(true);
  };

  const closeCreatePost = () => setIsCreatePostOpen(false);
  const openRankGuide = () => setIsRankGuideOpen(true);
  const closeRankGuide = () => setIsRankGuideOpen(false);
  const openAwardModal = (postId: string) => setAwardModalPostId(postId);
  const closeAwardModal = () => setAwardModalPostId(null);

  return (
    <AppContext.Provider
      value={{
        posts,
        phalanxes,
        user,
        activePhalanxId,
        feedSort,
        searchQuery,
        selectedPost,
        isCreatePostOpen,
        initialCreateType,
        isRankGuideOpen,
        awardModalPostId,
        toasts,
        isAuthenticated,
        login,
        logout,
        setActivePhalanxId,
        setFeedSort,
        setSearchQuery,
        setSelectedPost,
        openCreatePost,
        closeCreatePost,
        openRankGuide,
        closeRankGuide,
        openAwardModal,
        closeAwardModal,
        showToast,
        switchUser,
        votePost,
        votePoll,
        voteComment,
        createPost,
        addComment,
        toggleSavePost,
        toggleJoinPhalanx,
        giveAward,
        deletePost,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
