import { useState, type ComponentPropsWithoutRef } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

type Props = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'className'> & { id: string };

export function PasswordInput({ id, ...input }: Props) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return <div className="relative">
    <Lock aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    <input {...input} id={id} type={visible ? 'text' : 'password'} autoCapitalize="none" spellCheck={false}
      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-12 text-xs text-slate-900 focus:border-[#0055a2] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0055a2]" />
    <button type="button" aria-controls={id} aria-label={visible ? 'Hide password' : 'Show password'}
      disabled={input.disabled} onClick={() => setVisible(value => !value)}
      className="absolute right-1 top-1/2 grid h-8 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#0055a2] focus-visible:outline-2 focus-visible:outline-[#0055a2] disabled:opacity-50">
      <Icon aria-hidden="true" className="h-4 w-4" />
    </button>
  </div>;
}
