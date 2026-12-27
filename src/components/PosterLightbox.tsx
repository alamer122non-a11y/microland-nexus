import { useEffect } from 'react';
import { X } from 'lucide-react';

interface PosterLightboxProps {
  url: string;
  title: string;
  onClose: () => void;
  closeLabel?: string;
}

export function PosterLightbox({ url, title, onClose, closeLabel = 'Close' }: PosterLightboxProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[120] bg-[#020817]/90 backdrop-blur-sm p-4 sm:p-8 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col items-center gap-3 max-w-full max-h-full"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="w-full flex items-center justify-between gap-4 text-white">
          <p className="text-xs sm:text-sm font-semibold text-slate-200 line-clamp-1">{title}</p>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <img
          src={url}
          alt={title}
          className="max-h-[80vh] w-auto max-w-[92vw] rounded-xl border border-white/15 shadow-2xl object-contain bg-[#071426]"
        />
      </div>
    </div>
  );
}
