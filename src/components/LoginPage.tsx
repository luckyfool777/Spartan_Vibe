import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AlertCircle, Lock, ShieldCheck, User } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login, register } = useApp();
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      if (isRegistering) {
        await register({ username: username.trim(), password, displayName: displayName.trim(), email: email.trim() });
      } else {
        await login(username.trim(), password);
      }
      setPassword('');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to sign in. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex flex-col justify-between items-center px-4 py-8 antialiased selection:bg-[#0055a2]/20 selection:text-[#0055a2]">
      <div className="w-full max-w-sm flex flex-col items-center text-center pt-2">
        <div className="p-3 rounded-2xl bg-white border border-slate-200/90 shadow-xs mb-3 flex items-center justify-center">
          <img
            src="/assets/aistudio/image_b3b44c78.png"
            alt="San José State University"
            className="h-10 w-auto object-contain"
          />
        </div>

        <div className="flex items-center gap-1.5 mb-1">
          <span className="font-spartan font-black text-xl text-[#0055a2] tracking-wide">
            Spartan Vibe
          </span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e5a823]/20 text-[#996500] border border-[#e5a823]/40">
            Campus Community
          </span>
        </div>
        <p className="text-xs text-slate-500 font-medium">
          San José State University Campus Community
        </p>
      </div>

      <div className="w-full max-w-sm bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm my-4 space-y-4">
        <div className="text-center space-y-1">
          <div className="w-10 h-10 mx-auto rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#0055a2]" />
          </div>
          <h1 className="font-spartan font-bold text-base text-[#0055a2]">
            Spartan ID Pass
          </h1>
          <p className="text-[11px] text-slate-500">
            {isRegistering ? 'Create your Spartan Vibe account.' : 'Sign in to your Spartan Vibe account.'}
          </p>
        </div>

        {errorMessage && (
          <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="account-username" className="block text-xs font-bold text-slate-700 mb-1">
              Username
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                id="account-username"
                required
                autoComplete="username"
                minLength={isRegistering ? 3 : undefined}
                maxLength={24}
                pattern={isRegistering ? '[a-zA-Z0-9_]+' : undefined}
                disabled={isSubmitting}
                value={username}
                onChange={event => setUsername(event.target.value)}
                placeholder="Enter your username"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#0055a2] focus:ring-1 focus:ring-[#0055a2]"
              />
            </div>
            {isRegistering && <p className="mt-1.5 text-[10px] text-slate-500">3–24 letters, numbers, or underscores.</p>}
          </div>

          {isRegistering && (
            <>
              <div>
                <label htmlFor="account-display-name" className="block text-xs font-bold text-slate-700 mb-1">Display name</label>
                <input id="account-display-name" required maxLength={60} autoComplete="nickname" value={displayName} onChange={event => setDisplayName(event.target.value)} disabled={isSubmitting} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50/70 focus:outline-none focus:border-[#0055a2]" />
              </div>
              <div>
                <label htmlFor="account-email" className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                <input id="account-email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} disabled={isSubmitting} className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50/70 focus:outline-none focus:border-[#0055a2]" />
                <p className="mt-1.5 text-[10px] text-slate-500">Email delivery and verification are not available yet.</p>
              </div>
            </>
          )}

          <div>
            <label htmlFor="account-password" className="block text-xs font-bold text-slate-700 mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="password"
                id="account-password"
                required
                minLength={isRegistering ? 8 : undefined}
                maxLength={128}
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                disabled={isSubmitting}
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#0055a2] focus:ring-1 focus:ring-[#0055a2]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-xs active:scale-95 disabled:opacity-50"
          >
            <ShieldCheck className="w-4 h-4 text-[#e5a823]" />
            <span>{isSubmitting ? 'Please wait…' : isRegistering ? 'Create Account' : 'Sign In to Spartan Vibe'}</span>
          </button>
        </form>

        <button type="button" disabled={isSubmitting} onClick={() => { setIsRegistering(value => !value); setErrorMessage(''); setPassword(''); }} className="w-full text-xs font-bold text-[#0055a2] hover:underline disabled:opacity-50">
          {isRegistering ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>

        <p className="text-[10px] text-center text-slate-400 border-t border-slate-100 pt-3">
          These are Spartan Vibe accounts. This app does not connect to SJSU authentication or verify student enrollment.
        </p>
        <details className="text-[10px] text-slate-500">
          <summary className="cursor-pointer">Local development sample accounts</summary>
          <p className="mt-1">skye, hoang, jingfu, meron · Password: SpartanDemo2026!</p>
        </details>
      </div>

      <footer className="w-full max-w-sm text-center space-y-1 pb-2">
        <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 font-semibold">
          <span>SJSU Spartan Pride</span>
          <span>•</span>
          <span className="text-[#0055a2]">Blue &amp; Gold</span>
          <span>•</span>
          <span>Tower Hall 1857</span>
        </div>
        <div className="text-[10px] text-slate-400">
          Spartan Vibe — Campus discussion, polls, and ratings
        </div>
      </footer>
    </div>
  );
};
