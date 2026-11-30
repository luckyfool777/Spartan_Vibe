import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Bookmark, LogOut, Pencil } from 'lucide-react';
import { PostCard } from './PostCard';
import { UserAvatar } from './UserAvatar';
import { ImagePicker, useImageDraft } from './ImagePicker';
import { PasswordInput } from './PasswordInput';
import { EnglishForm } from './EnglishForm';

export const ProfileTab: React.FC = () => {
  const { user, posts, logout, updateProfile, closeAccount, setSelectedPost } = useApp();
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState('');
  const image = useImageDraft();
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [closing, setClosing] = useState(false);
  const [confirmClosure, setConfirmClosure] = useState(false);
  const [closurePassword, setClosurePassword] = useState('');
  const needsClosurePassword = user.id?.startsWith('firebase:');
  const [error, setError] = useState('');
  const savedPosts = posts.filter(post => user.savedPostIds.includes(post.id));
  const ownPosts = posts.filter(post => post.author.username === user.username);

  const startEditing = () => {
    setDisplayName(user.displayName);
    setBio(user.bio || '');
    const currentImage = user.avatar.startsWith('/api/media/') ? user.avatar : null;
    image.reset(currentImage);
    setAvatar(currentImage || !user.avatar ? Array.from(user.displayName)[0] : user.avatar);
    setError('');
    setIsEditing(true);
  };

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    if (!displayName.trim() || !avatar.trim()) {
      setError('Please enter a display name and avatar initial.');
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      const photo = await image.saveImage();
      const saved = await updateProfile({ displayName: displayName.trim(), bio: bio.trim(), avatar: photo || avatar.trim() });
      if (saved) { setIsEditing(false); image.reset(); }
      else setError('Profile was not saved. Your changes are still here; please try again.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to save profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const signOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setError('');
    try {
      await logout();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to sign out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      <section aria-label="Your profile" className="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs text-center">
        <div className="flex justify-center mb-2">
          <UserAvatar name={user.displayName} avatar={user.avatar} size="xl" className="shadow-md" />
        </div>
        <h2 className="font-spartan font-bold text-base text-slate-900">{user.displayName}</h2>
        <p className="text-xs text-slate-600 mt-1">@{user.username}</p>
        {user.joinedAt && <p className="text-xs text-slate-500 mt-1">Joined {new Date(user.joinedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>}
        {user.bio && <p className="text-xs text-slate-600 whitespace-pre-line break-words mt-3">{user.bio}</p>}
        {user.emailVerified && (
          <p className="text-[11px] text-slate-500 mt-3 break-all">
            Email verified
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-100">
          <div className="bg-blue-50/60 p-2.5 rounded-2xl border border-blue-100/60">
            <div className="text-lg font-black font-mono text-[#0055a2]">{posts.filter(post => post.author.username === user.username).length}</div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Your posts</div>
          </div>
          <div className="bg-amber-50/60 p-2.5 rounded-2xl border border-amber-100/60">
            <div className="text-lg font-black font-mono text-[#996500]">{user.joinedPhalanxes.length}</div>
            <div className="text-[10px] uppercase font-bold text-slate-500">Interests selected</div>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 mt-3">Choose your interests in Communities.</p>
        {!isEditing && (
          <button onClick={startEditing} className="w-full mt-3 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-[#0055a2] text-xs font-bold flex items-center justify-center gap-1.5">
            <Pencil className="w-4 h-4" /> Edit Profile
          </button>
        )}
      </section>

      {error && !confirmClosure && <p role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</p>}

      {isEditing && (
        <EnglishForm onSubmit={saveProfile} className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-[#0055a2]">Edit Profile</h3>
          <div>
            <label htmlFor="profile-name" className="block text-xs font-bold text-slate-700 mb-1">Display name</label>
            <input id="profile-name" value={displayName} onChange={event => setDisplayName(event.target.value)} required minLength={2} maxLength={30} disabled={isSaving} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="profile-avatar" className="block text-xs font-bold text-slate-700 mb-1">Avatar initial</label>
            <input id="profile-avatar" value={avatar} onChange={event => setAvatar(event.target.value)} required maxLength={1} disabled={isSaving} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm" />
          </div>
          <fieldset disabled={isSaving}>
            <ImagePicker label="Profile photo (optional)" draft={image} />
          </fieldset>
          <div>
            <label htmlFor="profile-bio" className="block text-xs font-bold text-slate-700 mb-1">About you</label>
            <textarea id="profile-bio" value={bio} onChange={event => setBio(event.target.value)} maxLength={500} rows={4} disabled={isSaving} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm resize-y" />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={isSaving} className="flex-1 rounded-full py-2 bg-[#0055a2] text-white text-xs font-bold disabled:opacity-50">{isSaving ? 'Saving…' : 'Save Changes'}</button>
            <button type="button" disabled={isSaving} onClick={() => { setIsEditing(false); image.reset(); setError(''); }} className="flex-1 rounded-full py-2 bg-slate-100 text-slate-700 text-xs font-bold disabled:opacity-50">Cancel</button>
          </div>
        </EnglishForm>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-bold text-[#0055a2]">Published topics</h3>
        {ownPosts.length === 0 ? <p className="text-xs text-slate-500">No topics published yet.</p> : <ul className="space-y-2">
          {ownPosts.map(post => <li key={post.id}><button className="text-left text-sm font-semibold hover:underline" onClick={() => setSelectedPost(post)}>{post.title}</button></li>)}
        </ul>}
      </section>

      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-[#0055a2]">
          <Bookmark className="w-4 h-4" /><span>Saved Posts ({savedPosts.length})</span>
        </div>
        {savedPosts.length > 0 ? savedPosts.map(post => <PostCard key={post.id} post={post} />) : (
          <div className="p-6 text-center rounded-2xl bg-white border border-slate-200 text-xs text-slate-500">No saved posts yet. Tap the bookmark icon on any post to save it here.</div>
        )}
      </div>

      <button onClick={signOut} disabled={isSigningOut || isSaving} className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50">
        <LogOut className="w-3.5 h-3.5" /><span>{isSigningOut ? 'Signing Out…' : 'Sign Out of Spartan Vibe'}</span>
      </button>
      {!user.id?.startsWith('demo-') && (confirmClosure ? <section className="space-y-3 rounded-xl border border-rose-200 bg-white p-4 text-sm">
        <p>Close this account permanently? Your published topics, votes and comments will remain under Deleted user.</p>
        {needsClosurePassword && <div className="space-y-1">
          <label htmlFor="closure-password">Confirm your password</label>
          <PasswordInput id="closure-password" value={closurePassword} onChange={event => setClosurePassword(event.target.value)} autoComplete="current-password" disabled={closing} />
        </div>}
        {error && <p role="alert" className="text-xs text-rose-700">{error}</p>}
        <button type="button" disabled={closing || (needsClosurePassword && !closurePassword)} className="mr-4 font-bold text-rose-700 disabled:opacity-50" onClick={async () => {
          setClosing(true);
          setError('');
          try { await closeAccount(needsClosurePassword ? closurePassword : undefined); }
          catch (error) { setError((error as Error).message); }
          finally { setClosing(false); }
        }}>{closing ? 'Closing…' : 'Confirm account closure'}</button>
        <button type="button" disabled={closing} onClick={() => { setConfirmClosure(false); setClosurePassword(''); setError(''); }}>Cancel</button>
      </section> : <button className="text-xs text-rose-700 underline" onClick={() => { setError(''); setConfirmClosure(true); }}>Close account</button>)}
    </div>
  );
};
