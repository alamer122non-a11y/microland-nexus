import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Film,
  Link2,
  Lock,
  Music,
  Presentation,
} from 'lucide-react';
import type { AudioCourse, AudioEpisode, CourseResourceKind, Language } from '../types/nexus';
import {
  MAX_INLINE_VIDEO_DURATION_SEC,
  collectCourseResources,
  formatClock,
  formatFileSize,
  getResourceKindLabel,
  getSlidesEmbedUrl,
  getVideoEmbedUrl,
  isCourseResourceDownloadAllowed,
  isDirectAudioUrl,
  isDirectVideoUrl,
  isPdfUrl,
  toAbsoluteUrl,
} from '../utils/courseMedia';

interface CourseMediaResourcesProps {
  course: AudioCourse;
  episode?: AudioEpisode | null;
  lang: Language;
}

function KindIcon({ kind, className }: { kind: CourseResourceKind; className?: string }) {
  if (kind === 'video') return <Film className={className} aria-hidden="true" />;
  if (kind === 'slides') return <Presentation className={className} aria-hidden="true" />;
  if (kind === 'pdf') return <FileText className={className} aria-hidden="true" />;
  if (kind === 'audio') return <Music className={className} aria-hidden="true" />;
  if (kind === 'download') return <Download className={className} aria-hidden="true" />;
  return <Link2 className={className} aria-hidden="true" />;
}

export function CourseMediaResources({ course, episode, lang }: CourseMediaResourcesProps) {
  const resources = useMemo(() => collectCourseResources(course, episode), [course, episode]);
  const resourceKey = resources.map((r) => `${r.id}|${r.kind}|${r.url}`).join('::');
  const [activeId, setActiveId] = useState<string>('');

  useEffect(() => {
    setActiveId((prev) => {
      if (prev && resources.some((r) => r.id === prev)) return prev;
      return resources[0]?.id || '';
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resourceKey]);

  if (resources.length === 0) return null;

  const active = resources.find((r) => r.id === activeId) || resources[0];
  const activeTitle = lang === 'ar' ? active.titleAr : active.titleEn;
  const origin = typeof window !== 'undefined' ? window.location.origin : undefined;
  const absoluteUrl = toAbsoluteUrl(active.url, origin) || active.url;
  const isDownloadResource =
    active.kind === 'download' ||
    (active.kind === 'video' && (active.durationSec || 0) > MAX_INLINE_VIDEO_DURATION_SEC);
  const canDownload = isCourseResourceDownloadAllowed(active.kind);
  const fileMeta = [
    getResourceKindLabel(active.kind, lang),
    active.kind === 'download' ? getResourceKindLabel('video', lang) : '',
    active.fileName,
    active.durationSec ? formatClock(active.durationSec) : '',
    formatFileSize(active.sizeBytes),
  ]
    .filter(Boolean)
    .join(' · ');

  const renderPreview = () => {
    if (isDownloadResource) {
      return (
        <div className="rounded-xl bg-[#0B1D36] border border-white/10 p-6 text-center space-y-3">
          <Download className="w-8 h-8 text-[#D4AF37] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-white">
            {lang === 'ar'
              ? 'فيديو طويل (أكثر من 30 دقيقة) — للمشاهدة فقط'
              : 'Long video (over 30 minutes) — view only'}
          </p>
          <p className="text-xs text-slate-300">
            {lang === 'ar'
              ? 'تشغيل الفيديو متاح من الرابط أدناه، لكن تنزيل الفيديو غير متاح.'
              : 'You can watch the video from the link below, but video downloads are disabled.'}
          </p>
          <p className="text-xs text-slate-400 break-all" dir="ltr">
            {active.url}
          </p>
          <a
            href={absoluteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ar' ? 'مشاهدة الفيديو' : 'Watch Video'}</span>
          </a>
        </div>
      );
    }

    if (active.kind === 'video') {
      const embedUrl = getVideoEmbedUrl(active.url);
      if (embedUrl) {
        return (
          <iframe
            key={`${active.id}-embed`}
            src={embedUrl}
            title={activeTitle}
            className="w-full aspect-video rounded-xl border-0 bg-black"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        );
      }
      if (isDirectVideoUrl(active.url) || (active.mimeType || '').startsWith('video/')) {
        return (
          <video
            key={`${active.id}-video`}
            controls
            controlsList="nodownload"
            disablePictureInPicture
            playsInline
            preload="metadata"
            onContextMenu={(e) => e.preventDefault()}
            className="w-full aspect-video rounded-xl bg-black"
            src={active.url}
          >
            {lang === 'ar' ? 'متصفحك لا يدعم تشغيل الفيديو.' : 'Your browser does not support video playback.'}
          </video>
        );
      }
      return (
        <div className="rounded-xl bg-[#0B1D36] border border-white/10 p-6 text-center space-y-3">
          <Film className="w-8 h-8 text-[#D4AF37] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-white">
            {lang === 'ar' ? 'هذا الفيديو مستضاف على منصة خارجية.' : 'This video is hosted on an external platform.'}
          </p>
          <p className="text-xs text-slate-300 break-all" dir="ltr">
            {active.url}
          </p>
          <a
            href={active.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'ar' ? 'مشاهدة الفيديو' : 'Watch Video'}</span>
          </a>
        </div>
      );
    }

    if (active.kind === 'slides' || active.kind === 'pdf') {
      const previewUrl =
        active.kind === 'slides'
          ? getSlidesEmbedUrl(active.url, origin)
          : isPdfUrl(active.url)
            ? active.url
            : getSlidesEmbedUrl(active.url, origin);
      if (previewUrl) {
        return (
          <iframe
            key={`${active.id}-${active.kind}`}
            src={previewUrl}
            title={activeTitle}
            className="w-full h-[430px] sm:h-[520px] rounded-xl border border-slate-200 bg-white"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        );
      }
      return (
        <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-6 text-center space-y-3">
          <FileText className="w-8 h-8 text-[#8A6A10] mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#071426]">
            {active.kind === 'pdf'
              ? lang === 'ar'
                ? 'لا تتوفر معاينة مباشرة لملف PDF، يمكنك فتحه أو تحميله.'
                : 'Inline preview is unavailable for this PDF. Open or download it instead.'
              : lang === 'ar'
                ? 'لا تتوفر معاينة مباشرة لهذا العرض التقديمي، وتنزيل ملفات PowerPoint غير متاح.'
                : 'Inline preview is unavailable for this presentation, and PowerPoint downloads are disabled.'}
          </p>
          {active.kind === 'pdf' && (
            <a
              href={active.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#071426] text-white text-xs font-bold hover:bg-[#102C50] transition-colors"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'فتح الملف' : 'Open File'}</span>
            </a>
          )}
        </div>
      );
    }

    if (active.kind === 'audio' || isDirectAudioUrl(active.url)) {
      return (
        <div className="rounded-xl bg-[#0B1D36] border border-white/10 p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
            <Music className="w-4 h-4" aria-hidden="true" />
            <span>{getResourceKindLabel('audio', lang)}</span>
          </div>
          <audio key={`${active.id}-audio`} controls preload="metadata" src={active.url} className="w-full">
            {lang === 'ar' ? 'متصفحك لا يدعم تشغيل الصوت.' : 'Your browser does not support audio playback.'}
          </audio>
        </div>
      );
    }

    return (
      <div className="rounded-xl bg-[#0B1D36] border border-white/10 p-6 text-center space-y-3">
        <Link2 className="w-8 h-8 text-[#D4AF37] mx-auto" aria-hidden="true" />
        <p className="text-sm font-semibold text-white">
          {lang === 'ar' ? 'رابط مرفق بالدورة' : 'Resource attached to the course'}
        </p>
        <p className="text-xs text-slate-300 break-all" dir="ltr">
          {active.url}
        </p>
        <a
          href={active.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] transition-colors"
        >
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
          <span>{lang === 'ar' ? 'فتح الرابط' : 'Open Link'}</span>
        </a>
      </div>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#071426]">
            {lang === 'ar' ? 'وسائط الدورة: فيديو وعروض تقديمية وملفات PDF' : 'Course Media: Videos, Slides & PDFs'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ar'
              ? 'اختر أحد المرفقات لعرضها أو مشاهدتها. التحميل متاح لملفات PDF فقط.'
              : 'Select an attachment to preview or watch. Downloads are available for PDF files only.'}
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-bold text-[#8A6A10] bg-[#F8FAFC] border border-slate-200 rounded-lg px-2.5 py-1">
          {resources.length} {lang === 'ar' ? 'ملف' : 'files'}
        </span>
      </div>

      {([
        { key: 'videos', labelAr: 'الفيديوهات', labelEn: 'Videos', kinds: ['video', 'download'] },
        { key: 'slides', labelAr: 'العروض التقديمية (PowerPoint)', labelEn: 'PowerPoint Presentations', kinds: ['slides'] },
        { key: 'pdf', labelAr: 'ملفات PDF', labelEn: 'PDF Files', kinds: ['pdf'] },
        { key: 'other', labelAr: 'روابط أخرى', labelEn: 'Other Links', kinds: ['audio', 'link'] },
      ] as Array<{ key: string; labelAr: string; labelEn: string; kinds: CourseResourceKind[] }>).map((group) => {
        const items = resources.filter((r) => group.kinds.includes(r.kind));
        if (items.length === 0) return null;
        return (
          <div key={group.key} className="space-y-2">
            <h4 className="text-[11px] font-bold text-[#8A6A10] flex items-center gap-1.5">
              <KindIcon kind={group.kinds[0]} className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? group.labelAr : group.labelEn}</span>
              <span className="font-mono-tabular text-slate-500">({items.length})</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {items.map((r) => {
                const selected = r.id === active.id;
                const title = lang === 'ar' ? r.titleAr : r.titleEn;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setActiveId(r.id)}
                    className={`text-start rounded-xl border p-3 flex items-center gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#D4AF37] bg-[#071426] text-white'
                        : 'border-slate-200 bg-[#F8FAFC] text-[#071426] hover:border-[#D4AF37]/70'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        selected ? 'bg-[#D4AF37] text-[#071426]' : 'bg-white text-[#8A6A10] border border-slate-200'
                      }`}
                    >
                      <KindIcon kind={r.kind} className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold truncate">{title}</span>
                      <span className={`block text-[11px] mt-0.5 truncate ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                        {getResourceKindLabel(r.kind, lang)}
                        {r.scope === 'episode'
                          ? ` · ${lang === 'ar' ? 'مرفق بالحلقة' : 'Episode attachment'}`
                          : ''}
                        {r.durationSec ? ` · ${formatClock(r.durationSec)}` : ''}
                        {r.sizeBytes ? ` · ${formatFileSize(r.sizeBytes)}` : ''}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="space-y-3">
        {renderPreview()}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#071426] truncate">{activeTitle}</p>
            <p className="text-[11px] text-slate-500">{fileMeta}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(active.kind === 'pdf' || active.kind === 'audio' || active.kind === 'link') && (
              <a
                href={active.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#071426] hover:border-[#D4AF37] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'فتح في نافذة جديدة' : 'Open in new tab'}</span>
              </a>
            )}
            {canDownload ? (
              <a
                href={absoluteUrl}
                download={active.fileName || undefined}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-semibold hover:bg-[#102C50] transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'تحميل ملف PDF' : 'Download PDF'}</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {lang === 'ar'
                    ? 'للعرض فقط — تنزيل الفيديو وPowerPoint غير متاح'
                    : 'View only — video and PowerPoint downloads are disabled'}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
