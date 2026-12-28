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
      const isArabic = (() => {
        try {
          const saved = window.localStorage.getItem('microland-lang');
          if (saved === 'ar' || saved === 'en') return saved === 'ar';
        } catch {
          // Ignore storage access errors.
        }
        return document.documentElement.lang !== 'en';
      })();

      return (
        <div
          dir={isArabic ? 'rtl' : 'ltr'}
          className="min-h-screen bg-[#071426] text-white flex items-center justify-center p-6"
        >
          <div className="max-w-lg w-full bg-[#102C50]/60 border border-white/10 rounded-xl p-8">
            <p className="text-xs font-mono-tabular text-[#D4AF37] mb-2">
              {isArabic ? '500 · استعادة النظام' : '500 · SYSTEM RECOVERY'}
            </p>
            <h1 className="text-2xl font-bold mb-3">
              {isArabic ? 'حدث انقطاع مؤقت في النظام' : 'A system interruption occurred'}
            </h1>
            <p className="text-sm text-slate-300 mb-6 leading-relaxed">
              {isArabic
                ? 'واجهنا حالة غير متوقعة أثناء عرض هذه الصفحة. لم يتم فقدان أي بيانات.'
                : 'We encountered an unexpected runtime condition while rendering this view. No data was lost.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-5 py-2.5 bg-[#D4AF37] text-[#071426] font-semibold text-sm rounded-lg hover:bg-[#E5C158] transition-colors"
            >
              {isArabic ? 'العودة إلى منصة مايكرولاند' : 'Return to MicroLand Nexus'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
