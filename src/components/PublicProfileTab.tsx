import { useEffect, useState } from 'react';
import { api, type PublicProfile } from '../api';
import { navigate } from '../lib/navigation';
import { UserAvatar } from './UserAvatar';

export function PublicProfileTab({ username }: { username: string }) {
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError('');
    void api.publicProfile(username).then(result => {
      if (active) setProfile(result.profile);
    }).catch(error => {
      if (active) setError(error.message);
    });
    return () => { active = false; };
  }, [username, attempt]);

  if (error) return <p role="alert" className="rounded-xl bg-white p-4 text-sm">{error} <button onClick={() => setAttempt(attempt + 1)} className="underline">Retry</button></p>;
  if (!profile) return <p role="status" className="p-4 text-sm">Loading profile…</p>;

  return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 pb-8">
    <div className="flex items-center gap-3">
      <UserAvatar name={profile.displayName} avatar={profile.avatar} size="lg" />
      <div>
        <h2 className="font-bold text-slate-900">{profile.displayName}</h2>
        <p className="text-xs text-slate-500">Joined {new Date(profile.joinedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</p>
      </div>
    </div>
    <h3 className="text-sm font-semibold text-slate-900">Published topics</h3>
    {profile.topics.length ? <ul className="space-y-2">
      {profile.topics.map(topic => <li key={topic.id}><button onClick={() => navigate({ post: topic.id })} className="text-left text-sm text-[#0055a2] hover:underline">{topic.title}</button></li>)}
    </ul> : <p className="text-sm text-slate-500">No topics published yet.</p>}
  </section>;
}
