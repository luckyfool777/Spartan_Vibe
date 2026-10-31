import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SJSU_USERS } from '../data/initialData';
import { UserAvatar } from './UserAvatar';
import { Lock, User, ArrowRight, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useApp();
  const [selectedUsername, setSelectedUsername] = useState<string>('skye');
  const [customUsername, setCustomUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('••••••••');
  const [loginMethod, setLoginMethod] = useState<'quick' | 'credentials'>('quick');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const handleQuickLogin = (username: string) => {
    login(username);
  };

  const handleCredentialsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = (customUsername || selectedUsername).trim().toLowerCase();
    
    // Check if the username is one of the 4 approved Spartans
    const matchedUser = SJSU_USERS.find(
      u => u.username.toLowerCase() === cleanUser || u.displayName.toLowerCase() === cleanUser
    );

    if (matchedUser) {
      setErrorMessage('');
      login(matchedUser.username);
    } else {
      setErrorMessage(`Please choose one of the 4 campus Spartans: Skye, Hoang, Jingfu, or Meron.`);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex flex-col justify-between items-center px-4 py-8 antialiased selection:bg-[#0055a2]/20 selection:text-[#0055a2]">
      {/* Top Banner / SJSU Branding */}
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
            One.SJSU
          </span>
        </div>
        <p className="text-xs text-slate-500 font-medium">
          San José State University Campus Community
        </p>
      </div>

      {/* Main Login Card (Phone Optimized) */}
      <div className="w-full max-w-sm bg-white rounded-3xl p-5 border border-slate-200/90 shadow-sm my-4 space-y-4">
        {/* Tab switch between 1-Tap Quick Select & Spartan ID */}
        <div className="flex rounded-full bg-slate-100 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setLoginMethod('quick');
              setErrorMessage('');
            }}
            className={`flex-1 py-1.5 rounded-full transition-all flex items-center justify-center gap-1.5 ${
              loginMethod === 'quick'
                ? 'bg-white text-[#0055a2] shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#e5a823]" />
            <span>Select Spartan (4)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMethod('credentials');
              setErrorMessage('');
            }}
            className={`flex-1 py-1.5 rounded-full transition-all flex items-center justify-center gap-1.5 ${
              loginMethod === 'credentials'
                ? 'bg-white text-[#0055a2] shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Spartan ID Pass</span>
          </button>
        </div>

        {/* Error notification if applicable */}
        {errorMessage && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span className="leading-snug">{errorMessage}</span>
          </div>
        )}

        {loginMethod === 'quick' ? (
          /* 1-Tap Spartan Account Selectors */
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1">
              Choose your Spartan account:
            </div>

            <div className="space-y-2">
              {SJSU_USERS.map((spartan) => (
                <button
                  key={spartan.username}
                  type="button"
                  onClick={() => handleQuickLogin(spartan.username)}
                  className="w-full p-3 rounded-2xl border border-slate-200 hover:border-[#0055a2] hover:bg-blue-50/50 bg-white transition-all text-left flex items-center justify-between group active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar name={spartan.displayName} size="md" />
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-slate-900 group-hover:text-[#0055a2] flex items-center gap-1.5 truncate">
                        <span>{spartan.displayName}</span>
                        <span className="text-[10px] text-slate-400 font-normal">
                          u/{spartan.username}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {spartan.bio}
                      </div>
                    </div>
                  </div>

                  <div className="pl-2 shrink-0 flex items-center text-[#0055a2]">
                    <span className="text-[10px] font-mono font-bold mr-1 text-[#e5a823]">
                      {(spartan.gloryKarma ?? 0).toLocaleString()} ⚔️
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#0055a2] transition-colors" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* Credentials Form */
          <form onSubmit={handleCredentialsSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Spartan ID / Username
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={customUsername}
                  onChange={(e) => setCustomUsername(e.target.value)}
                  placeholder="e.g. skye, hoang, jingfu, meron"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#0055a2] focus:ring-1 focus:ring-[#0055a2]"
                />
              </div>
              {/* Quick suggestion pills */}
              <div className="flex items-center gap-1 mt-1.5">
                <span className="text-[10px] text-slate-400">Available:</span>
                {SJSU_USERS.map(u => (
                  <button
                    key={u.username}
                    type="button"
                    onClick={() => setCustomUsername(u.username)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-100 text-[#0055a2] transition-colors"
                  >
                    {u.displayName}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                SJSU One-Pass Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter Spartan Password"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#0055a2] focus:ring-1 focus:ring-[#0055a2]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded border-slate-300 text-[#0055a2] focus:ring-[#0055a2]"
                />
                <span className="text-[11px]">Remember Spartan ID</span>
              </label>
              <button
                type="button"
                onClick={() => handleQuickLogin('skye')}
                className="text-[11px] font-bold text-[#0055a2] hover:underline"
              >
                Help?
              </button>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-xs active:scale-95"
            >
              <ShieldCheck className="w-4 h-4 text-[#e5a823]" />
              <span>Sign In to Spartan Vibe</span>
            </button>
          </form>
        )}

        {/* Fast Bypass / Continue as Skye */}
        <div className="pt-2 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={() => handleQuickLogin('skye')}
            className="text-xs font-bold text-[#0055a2] hover:text-[#004585] hover:underline inline-flex items-center gap-1"
          >
            <span>Continue as Skye (Senior Spartan)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Footer Info */}
      <footer className="w-full max-w-sm text-center space-y-1 pb-2">
        <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 font-semibold">
          <span>SJSU Spartan Pride</span>
          <span>•</span>
          <span className="text-[#0055a2]">Blue & Gold</span>
          <span>•</span>
          <span>Tower Hall 1857</span>
        </div>
        <div className="text-[10px] text-slate-400">
          Spartan Vibe — The Student Reddit for San José State University
        </div>
      </footer>
    </div>
  );
};
