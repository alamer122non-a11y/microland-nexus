import { useState } from 'react';
import { Layers } from 'lucide-react';

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function SafeImage({ src, alt, className = 'w-full h-full object-cover object-top', fallbackTitle }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className="w-full h-full min-h-[180px] bg-gradient-to-br from-[#071426] via-[#102C50] to-[#0B1D36] flex flex-col items-center justify-center p-6 text-center text-white/85"
        role="img"
        aria-label={alt}
      >
        <Layers className="w-8 h-8 text-[#D4AF37] mb-2" aria-hidden="true" />
        <span className="text-xs font-medium tracking-wide text-slate-300 line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
