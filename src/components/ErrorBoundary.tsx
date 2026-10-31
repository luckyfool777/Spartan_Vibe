import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw, AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Spartan Vibe error caught by ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    try {
      localStorage.clear();
    } catch (e) {
      console.error(e);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f4f7fb] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-sm w-full bg-white p-6 rounded-3xl border border-slate-200 shadow-lg space-y-4">
            <div className="w-12 h-12 rounded-full bg-blue-50 text-[#0055a2] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-[#0055a2]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 font-spartan">
                Spartan Vibe Reconnecting
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                A temporary display hiccup occurred. Tap below to reload the campus feed with fresh state.
              </p>
            </div>
            <button
              onClick={this.handleReset}
              className="w-full py-2.5 rounded-full bg-[#0055a2] hover:bg-[#004585] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset & Reload Feed</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
