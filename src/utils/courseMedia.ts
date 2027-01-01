import type {
  AudioCourse,
  AudioEpisode,
  CourseResource,
  CourseResourceKind,
  Language,
} from '../types/nexus';
import { sanitizeExternalUrl } from './nexusLogic';

export const DEFAULT_AUDIO_BASE_PATH = '/media/courses/audio';

/** Maximum duration (seconds) for an inline/playable course video. Longer videos must use a download link. */
export const MAX_INLINE_VIDEO_DURATION_SEC = 30 * 60;

export const COURSE_RESOURCE_KINDS: CourseResourceKind[] = ['video', 'slides', 'pdf', 'audio', 'download', 'link'];

const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  pdf: 'application/pdf',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

export function normalizeUploadMimeType(fileName: string, declaredType?: string | null): string {
  const declared = (declaredType || '').trim().toLowerCase();
  if (declared && declared !== 'application/octet-stream' && declared !== 'binary/octet-stream') {
    return declared;
  }
  const ext = fileName.split('?')[0].split('#')[0].split('.').pop()?.toLowerCase() || '';
  return EXTENSION_MIME_MAP[ext] || declared || 'application/octet-stream';
}

export function getUrlExtension(url: string): string {
  const clean = (url || '').trim().split('?')[0].split('#')[0];
  const last = clean.split('/').pop() || '';
  const dot = last.lastIndexOf('.');
  if (dot < 0) return '';
  return last.slice(dot + 1).toLowerCase();
}

export function isPdfUrl(url: string): boolean {
  return getUrlExtension(url) === 'pdf' || /\.pdf(?:[?#]|$)/i.test(url || '');
}

/**
 * Registrants may download PDF files only. Videos, PowerPoint presentations
 * and external download links are view-only inside the studio.
 */
export function isCourseResourceDownloadAllowed(kind: CourseResourceKind): boolean {
  return kind === 'pdf';
}

export function isPowerPointUrl(url: string): boolean {
  const ext = getUrlExtension(url);
  return ext === 'ppt' || ext === 'pptx' || /\.(?:pptx?)(?:[?#]|$)/i.test(url || '');
}

export function isDirectVideoUrl(url: string): boolean {
  const clean = (url || '').trim();
  if (!clean) return false;
  if (getVideoEmbedUrl(clean)) return false;
  const ext = getUrlExtension(clean);
  return ['mp4', 'webm', 'ogg', 'ogv', 'mov', 'm4v'].includes(ext);
}

export function isDirectAudioUrl(url: string): boolean {
  const ext = getUrlExtension(url);
  return ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'oga', 'flac'].includes(ext);
}

export function getYouTubeId(url: string): string | null {
  const matches = [
    /youtu\.be\/([a-zA-Z0-9_-]{6,})/i,
    /youtube\.com\/watch\?(?:.*&)?v=([a-zA-Z0-9_-]{6,})/i,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/i,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{6,})/i,
    /youtube\.com\/live\/([a-zA-Z0-9_-]{6,})/i,
  ];
  for (const re of matches) {
    const m = url.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function getVimeoId(url: string): string | null {
  const m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return m?.[1] || null;
}

export function getGoogleDriveFileId(url: string): string | null {
  const m = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([a-zA-Z0-9_-]+)/i);
  return m?.[1] || null;
}

export function getGoogleSlidesId(url: string): string | null {
  const m = url.match(/docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/i);
  return m?.[1] || null;
}

export function isGoogleSlidesUrl(url: string): boolean {
  return Boolean(getGoogleSlidesId(url));
}

export function getVideoEmbedUrl(url: string): string | null {
  const clean = (url || '').trim();
  if (!clean) return null;
  const yt = getYouTubeId(clean);
  if (yt) return `https://www.youtube.com/embed/${yt}`;
  const vimeo = getVimeoId(clean);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo}`;
  const drive = getGoogleDriveFileId(clean);
  if (drive) return `https://drive.google.com/file/d/${drive}/preview`;
  const slides = getGoogleSlidesId(clean);
  if (slides) return `https://docs.google.com/presentation/d/${slides}/embed`;
  return null;
}

export interface NewsVideoPlayback {
  /** embed = external iframe player, video = native inline HTML5 player, link = external page link. */
  mode: 'embed' | 'video' | 'link';
  /** Ready-to-use video source, iframe src, or external link. */
  src: string;
}

/**
 * Resolves the news article video field into an inline playback strategy.
 * Uploaded MP4/WEBM files play in place with full native controls; supported
 * external hosts (YouTube, Vimeo, Google Drive) render in an inline iframe.
 */
export function resolveNewsVideoPlayback(
  url: string | undefined | null,
): NewsVideoPlayback | null {
  const safe = sanitizeExternalUrl(url);
  if (!safe) return null;
  const embedUrl = getVideoEmbedUrl(safe);
  if (embedUrl) return { mode: 'embed', src: embedUrl };
  if (
    isDirectVideoUrl(safe) ||
    /\.(?:mp4|webm|ogg|ogv|mov|m4v)(?:[?#]|$)/i.test(safe) ||
    safe.startsWith('/media/') ||
    safe.startsWith('/uploads/') ||
    /\/storage\/v1\/object\/(?:public|sign)\//i.test(safe)
  ) {
    return { mode: 'video', src: safe };
  }
  return { mode: 'link', src: safe };
}

export function toAbsoluteUrl(url: string, origin?: string): string | null {
  const clean = (url || '').trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.startsWith('//')) return `https:${clean}`;
  if (clean.startsWith('/')) {
    const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
    if (!base) return null;
    return `${base.replace(/\/+$/, '')}${clean}`;
  }
  return null;
}

export function getOfficeViewerUrl(url: string, origin?: string): string | null {
  if (!isPowerPointUrl(url) && !/\.(?:docx?|xlsx?)(?:[?#]|$)/i.test(url || '')) return null;
  const abs = toAbsoluteUrl(url, origin);
  if (!abs) return null;
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(abs)}`;
}

export function getSlidesEmbedUrl(url: string, origin?: string): string | null {
  const slidesId = getGoogleSlidesId(url);
  if (slidesId) return `https://docs.google.com/presentation/d/${slidesId}/embed`;
  if (isPdfUrl(url)) return url;
  return getOfficeViewerUrl(url, origin);
}

export function inferResourceKind(url: string, mimeType?: string | null): CourseResourceKind {
  const mime = (mimeType || '').toLowerCase();
  const clean = (url || '').trim();
  if (!clean) return 'link';
  if (mime.startsWith('video/') || getYouTubeId(clean) || getVimeoId(clean)) return 'video';
  if (/vimeo\.com|youtube\.com|youtu\.be|facebook\.com\/.*video|fb\.watch/i.test(clean)) return 'video';
  if (isGoogleSlidesUrl(clean) || isPowerPointUrl(clean)) return 'slides';
  if (
    mime === 'application/vnd.ms-powerpoint' ||
    mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    return 'slides';
  }
  if (mime.startsWith('audio/') || isDirectAudioUrl(clean)) return 'audio';
  if (mime === 'application/pdf' || isPdfUrl(clean)) return 'pdf';
  if (mime.startsWith('image/')) return 'link';
  return 'link';
}

export function defaultResourceTitle(kind: CourseResourceKind, lang: Language, scope: 'course' | 'episode', episodeNumber?: string): string {
  const labels: Record<CourseResourceKind, { courseAr: string; courseEn: string; epAr: string; epEn: string }> = {
    video: { courseAr: 'فيديو الدورة', courseEn: 'Course Video', epAr: 'فيديو الحلقة', epEn: 'Episode Video' },
    slides: { courseAr: 'العرض التقديمي للدورة', courseEn: 'Course Presentation', epAr: 'عرض الحلقة التقديمي', epEn: 'Episode Slides' },
    pdf: { courseAr: 'ملف PDF للدورة', courseEn: 'Course PDF', epAr: 'ملف PDF للحلقة', epEn: 'Episode PDF' },
    audio: { courseAr: 'تسجيل صوتي للدورة', courseEn: 'Course Audio', epAr: 'تسجيل صوتي للحلقة', epEn: 'Episode Audio' },
    download: { courseAr: 'رابط تنزيل الفيديو', courseEn: 'Video Download Link', epAr: 'رابط تنزيل مرفق بالحلقة', epEn: 'Episode Download Link' },
    link: { courseAr: 'رابط مرفق بالدورة', courseEn: 'Course Link', epAr: 'رابط مرفق بالحلقة', epEn: 'Episode Link' },
  };
  const entry = labels[kind];
  if (scope === 'episode') {
    const base = lang === 'ar' ? entry.epAr : entry.epEn;
    return episodeNumber ? `${base} ${episodeNumber}` : base;
  }
  return lang === 'ar' ? entry.courseAr : entry.courseEn;
}

export interface CollectedCourseResource extends CourseResource {
  scope: 'course' | 'episode';
}

function sanitizeResourceKind(kind: unknown, url: string, mimeType?: string): CourseResourceKind {
  if (typeof kind === 'string' && (COURSE_RESOURCE_KINDS as string[]).includes(kind)) {
    return kind as CourseResourceKind;
  }
  return inferResourceKind(url, mimeType);
}

/**
 * Collects course-level and optional active-episode media into one normalized list.
 * Supports the legacy direct URL fields (videoUrl/slidesUrl/presentationUrl/pdfUrl)
 * as well as the newer `resources` array.
 */
export function collectCourseResources(course: AudioCourse | null | undefined, episode?: AudioEpisode | null): CollectedCourseResource[] {
  if (!course) return [];
  const result: CollectedCourseResource[] = [];
  const seen = new Set<string>();

  const pushResource = (
    raw: Partial<CourseResource> & { url?: string; kind?: unknown },
    scope: 'course' | 'episode',
    episodeNumber?: string,
  ) => {
    const url = (raw.url || '').trim();
    if (!url) return;
    const kind = sanitizeResourceKind(raw.kind, url, raw.mimeType);
    const dedupeKey = `${kind}|${url}`;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    const arTitle = (raw.titleAr || '').trim();
    const enTitle = (raw.titleEn || '').trim();
    const fallbackAr = defaultResourceTitle(kind, 'ar', scope, episodeNumber);
    const fallbackEn = defaultResourceTitle(kind, 'en', scope, episodeNumber);
    result.push({
      id: raw.id || `res-${kind}-${result.length + 1}`,
      kind,
      titleAr: arTitle || enTitle || fallbackAr,
      titleEn: enTitle || arTitle || fallbackEn,
      url,
      fileName: raw.fileName,
      mimeType: raw.mimeType,
      sizeBytes: raw.sizeBytes,
      durationSec: raw.durationSec,
      scope,
    });
  };

  const pushDirectFields = (
    holder: { videoUrl?: string; slidesUrl?: string; presentationUrl?: string; pdfUrl?: string } | null | undefined,
    scope: 'course' | 'episode',
    episodeNumber?: string,
  ) => {
    if (!holder) return;
    if (holder.videoUrl) pushResource({ url: holder.videoUrl, kind: 'video' }, scope, episodeNumber);
    if (holder.slidesUrl) pushResource({ url: holder.slidesUrl, kind: 'slides' }, scope, episodeNumber);
    if (holder.presentationUrl) pushResource({ url: holder.presentationUrl, kind: 'slides' }, scope, episodeNumber);
    if (holder.pdfUrl) pushResource({ url: holder.pdfUrl, kind: 'pdf' }, scope, episodeNumber);
  };

  pushDirectFields(course, 'course');
  if (Array.isArray(course.resources)) {
    for (const item of course.resources) {
      if (item && typeof item === 'object') pushResource(item, 'course');
    }
  }

  if (episode) {
    pushDirectFields(episode, 'episode', episode.number);
    if (Array.isArray(episode.resources)) {
      for (const item of episode.resources) {
        if (item && typeof item === 'object') pushResource(item, 'episode', episode.number);
      }
    }
  }

  return result;
}

export function getEpisodeAudioSource(episode: AudioEpisode | null | undefined, lang: Language): string {
  if (!episode) return '';
  const custom =
    lang === 'ar'
      ? (episode.audioUrlAr || episode.audioUrl || '').trim()
      : (episode.audioUrlEn || episode.audioUrl || '').trim();
  if (custom) return custom;
  if (!episode.id) return '';
  return `${DEFAULT_AUDIO_BASE_PATH}/${episode.id}-${lang}.mp3`;
}

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getResourceKindLabel(kind: CourseResourceKind, lang: Language): string {
  const labels: Record<CourseResourceKind, { ar: string; en: string }> = {
    video: { ar: 'فيديو', en: 'Video' },
    slides: { ar: 'عرض تقديمي', en: 'Presentation' },
    pdf: { ar: 'ملف PDF', en: 'PDF' },
    audio: { ar: 'صوت', en: 'Audio' },
    download: { ar: 'رابط تنزيل', en: 'Download Link' },
    link: { ar: 'رابط', en: 'Link' },
  };
  return lang === 'ar' ? labels[kind].ar : labels[kind].en;
}

export function getCourseResourceCounts(course: AudioCourse | null | undefined): Record<CourseResourceKind, number> {
  const counts: Record<CourseResourceKind, number> = { video: 0, slides: 0, pdf: 0, audio: 0, download: 0, link: 0 };
  if (!course) return counts;
  const seen = new Set<string>();
  const add = (list: CollectedCourseResource[]) => {
    for (const r of list) {
      const key = `${r.kind}|${r.url}`;
      if (seen.has(key)) continue;
      seen.add(key);
      counts[r.kind] += 1;
    }
  };
  add(collectCourseResources(course, null));
  if (Array.isArray(course.episodes)) {
    for (const ep of course.episodes) add(collectCourseResources(course, ep).filter((r) => r.scope === 'episode'));
  }
  return counts;
}
