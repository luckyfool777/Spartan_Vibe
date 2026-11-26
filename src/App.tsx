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
import { PublicProfileTab } from './components/PublicProfileTab';
import { LoginPage } from './components/LoginPage';
import { AccountActionPage, ActivateAccount } from './components/AccountActionPage';
import { Shield, X } from 'lucide-react';
import { navigate, NAVIGATION_EVENT, params } from './lib/navigation';
import { orderFeed } from './lib/feed';
import { RatingRankings } from './components/RatingRankings';
import { ModerationTab } from './components/ModerationTab';
import { EditPostModal } from './components/EditPostModal';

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
    editingPost,
    isAuthenticated,
    isShowcase,
    isCourseDemo,
    emailVerification,
    firebaseAuth,
    isLoading,
    loadError,
    refresh,
    user,
    ratingSubjects,
    logout,
  } = useApp();

  const readTab = (): MobileTab => {
    const tab = params().get('tab');
    return ['feed', 'polls', 'communities', 'profile', 'rankings', 'moderation'].includes(tab || '') ? tab as MobileTab : 'feed';
  };
  const [requestedTab, updateActiveTab] = useState<MobileTab>(readTab);
  const activeTab = !isAuthenticated && (requestedTab === 'profile' || requestedTab === 'moderation') ? 'feed' : requestedTab;
  const [contentType, setContentType] = useState(() => params().get('type') || 'all');
  const setActiveTab = (tab: MobileTab) => navigate({ tab, post: null, profile: null, subject: null });
  useEffect(() => {
    const sync = () => { updateActiveTab(readTab()); setContentType(params().get('type') || 'all'); };
    window.addEventListener('popstate', sync);
    window.addEventListener(NAVIGATION_EVENT, sync);
    return () => { window.removeEventListener('popstate', sync); window.removeEventListener(NAVIGATION_EVENT, sync); };
  }, []);

  const account = params().get('account');
  if (isLoading) return <div className="min-h-screen grid place-items-center text-[#0055a2]" role="status">Loading Spartan Vibe…</div>;
  if (emailVerification && !firebaseAuth && (account === 'verify' || account === 'reset')) {
    return <AccountActionPage action={account} token={params().get('token') || ''} />;
  }
  if (!isAuthenticated && !isShowcase && params().get('view') === 'login') {
    return (
      <div className="min-h-screen bg-[#f4f7fb]">
        {loadError && <div role="alert" className="p-3 text-center text-sm text-rose-700">{loadError} <button onClick={() => void refresh()} className="underline">Retry</button></div>}
        <LoginPage />
        <ToastContainer />
      </div>
    );
  }
  if (user.canParticipate === false) {
    return <><ActivateAccount onSignOut={logout} /><ToastContainer /></>;
  }
  const openAccount = () => {
    if (isShowcase) return;
    if (isAuthenticated) setActiveTab('profile');
    else navigate({ view: 'login' });
  };

  // Filter posts based on active tab and filters
  const filterSubject = activeTab === 'feed' ? params().get('subject') : null;
  const subject = ratingSubjects.find(subject => subject.id === filterSubject);
  const matchingPosts = posts.filter(post => {
    if (!post) return false;
    // If on Polls tab, show only polls
    if (activeTab === 'polls' && post.type !== 'poll') {
      return false;
    }
    if (activeTab === 'feed' && contentType === 'poll' && post.type !== 'poll') return false;
    if (activeTab === 'feed' && contentType === 'battle' && post.type !== 'battle') return false;
    if (activeTab === 'feed' && contentType === 'rating' && post.type !== 'rating') return false;
    if (activeTab === 'feed' && contentType === 'discussion' && (post.poll || post.rating)) return false;
    if (filterSubject && post.rating?.id !== filterSubject) return false;
    // Phalanx filter
    if (activePhalanxId && post.phalanxId !== activePhalanxId) {
      return false;
    }
    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchTitle = (post.title || '').toLowerCase().includes(q);
      const matchContent = (post.content || '').toLowerCase().includes(q);
      const matchAuthor = (post.author.displayName || post.author.username).toLowerCase().includes(q);
      const matchQuestion = post.poll?.question.toLowerCase().includes(q);
      const matchSubject = post.rating?.name.toLowerCase().includes(q);
      const matchTag = Array.isArray(post.tags) && post.tags.some(t => String(t || '').toLowerCase().includes(q));
      if (!matchTitle && !matchContent && !matchAuthor && !matchQuestion && !matchSubject && !matchTag) {
        return false;
      }
    }
    return true;
  });

  const filteredPosts = orderFeed(matchingPosts, feedSort, user.joinedPhalanxes);

  const activePhalanx = phalanxes.find(p => p.id === activePhalanxId);

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-800 flex flex-col font-sans antialiased">
      {/* Phone Header */}
      <Header onOpenProfile={openAccount} />

      {/* Main Container max-w-md for phone optimization */}
      <main className="flex-1 max-w-2xl mx-auto w-full px-3 py-3">
        {isShowcase && <aside aria-label="Showcase information" className="mb-3 rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs text-slate-700">
          <strong className="text-[#0055a2]">Read-only course showcase</strong>
          <p className="mt-0.5">Browse sample posts, poll results, and ratings.</p>
        </aside>}
        {isCourseDemo && <aside aria-label="Course demo information" className="mb-3 rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs text-slate-700">
          <strong className="text-[#0055a2]">Course demo</strong>
          <p className="mt-0.5">Browse as a guest or sign in to participate. {firebaseAuth
            ? 'Posts, votes, and profile changes reset when the service restarts. You can sign in again with the same account.'
            : 'Demo accounts and posts reset when the service restarts.'}</p>
        </aside>}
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
        ) : activeTab === 'rankings' ? <RatingRankings /> : activeTab === 'moderation' ? (
          user.canModerate ? <ModerationTab /> : <p role="status" className="p-4 text-sm">Moderator access is required.</p>
        ) : activeTab === 'profile' && isAuthenticated ? (
          params().get('profile') ? <PublicProfileTab key={params().get('profile')} username={params().get('profile')!} /> : <ProfileTab />
        ) : (
          /* Feed & Polls View */
          <div className="space-y-3 pb-24">
            {activeTab === 'feed' && <button onClick={() => setActiveTab('rankings')} className="rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs font-bold text-[#0055a2]">Rating rankings</button>}
            {activeTab === 'feed' && user.canModerate && <button onClick={() => setActiveTab('moderation')} className="ml-2 rounded-lg border border-blue-100 bg-white px-3 py-2 text-xs font-bold text-[#0055a2]">Moderation</button>}
            {filterSubject && <div className="flex items-center justify-between gap-2 rounded-xl border border-blue-100 bg-white p-3 text-xs">
              <span>Rating topics for {subject?.name || 'this subject'}</span>
              <button onClick={() => navigate({ subject: null })} className="font-semibold text-[#0055a2] underline">Show all subjects</button>
            </div>}
            {/* Sort Sub-bar */}
            <div className="flex flex-wrap gap-2 items-center justify-between px-1 text-xs">
              <div className="flex flex-wrap items-center gap-1" aria-label="Feed order">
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
                {([
                  ['hot', 'Popular'],
                  ['weekly', 'This week'],
                  ['recommended', 'For you'],
                ] as const).filter(([sort]) => !isShowcase || sort !== 'recommended').map(([sort, label]) => <button
                  key={sort}
                  type="button"
                  onClick={() => setFeedSort(sort)}
                  aria-pressed={feedSort === sort}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${feedSort === sort ? 'bg-blue-100 text-[#0055a2]' : 'text-slate-500'}`}
                >{label}</button>)}
              </div>

              {activeTab === 'feed' ? <label className="text-xs text-slate-600">Content type <select aria-label="Content type" value={contentType} onChange={event => navigate({ type: event.target.value === 'all' ? null : event.target.value, subject: null })} className="ml-1 rounded-lg border border-slate-200 bg-white p-1"><option value="all">All types</option><option value="discussion">Discussion</option><option value="poll">Poll</option><option value="battle">Battle</option><option value="rating">Rating</option></select></label> : <span className="text-xs text-slate-500">Open and closed polls</span>}
            </div>
            {!isShowcase && feedSort === 'recommended' && <p className="px-1 text-xs text-slate-600">
              {user.joinedPhalanxes.length ? 'Topics from your interests, mixed with popular topics.' : 'Showing popular topics. Choose interests in SJSU Hub to personalize this feed.'}
            </p>}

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
                <p className="text-xs text-slate-500">{isShowcase ? 'Try a different category or search.' : 'Be the first Spartan to share something in this feed.'}</p>
                {!isShowcase && <button
                  onClick={() => isAuthenticated ? openCreatePost('text') : openAccount()}
                  className="px-4 py-2 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white font-bold text-xs"
                >
                  {isAuthenticated ? 'Create Post' : 'Sign in to post'}
                </button>}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        signedIn={isAuthenticated}
        showAccount={!isShowcase}
        onSelectTab={(tab) => {
          if (tab === 'profile') openAccount();
          else setActiveTab(tab);
        }}
        openCreate={() => openCreatePost('text')}
      />

      {/* Modals */}
      <PostDetailModal />
      <CreatePostModal />
      {editingPost && <EditPostModal key={editingPost.id} post={editingPost} />}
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
