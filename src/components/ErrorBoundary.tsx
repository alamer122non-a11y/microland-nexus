import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error.' };
  }

  componentDidCatch(error: Error) {
    console.error('MicroLand Nexus ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#071426] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#102C50]/60 border border-white/10 rounded-xl p-8">
            <p className="text-xs font-mono-tabular text-[#D4AF37] mb-2">500 · SYSTEM RECOVERY</p>
            <h1 className="text-2xl font-bold mb-3">A system interruption occurred</h1>
            <p className="text-sm text-slate-300 mb-6 leading-relaxed">
              We encountered an unexpected runtime condition while rendering this view. No data was lost.
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-5 py-2.5 bg-[#D4AF37] text-[#071426] font-semibold text-sm rounded-lg hover:bg-[#E5C158] transition-colors"
            >
              Return to MicroLand Nexus
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
