import { ExternalLink, Video } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { resolveNewsVideoPlayback } from '../utils/courseMedia';

interface NewsVideoPlayerProps {
  url: string | undefined | null;
  poster?: string;
  title?: string;
  /** Extra classes appended to the player wrapper (without changing its aspect ratio). */
  className?: string;
}

/**
 * Inline news video player. Uploaded MP4/WEBM files play right where they are
 * rendered using the browser's complete native control bar (play/pause, seek,
 * volume, playback speed, fullscreen, picture-in-picture, etc.).
 */
export function NewsVideoPlayer({ url, poster, title, className = '' }: NewsVideoPlayerProps) {
  const { lang } = useApp();
  const playback = resolveNewsVideoPlayback(url);
  if (!playback) return null;

  if (playback.mode === 'embed') {
    return (
      <div className={`w-full aspect-video rounded-xl overflow-hidden border border-slate-200 bg-black ${className}`}>
        <iframe
          src={playback.src}
          title={title || (lang === 'ar' ? 'فيديو الخبر' : 'News video')}
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }

  if (playback.mode === 'video') {
    return (
      <div className={`w-full aspect-video rounded-xl overflow-hidden border border-slate-200 bg-black ${className}`}>
        <video
          key={playback.src}
          src={playback.src}
          poster={poster || undefined}
          controls
          playsInline
          preload="metadata"
          aria-label={title || (lang === 'ar' ? 'فيديو الخبر' : 'News video')}
          className="w-full h-full bg-black object-contain"
        >
          {lang === 'ar' ? 'متصفحك لا يدعم تشغيل الفيديو.' : 'Your browser does not support video playback.'}
        </video>
      </div>
    );
  }

  return (
    <div
      className={`w-full rounded-xl border border-slate-200 bg-[#0B1D36] text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-4 ${className}`}
    >
      <div className="flex items-center gap-3 text-start">
        <Video className="w-5 h-5 text-[#D4AF37] shrink-0" aria-hidden="true" />
        <div>
          <p className="text-sm font-bold">
            {lang === 'ar' ? 'فيديو الخبر متاح على منصة خارجية' : 'News video is hosted on an external platform'}
          </p>
          <p className="text-[11px] text-slate-300 break-all" dir="ltr">
            {playback.src}
          </p>
        </div>
      </div>
      <a
        href={playback.src}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors shrink-0"
      >
        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{lang === 'ar' ? 'مشاهدة الفيديو' : 'Watch Video'}</span>
      </a>
    </div>
  );
}
