import React from 'react';
import { useApp } from '../context/AppContext';
import { ShieldCheck, Info, Flame, Sparkles } from 'lucide-react';

export const ToastContainer: React.FC = () => {
  const { toasts } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 inset-x-4 z-50 flex flex-col gap-2 max-w-md mx-auto pointer-events-none">
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`pointer-events-auto p-3.5 rounded-2xl border shadow-xl flex items-start gap-3 backdrop-blur-md animate-in slide-in-from-bottom-3 duration-200 ${
            toast.type === 'war'
              ? 'bg-white border-[#e5a823] text-slate-800 shadow-[#e5a823]/20'
              : toast.type === 'success'
              ? 'bg-white border-emerald-300 text-slate-800 shadow-emerald-100'
              : 'bg-white border-blue-200 text-slate-800 shadow-blue-100'
          }`}
        >
          <div className="p-1.5 rounded-xl bg-blue-50 text-[#0055a2] shrink-0 mt-0.5">
            {toast.type === 'war' ? (
              <Flame className="w-4 h-4 text-[#e5a823]" />
            ) : toast.type === 'success' ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#0055a2]" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold font-spartan text-slate-900">
              {toast.title}
            </div>
            {toast.message && (
              <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                {toast.message}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
