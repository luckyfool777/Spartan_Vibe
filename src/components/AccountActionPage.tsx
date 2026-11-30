import { useState, type FormEvent, type ReactNode } from 'react';
import { api } from '../api';
import { PasswordInput } from './PasswordInput';
import { EnglishForm } from './EnglishForm';

const primary = 'rounded-xl bg-[#0055a2] px-4 py-2 text-sm font-bold text-white disabled:opacity-45';

function AccountPanel({ title, children }: { title: string; children: ReactNode }) {
  return <main className="grid min-h-screen place-items-center p-4">
    <section className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 text-sm">
      <h1 className="text-lg font-bold text-[#0055a2]">{title}</h1>
      {children}
    </section>
  </main>;
}

export function ActivateAccount({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function requestLink() {
    setPending(true);
    setError('');
    try {
      setNotice((await api.requestVerification()).message);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  return <AccountPanel title="Activate your Spartan Vibe account">
    <p>Verify your email and accept the community rules to join the conversation.</p>
    <p className="text-slate-600">For a local test, open the latest matching JSON message in <code>server/.data/outbox/</code> and paste its <code>link</code> into your browser.</p>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    <button className={primary} disabled={pending} onClick={requestLink}>{pending ? 'Preparing…' : 'Request verification link'}</button>
    <div className="flex flex-wrap gap-4">
      <a href="/" className="underline">Check activation status</a>
      <button onClick={onSignOut} className="underline">Sign out</button>
    </div>
  </AccountPanel>;
}

export function AccountActionPage({ action, token }: { action: 'verify' | 'reset'; token: string }) {
  const isVerification = action === 'verify';
  const [accepted, setAccepted] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!token || pending) return;
    if (!isVerification && password !== confirmation) {
      setError('Enter the same password in both fields.');
      return;
    }
    setPending(true);
    setError('');
    try {
      if (isVerification) await api.verifyEmail(token);
      else await api.resetPassword(token, password);
      window.history.replaceState({}, '', '/');
      setDone(true);
      setPassword('');
      setConfirmation('');
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setPending(false);
    }
  }

  return <AccountPanel title={isVerification ? 'Verify your email' : 'Reset your password'}>
    {done ? <p role="status">{isVerification ? 'Your email is verified and your account is active.' : 'Your password has been updated. Sign in with your new password.'}</p>
      : !token ? <p role="alert">This link is incomplete. Request a new link.</p>
      : <EnglishForm className="space-y-4" onSubmit={submit}>
        {isVerification ? <>
          <p>Respect other students, keep their personal information private, and avoid spam and harassment.</p>
          <label className="flex items-center gap-2"><input type="checkbox" required checked={accepted} onChange={event => setAccepted(event.target.checked)} /> I accept the community rules.</label>
        </> : <>
          <div className="space-y-1"><label htmlFor="reset-password">New password</label><PasswordInput id="reset-password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></div>
          <div className="space-y-1"><label htmlFor="reset-confirmation">Confirm password</label><PasswordInput id="reset-confirmation" required minLength={8} maxLength={128} autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></div>
        </>}
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <button type="submit" disabled={pending || (isVerification && !accepted)} className={primary}>
          {pending ? 'Saving…' : isVerification ? 'Verify and activate' : 'Save new password'}
        </button>
      </EnglishForm>}
    <a href="/" className="inline-block font-semibold text-[#0055a2] underline">Return to Spartan Vibe</a>
  </AccountPanel>;
}
