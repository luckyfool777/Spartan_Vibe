import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/Header';
import { BottomNav, MobileTab } from './components/BottomNav';
import { PostCard } from './components/PostCard';
import { PostDetailModal } from './components/PostDetailModal';
import { CreatePostModal } from './components/CreatePostModal';
import { AwardModal } from './components/AwardModal';
import { SpartanRankGuideModal } from './components/SpartanRankGuideModal';
import { ToastContainer } from './components/ToastContainer';
import { CommunitiesTab } from './components/CommunitiesTab';
import { ProfileTab } from './components/ProfileTab';
import { LoginPage } from './components/LoginPage';
import { Shield, X } from 'lucide-react';
import { navigate, NAVIGATION_EVENT, params } from './lib/navigation';

const MainApp: React.FC = () => {
  const {
    posts,
    phalanxes,
    activePhalanxId,
    setActivePhalanxId,
    feedSort,
    setFeedSort,
    searchQuery,
    openCreatePost,
    isAuthenticated,
    isLoading,
    loadError,
    refresh,
  } = useApp();

  const readTab = (): MobileTab => {
    const tab = params().get('tab');
    return ['feed', 'polls', 'communities', 'profile'].includes(tab || '') ? tab as MobileTab : 'feed';
  };
  const [activeTab, updateActiveTab] = useState<MobileTab>(readTab);
  const [contentType, setContentType] = useState(() => params().get('type') || 'all');
  const setActiveTab = (tab: MobileTab) => navigate({ tab, post: null });
  useEffect(() => {
    const sync = () => { updateActiveTab(readTab()); setContentType(params().get('type') || 'all'); };
    window.addEventListener('popstate', sync);
    window.addEventListener(NAVIGATION_EVENT, sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener(NAVIGATION_EVENT, sync); };
  }, []);

  if (isLoading) return <div className="min-h-screen grid place-items-center text-[#0055a2]" role="status">Loading Spartan Vibe…</div>;

  // If user is not authenticated, show the phone-optimized Login Page
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#f4f7fb]">
        {loadError && <div role="alert" className="p-3 text-center text-sm text-rose-700">{loadError} <button onClick={() => void refresh()} className="underline">Retry</button></div>}
        <LoginPage />
        <ToastContainer />
      </div>
    );
  }

  // Filter posts based on active tab and filters
  let filteredPosts = (posts || []).filter(post => {
    if (!post) return false;
    // If on Polls tab, show only polls
    if (activeTab === 'polls' && post.type !== 'poll') {
      return false;
    }
    if (activeTab === 'feed' && contentType === 'poll' && post.type !== 'poll') return false;
    if (activeTab === 'feed' && contentType === 'discussion' && post.type === 'poll') return false;
    // Phalanx filter
    if (activePhalanxId && post.phalanxId !== activePhalanxId) {
      return false;
    }
    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (post.title || '').toLowerCase().includes(q);
      const matchContent = (post.content || '').toLowerCase().includes(q);
      const matchAuthor = (post.author?.username || '').toLowerCase().includes(q);
      const matchTag = Array.isArray(post.tags) && post.tags.some(t => String(t || '').toLowerCase().includes(q));
      if (!matchTitle && !matchContent && !matchAuthor && !matchTag) {
        return false;
      }
    }
    return true;
  });

  // Sort posts
  filteredPosts = [...filteredPosts].sort((a, b) => {
    if (feedSort === 'hot') {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return ((b.upvotes ?? 0) - (b.downvotes ?? 0)) - ((a.upvotes ?? 0) - (a.downvotes ?? 0));
    }
    if (feedSort === 'new') {
      return Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id);
    }
    if (feedSort === 'top') {
      return ((b.upvotes ?? 0) - (b.downvotes ?? 0)) - ((a.upvotes ?? 0) - (a.downvotes ?? 0));
    }
    return 0;
  });

  const activePhalanx = phalanxes.find(p => p.id === activePhalanxId);

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800 flex flex-col font-sans antialiased">
      {/* Phone Header */}
      <Header onOpenProfile={() => setActiveTab('profile')} />

      {/* Main Container max-w-md for phone optimization */}
      <main className="flex-1 max-w-2xl mx-auto w-full px-3 py-3">
        {loadError && <div role="alert" className="mb-3 p-3 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-700">{loadError} <button onClick={() => void refresh()} className="underline font-bold">Retry</button></div>}
        {params().get('post') && !posts.some(post => post.id === params().get('post')) && !loadError && <div role="status" className="mb-3 p-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-600">This post is unavailable or has been deleted. <button onClick={() => navigate({ post: null }, true)} className="text-[#0055a2] underline">Back to feed</button></div>}
        {/* Horizontal Category Chips (Only on Feed tab) */}
        {activeTab === 'feed' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 pt-0.5">
            <button
              onClick={() => setActivePhalanxId(null)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all ${
                activePhalanxId === null
                  ? 'bg-[#0055a2] text-white shadow-2xs'
                  : 'bg-white text-slate-700 border border-slate-200/90 hover:bg-blue-50'
              }`}
            >
              💙 All SJSU
            </button>

            {phalanxes.map(ph => (
              <button
                key={ph.id}
                onClick={() => setActivePhalanxId(ph.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1 ${
                  activePhalanxId === ph.id
                    ? 'bg-[#0055a2] text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-200/90 hover:bg-blue-50'
                }`}
              >
                <span>{ph.icon}</span>
                <span>{ph.name.replace('s/SJSU_', '')}</span>
              </button>
            ))}
          </div>
        )}

        {/* Selected Community Banner (if active) */}
        {activeTab === 'feed' && activePhalanx && (
          <div className="mb-3 p-3 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xl shrink-0">{activePhalanx.icon}</span>
              <div className="min-w-0">
                <div className="font-bold text-xs text-slate-900 truncate">
                  {activePhalanx.name}
                </div>
                <div className="text-[10px] text-[#0055a2] truncate font-semibold">
                  {activePhalanx.tagline}
                </div>
              </div>
            </div>
            <button
              onClick={() => setActivePhalanxId(null)}
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* View Router */}
        {activeTab === 'communities' ? (
          <CommunitiesTab
            onSelectCommunity={(id) => {
              setActivePhalanxId(id);
              setActiveTab('feed');
            }}
          />
        ) : activeTab === 'profile' ? (
          <ProfileTab />
        ) : (
          /* Feed & Polls View */
          <div className="space-y-3 pb-24">
            {/* Sort Sub-bar */}
            <div className="flex flex-wrap gap-2 items-center justify-between px-1 text-xs">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setFeedSort('new')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    feedSort === 'new' ? 'bg-blue-100 text-[#0055a2]' : 'text-slate-500'
                  }`}
                >
                  Newest
                </button>
                <button
                  onClick={() => setFeedSort('top')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                    feedSort === 'top' ? 'bg-blue-100 text-[#0055a2]' : 'text-slate-500'
                  }`}
                >
                  Most upvoted
                </button>
              </div>

              {activeTab === 'feed' ? <label className="text-xs text-slate-600">Content type <select aria-label="Content type" value={contentType} onChange={event => navigate({ type: event.target.value === 'all' ? null : event.target.value })} className="ml-1 rounded-lg border border-slate-200 bg-white p-1"><option value="all">All types</option><option value="discussion">Discussion</option><option value="poll">Poll</option></select></label> : <span className="text-xs text-slate-500">Open and closed polls</span>}
            </div>

            {/* Post Feed List */}
            {filteredPosts.length > 0 ? (
              <div className="space-y-3">
                {filteredPosts.map(post => (
                  <PostCard key={post.id} post={post} />
                ))}
              </div>
            ) : (
              <div className="p-8 text-center rounded-2xl bg-white border border-slate-200 space-y-2.5">
                <Shield className="w-8 h-8 text-[#0055a2] mx-auto" />
                <h3 className="font-bold text-sm text-slate-800">No posts found</h3>
                <p className="text-xs text-slate-500">
                  Be the first Spartan to share something in this feed.
                </p>
                <button
                  onClick={() => openCreatePost('text')}
                  className="px-4 py-2 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white font-bold text-xs"
                >
                  Create Post
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
        }}
        openCreate={() => openCreatePost('text')}
      />

      {/* Modals */}
      <PostDetailModal />
      <CreatePostModal />
      <AwardModal />
      <SpartanRankGuideModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
