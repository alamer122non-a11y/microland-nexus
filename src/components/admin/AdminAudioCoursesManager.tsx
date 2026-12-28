import React, { useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Film,
  Link2,
  Music,
  Plus,
  Presentation,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { saveCmsBlobApi, uploadProtectedFileApi } from '../../services/cmsApiService';
import type { AudioCourse, AudioEpisode, CourseResource, CourseResourceKind } from '../../types/nexus';
import {
  DEFAULT_AUDIO_BASE_PATH,
  MAX_INLINE_VIDEO_DURATION_SEC,
  defaultResourceTitle,
  formatClock,
  formatFileSize,
  getCourseResourceCounts,
  getResourceKindLabel,
} from '../../utils/courseMedia';

interface AdminAudioCoursesManagerProps {
  courses: AudioCourse[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

const ACCEPT_BY_KIND: Record<'video' | 'slides' | 'pdf', string> = {
  video: 'video/mp4,video/webm,.mp4,.webm',
  slides:
    'application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,.ppt,.pptx',
  pdf: 'application/pdf,.pdf',
};

const AUDIO_ACCEPT = 'audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a,audio/aac,.mp3,.wav,.m4a,.aac';

function cloneCourse(course: AudioCourse): AudioCourse {
  return {
    ...course,
    resources: course.resources ? course.resources.map((r) => ({ ...r })) : undefined,
    episodes: (course.episodes || []).map((ep) => ({
      ...ep,
      resources: ep.resources ? ep.resources.map((r) => ({ ...r })) : undefined,
    })),
  };
}

function readAudioDurationSec(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      resolve(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio();
    let settled = false;
    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      resolve(value);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const d = audio.duration;
      finish(Number.isFinite(d) && d > 0 ? d : null);
    };
    audio.onerror = () => finish(null);
    audio.src = objectUrl;
  });
}

function readVideoDurationSec(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    let timer = 0;
    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      resolve(value);
    };
    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      const d = video.duration;
      finish(Number.isFinite(d) && d > 0 ? d : null);
    };
    video.onerror = () => finish(null);
    timer = window.setTimeout(() => finish(null), 15000);
    video.src = objectUrl;
  });
}

function isVideoSlotKind(kind: CourseResourceKind): boolean {
  return kind === 'video' || kind === 'download';
}

function recalcTotalDurationLabel(episodes: AudioEpisode[]): string {
  const totalSec = episodes.reduce((sum, ep) => sum + Math.max(0, Number(ep.durationSec) || 0), 0);
  const mins = Math.max(1, Math.round(totalSec / 60));
  return `${mins} min · ${episodes.length} Episode${episodes.length === 1 ? '' : 's'}`;
}

function ResourceKindIcon({ kind, className }: { kind: CourseResourceKind; className?: string }) {
  if (kind === 'video') return <Film className={className} aria-hidden="true" />;
  if (kind === 'slides') return <Presentation className={className} aria-hidden="true" />;
  if (kind === 'pdf') return <FileText className={className} aria-hidden="true" />;
  if (kind === 'audio') return <Music className={className} aria-hidden="true" />;
  if (kind === 'download') return <Download className={className} aria-hidden="true" />;
  return <Link2 className={className} aria-hidden="true" />;
}

function normalizeResourceUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('//')) return `https:${value}`;
  if (value.startsWith('/')) return value;
  if (/^[\w-]+(?:\.[\w-]+)+(?:\/.*)?$/i.test(value)) return `https://${value}`;
  return null;
}

export function AdminAudioCoursesManager({ courses, onRefresh, notify }: AdminAudioCoursesManagerProps) {
  const { lang, staffToken } = useApp();
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || '');
  const [draft, setDraft] = useState<AudioCourse | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [videoMode, setVideoMode] = useState<'upload' | 'link' | 'download'>('upload');
  const [videoLinkValue, setVideoLinkValue] = useState('');
  const [videoTitleAr, setVideoTitleAr] = useState('');
  const [videoTitleEn, setVideoTitleEn] = useState('');
  const [urlKind, setUrlKind] = useState<CourseResourceKind>('slides');
  const [urlTitleAr, setUrlTitleAr] = useState('');
  const [urlTitleEn, setUrlTitleEn] = useState('');
  const [urlValue, setUrlValue] = useState('');

  const selectedFromProps = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0],
    [courses, selectedCourseId],
  );

  useEffect(() => {
    if (!selectedFromProps) {
      setDraft(null);
      return;
    }
    if (selectedFromProps.id !== selectedCourseId) {
      setSelectedCourseId(selectedFromProps.id);
      return;
    }
    setDraft(cloneCourse(selectedFromProps));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFromProps]);

  const isBusy = saving || Boolean(uploadingKey);
  const resourceCounts = draft ? getCourseResourceCounts(draft) : null;
  const existingVideo = draft
    ? (draft.resources || []).find((r) => isVideoSlotKind(r.kind)) ||
      (draft.videoUrl ? { url: draft.videoUrl, fileName: '', kind: 'video' as CourseResourceKind } : null)
    : null;

  const persistCourse = async (nextDraft: AudioCourse, successMessage: string): Promise<boolean> => {
    setSaving(true);
    setDraft(nextDraft);
    try {
      const nextCourses = courses.some((c) => c.id === nextDraft.id)
        ? courses.map((c) => (c.id === nextDraft.id ? nextDraft : c))
        : [...courses, nextDraft];
      await saveCmsBlobApi('audio_courses', nextCourses, staffToken);
      await onRefresh();
      notify(successMessage);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : lang === 'ar' ? 'تعذر حفظ التغييرات.' : 'Unable to save changes.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const nextDraft: AudioCourse = {
      ...draft,
      titleAr: draft.titleAr.trim(),
      titleEn: draft.titleEn.trim(),
      categoryAr: draft.categoryAr.trim(),
      categoryEn: draft.categoryEn.trim(),
      descriptionAr: draft.descriptionAr.trim(),
      descriptionEn: draft.descriptionEn.trim(),
      instructorAr: draft.instructorAr.trim(),
      instructorEn: draft.instructorEn.trim(),
      entityAr: draft.entityAr.trim(),
      entityEn: draft.entityEn.trim(),
      totalDurationLabel: draft.totalDurationLabel.trim(),
    };
    const saved = await persistCourse(
      nextDraft,
      lang === 'ar' ? 'تم حفظ بيانات الدورة والوسائط بنجاح.' : 'Course details and media saved successfully.',
    );
    if (!saved) setDraft(cloneCourse(selectedFromProps || draft));
  };

  const handleCourseUpload = async (file: File, kind: 'video' | 'slides' | 'pdf') => {
    if (!draft || isBusy) return;
    setUploadingKey(`course-${kind}`);
    try {
      const isVideo = kind === 'video';
      let videoDurationSec: number | null = null;
      if (isVideo) {
        videoDurationSec = await readVideoDurationSec(file);
        if (videoDurationSec !== null && videoDurationSec > MAX_INLINE_VIDEO_DURATION_SEC) {
          notify(
            lang === 'ar'
              ? `مدة الفيديو (${formatClock(videoDurationSec)}) تتجاوز الحد الأقصى 30 دقيقة. استخدم تبويب «رابط تنزيل» لإضافة رابط تحميل الفيديو بدلاً من رفعه.`
              : `Video duration (${formatClock(videoDurationSec)}) exceeds the 30-minute limit. Use the "Download Link" tab to add a download link for this video instead.`,
          );
          return;
        }
      }
      const uploaded = await uploadProtectedFileApi(file, staffToken);
      const hadExistingVideo = isVideo && Boolean(existingVideo);
      // A course has only one video source: an uploaded video (<=30 min),
      // a video link, or a download link for longer videos.
      const baseResources = isVideo
        ? (draft.resources || []).filter((r) => !isVideoSlotKind(r.kind))
        : (draft.resources || []);
      const sameKindCount = baseResources.filter((r) => r.kind === kind).length;
      const suffix = sameKindCount > 0 ? ` ${sameKindCount + 1}` : '';
      const newResource: CourseResource = {
        id: `res-${crypto.randomUUID().slice(0, 8)}`,
        kind,
        titleAr: `${defaultResourceTitle(kind, 'ar', 'course')}${suffix}`,
        titleEn: `${defaultResourceTitle(kind, 'en', 'course')}${suffix}`,
        url: uploaded.url,
        fileName: file.name,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.size,
        ...(isVideo && videoDurationSec !== null
          ? { durationSec: Math.max(1, Math.round(videoDurationSec)) }
          : {}),
      };
      const nextDraft: AudioCourse = {
        ...draft,
        videoUrl: isVideo ? undefined : draft.videoUrl,
        resources: [...baseResources, newResource],
      };
      await persistCourse(
        nextDraft,
        lang === 'ar'
          ? isVideo && hadExistingVideo
            ? 'تم استبدال فيديو الدورة بالفيديو المرفوع وحفظه ونشره.'
            : `تم رفع ${getResourceKindLabel(kind, 'ar')} وحفظه ونشره في صفحة الدورات المسموعة.`
          : isVideo && hadExistingVideo
            ? 'Course video replaced with the uploaded file and published.'
            : `${getResourceKindLabel(kind, 'en')} uploaded, saved, and published to the audio courses page.`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : lang === 'ar' ? 'تعذر رفع الملف.' : 'Upload failed.');
      setDraft(cloneCourse(draft));
    } finally {
      setUploadingKey(null);
    }
  };

  const handleAddVideoLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || isBusy) return;
    const normalized = normalizeResourceUrl(videoLinkValue);
    if (!normalized) {
      notify(
        lang === 'ar'
          ? 'يرجى إدخال رابط صحيح (يبدأ بـ https:// مثل YouTube أو Google Drive أو رابط مباشر).'
          : 'Please enter a valid URL (https:// YouTube / Google Drive / direct link).',
      );
      return;
    }
    const targetKind: CourseResourceKind = videoMode === 'download' ? 'download' : 'video';
    const isDownloadLink = targetKind === 'download';
    const hadExistingVideo = Boolean(existingVideo);
    const newResource: CourseResource = {
      id: `res-${crypto.randomUUID().slice(0, 8)}`,
      kind: targetKind,
      titleAr: videoTitleAr.trim() || defaultResourceTitle(targetKind, 'ar', 'course'),
      titleEn: videoTitleEn.trim() || defaultResourceTitle(targetKind, 'en', 'course'),
      url: normalized,
    };
    const nextDraft: AudioCourse = {
      ...draft,
      videoUrl: undefined,
      resources: [...(draft.resources || []).filter((r) => !isVideoSlotKind(r.kind)), newResource],
    };
    const saved = await persistCourse(
      nextDraft,
      lang === 'ar'
        ? isDownloadLink
          ? 'تم حفظ رابط تنزيل الفيديو ونشره في صفحة الدورات المسموعة.'
          : hadExistingVideo
            ? 'تم استبدال فيديو الدورة بالرابط الجديد وحفظه ونشره.'
            : 'تمت إضافة رابط فيديو الدورة وحفظه ونشره.'
        : isDownloadLink
          ? 'Video download link saved and published.'
          : hadExistingVideo
            ? 'Course video replaced with the new link and published.'
            : 'Course video link added, saved, and published.',
    );
    if (saved) {
      setVideoLinkValue('');
      setVideoTitleAr('');
      setVideoTitleEn('');
    }
  };

  const handleEpisodeAudioUpload = async (episodeId: string, audioLang: 'ar' | 'en', file: File) => {
    if (!draft || isBusy) return;
    setUploadingKey(`audio-${audioLang}-${episodeId}`);
    try {
      const durationSec = await readAudioDurationSec(file);
      const uploaded = await uploadProtectedFileApi(file, staffToken);
      const nextEpisodes = draft.episodes.map((ep) => {
        if (ep.id !== episodeId) return ep;
        const updated: AudioEpisode = { ...ep };
        if (audioLang === 'ar') updated.audioUrlAr = uploaded.url;
        else updated.audioUrlEn = uploaded.url;
        if (durationSec && durationSec > 0) {
          updated.durationSec = Math.max(1, Math.round(durationSec));
          updated.durationLabel = formatClock(durationSec);
        }
        return updated;
      });
      const nextDraft: AudioCourse = {
        ...draft,
        episodes: nextEpisodes,
        totalDurationLabel: recalcTotalDurationLabel(nextEpisodes),
      };
      await persistCourse(
        nextDraft,
        lang === 'ar'
          ? `تم رفع التسجيل الصوتي (${audioLang === 'ar' ? 'عربي' : 'إنجليزي'}) وربطه بالحلقة.`
          : `Episode ${audioLang.toUpperCase()} audio uploaded and linked successfully.`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : lang === 'ar' ? 'تعذر رفع الملف الصوتي.' : 'Audio upload failed.');
      setDraft(cloneCourse(draft));
    } finally {
      setUploadingKey(null);
    }
  };

  const handleRemoveEpisodeAudio = async (episodeId: string, audioLang: 'ar' | 'en') => {
    if (!draft || isBusy) return;
    const ep = draft.episodes.find((item) => item.id === episodeId);
    if (!ep) return;
    const nextEpisodes = draft.episodes.map((item) => {
      if (item.id !== episodeId) return item;
      if (audioLang === 'ar') return { ...item, audioUrlAr: undefined };
      return { ...item, audioUrlEn: undefined };
    });
    await persistCourse(
      { ...draft, episodes: nextEpisodes },
      lang === 'ar'
        ? 'تمت إعادة الحلقة إلى الملف الصوتي الافتراضي المولد تلقائياً.'
        : 'Episode restored to the default generated audio file.',
    );
  };

  const handleAddUrlResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || isBusy) return;
    const cleanUrl = normalizeResourceUrl(urlValue);
    if (!cleanUrl) {
      notify(
        lang === 'ar'
          ? 'يرجى إدخال رابط صحيح يبدأ بـ https:// أو رابط موقع مباشر.'
          : 'Please enter a valid URL starting with https://.',
      );
      return;
    }
    if (isVideoSlotKind(urlKind)) {
      notify(lang === 'ar' ? 'أضف رابط الفيديو من قسم الفيديو المخصص.' : 'Add video links from the dedicated video section.');
      return;
    }
    const sameKindCount = (draft.resources || []).filter((r) => r.kind === urlKind).length;
    const suffix = sameKindCount > 0 ? ` ${sameKindCount + 1}` : '';
    const newResource: CourseResource = {
      id: `res-${crypto.randomUUID().slice(0, 8)}`,
      kind: urlKind,
      titleAr: urlTitleAr.trim() || `${defaultResourceTitle(urlKind, 'ar', 'course')}${suffix}`,
      titleEn: urlTitleEn.trim() || `${defaultResourceTitle(urlKind, 'en', 'course')}${suffix}`,
      url: cleanUrl,
    };
    const saved = await persistCourse(
      { ...draft, resources: [...(draft.resources || []), newResource] },
      lang === 'ar' ? 'تمت إضافة الرابط إلى وسائط الدورة.' : 'Link added to course media.',
    );
    if (saved) {
      setUrlValue('');
      setUrlTitleAr('');
      setUrlTitleEn('');
    }
  };

  const updateResource = (resourceId: string, patch: Partial<CourseResource>) => {
    if (!draft) return;
    setDraft({
      ...draft,
      resources: (draft.resources || []).map((r) => (r.id === resourceId ? { ...r, ...patch } : r)),
    });
  };

  const handleDeleteResource = async (resourceId: string) => {
    if (!draft || isBusy) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(lang === 'ar' ? 'هل تريد حذف هذا المرفق من الدورة؟' : 'Delete this attachment from the course?')
    ) {
      return;
    }
    const target = (draft.resources || []).find((r) => r.id === resourceId);
    const nextDraft: AudioCourse = {
      ...draft,
      videoUrl: target && isVideoSlotKind(target.kind) ? undefined : draft.videoUrl,
      resources: (draft.resources || []).filter((r) => r.id !== resourceId),
    };
    await persistCourse(
      nextDraft,
      lang === 'ar' ? 'تم حذف المرفق من الدورة.' : 'Attachment removed from the course.',
    );
  };

  if (courses.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
        {lang === 'ar'
          ? 'لا توجد دورات مسموعة في قاعدة البيانات حالياً.'
          : 'No audio courses found in the database yet.'}
      </div>
    );
  }

  return (
    <div className="space-y-6" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="bg-[#071426] text-white rounded-xl border border-[#D4AF37]/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-[#D4AF37]">
              {lang === 'ar'
                ? 'إدارة الدورات المسموعة ووسائطها (فيديو / PowerPoint / PDF / صوت)'
                : 'Audio Courses & Media Manager (Video / PowerPoint / PDF / Audio)'}
            </p>
            <p className="text-slate-300 leading-relaxed">
              {lang === 'ar'
                ? 'لكل دورة: أضف الفيديو إما برفعه أو برابط بحد أقصى 30 دقيقة، أو أضف رابط تنزيل إذا كان الفيديو أطول من 30 دقيقة، مع إمكانية رفع العروض التقديمية وملفات PDF. ولكل حلقة: ارفع التسجيل الصوتي العربي والإنجليزي. تُحفظ الوسائط وتظهر مباشرة في صفحة الدورات المسموعة.'
                : 'Per course: add video by upload or link up to 30 minutes, or add a download link for videos longer than 30 minutes, plus optional PowerPoint and PDF uploads. Per episode: upload Arabic and English narration audio. Changes are saved and published immediately to the audio courses page.'}
            </p>
          </div>
        </div>
        <span className="font-mono-tabular text-xs font-bold bg-[#D4AF37] text-[#071426] px-3 py-1.5 rounded-lg">
          {courses.length} {lang === 'ar' ? 'دورات' : 'courses'}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Course selector */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-2">
          <h3 className="text-sm font-bold text-[#071426] px-1 pb-2 border-b border-slate-100">
            {lang === 'ar' ? 'الدورات المسموعة' : 'Audio Courses'}
          </h3>
          <div className="space-y-2">
            {courses.map((course) => {
              const active = course.id === (draft?.id || selectedFromProps?.id);
              const counts = getCourseResourceCounts(course);
              const mediaTotal = counts.video + counts.slides + counts.pdf;
              return (
                <button
                  key={course.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => setSelectedCourseId(course.id)}
                  className={`w-full text-start rounded-xl border p-3 space-y-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                    active
                      ? 'border-[#D4AF37] bg-[#071426] text-white'
                      : 'border-slate-200 bg-[#F8FAFC] text-[#071426] hover:border-[#D4AF37]/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`font-bold ${active ? 'text-[#D4AF37]' : 'text-[#8A6A10]'}`}>{course.code}</span>
                    <span className={active ? 'text-slate-300' : 'text-slate-500'}>
                      {course.episodes?.length || 0} {lang === 'ar' ? 'حلقات' : 'episodes'}
                    </span>
                  </div>
                  <p className="text-xs font-bold leading-snug">{lang === 'ar' ? course.titleAr : course.titleEn}</p>
                  <p className={`text-[11px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {lang === 'ar'
                      ? `وسائط: ${mediaTotal} · صوت مخصص: ${
                          (course.episodes || []).filter((ep) => ep.audioUrl || ep.audioUrlAr || ep.audioUrlEn).length
                        }`
                      : `Media: ${mediaTotal} · custom audio: ${
                          (course.episodes || []).filter((ep) => ep.audioUrl || ep.audioUrlAr || ep.audioUrlEn).length
                        }`}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Selected course workspace */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-5">
          {!draft ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
              {lang === 'ar' ? 'اختر دورة للبدء.' : 'Select a course to start.'}
            </div>
          ) : (
            <>
              {/* Course media uploads */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#071426]">
                      {lang === 'ar'
                        ? 'وسائط الدورة: فيديو، عرض تقديمي (PowerPoint)، وملف PDF'
                        : 'Course Media: Video, Presentation (PowerPoint) & PDF'}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {lang === 'ar'
                        ? `الدورة: ${draft.code} — ${draft.titleAr}`
                        : `Course: ${draft.code} — ${draft.titleEn}`}
                    </p>
                  </div>
                  {resourceCounts && (
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                        {lang === 'ar' ? 'فيديو' : 'Video'}: {resourceCounts.video}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                        {lang === 'ar' ? 'عرض' : 'Slides'}: {resourceCounts.slides}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                        PDF: {resourceCounts.pdf}
                      </span>
                    </div>
                  )}
                </div>

                {/* Course video: either upload a video file OR add a video link */}
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#8A6A10] flex items-center justify-center shrink-0">
                        <Film className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#071426]">
                          {lang === 'ar' ? 'فيديو الدورة (اختر إحدى الطرق)' : 'Course Video (choose one option)'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                          {lang === 'ar'
                            ? 'المدة القصوى للفيديو 30 دقيقة: ارفع ملف فيديو (MP4 / WEBM) أو أضف رابط فيديو (YouTube / Google Drive / رابط مباشر). إذا كان الفيديو أطول من 30 دقيقة فاستخدم «رابط تنزيل». الإضافة الجديدة تستبدل الفيديو السابق.'
                            : 'Maximum video duration is 30 minutes: upload a video file (MP4 / WEBM) or add a video link (YouTube / Google Drive / direct MP4). For videos longer than 30 minutes use "Download Link". Adding a new one replaces the previous video source.'}
                        </p>
                      </div>
                    </div>
                    {existingVideo && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        {existingVideo.kind === 'download'
                          ? lang === 'ar'
                            ? 'رابط تنزيل مضاف حالياً'
                            : 'Download link attached'
                          : lang === 'ar'
                            ? 'فيديو مضاف حالياً'
                            : 'Video attached'}
                      </span>
                    )}
                  </div>

                  {existingVideo && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800 flex flex-wrap items-center justify-between gap-2">
                      <span className="truncate min-w-0" dir="ltr" title={existingVideo.url}>
                        {existingVideo.fileName ? `${existingVideo.fileName} — ${existingVideo.url}` : existingVideo.url}
                      </span>
                      <a
                        href={existingVideo.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-emerald-900 hover:underline shrink-0"
                      >
                        {existingVideo.kind === 'download' ? (
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {existingVideo.kind === 'download'
                            ? lang === 'ar'
                              ? 'فتح رابط التنزيل الحالي'
                              : 'Open current download link'
                            : lang === 'ar'
                              ? 'فتح الفيديو الحالي'
                              : 'Open current video'}
                        </span>
                      </a>
                    </div>
                  )}

                  <div
                    role="tablist"
                    aria-label={lang === 'ar' ? 'طريقة إضافة الفيديو' : 'Video source'}
                    className="inline-flex rounded-lg bg-white border border-slate-200 p-1 gap-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={videoMode === 'upload'}
                      onClick={() => setVideoMode('upload')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        videoMode === 'upload' ? 'bg-[#071426] text-[#D4AF37]' : 'text-slate-600 hover:text-[#071426]'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'رفع ملف فيديو' : 'Upload Video File'}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={videoMode === 'link'}
                      onClick={() => setVideoMode('link')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        videoMode === 'link' ? 'bg-[#071426] text-[#D4AF37]' : 'text-slate-600 hover:text-[#071426]'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'إضافة رابط فيديو (حتى 30 دقيقة)' : 'Add Video Link (up to 30 min)'}</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={videoMode === 'download'}
                      onClick={() => setVideoMode('download')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                        videoMode === 'download' ? 'bg-[#071426] text-[#D4AF37]' : 'text-slate-600 hover:text-[#071426]'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'رابط تنزيل (أطول من 30 دقيقة)' : 'Download Link (over 30 min)'}</span>
                    </button>
                  </div>

                  {videoMode === 'upload' ? (
                    <label
                      className={`rounded-xl border border-dashed border-slate-300 bg-white p-5 flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                        isBusy ? 'opacity-60 pointer-events-none' : 'hover:border-[#D4AF37] cursor-pointer'
                      }`}
                    >
                      <Film className="w-5 h-5 text-[#8A6A10]" aria-hidden="true" />
                      <span className="text-xs font-bold text-[#071426]">
                        {uploadingKey === 'course-video'
                          ? lang === 'ar'
                            ? 'جارٍ رفع الفيديو...'
                            : 'Uploading video...'
                          : lang === 'ar'
                            ? 'اختر ملف الفيديو (MP4 / WEBM) — حتى 30 دقيقة'
                            : 'Choose Video File (MP4 / WEBM) — up to 30 minutes'}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {lang === 'ar'
                          ? 'حتى 100 ميجابايت — يُرفع ويُنشر تلقائياً. الفيديو الأطول من 30 دقيقة يُرفض تلقائياً.'
                          : 'Up to 100 MB — uploaded and published automatically. Videos longer than 30 minutes are rejected.'}
                      </span>
                      <input
                        type="file"
                        accept={ACCEPT_BY_KIND.video}
                        className="hidden"
                        disabled={isBusy}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) void handleCourseUpload(f, 'video');
                        }}
                      />
                    </label>
                  ) : (
                    <form onSubmit={handleAddVideoLink} className="grid sm:grid-cols-12 gap-2">
                      {videoMode === 'download' && (
                        <p className="sm:col-span-12 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                          {lang === 'ar'
                            ? 'الفيديوهات التي تزيد مدتها عن 30 دقيقة لا تُشغَّل داخل الصفحة، بل تظهر للطلاب كزر «تحميل الفيديو». ضع هنا رابط تحميل الفيديو (مثل Google Drive / OneDrive / رابط ملف مباشر).'
                            : 'Videos longer than 30 minutes are not played inline; students see a "Download Video" button instead. Paste the video download link here (e.g. Google Drive / OneDrive / direct file link).'}
                        </p>
                      )}
                      <input
                        dir="ltr"
                        value={videoLinkValue}
                        onChange={(e) => setVideoLinkValue(e.target.value)}
                        placeholder={
                          videoMode === 'download'
                            ? 'https://drive.google.com/file/d/.../view?usp=sharing أو رابط تحميل مباشر للفيديو'
                            : 'https://www.youtube.com/watch?v=... أو https://drive.google.com/file/d/.../view أو رابط MP4'
                        }
                        className="sm:col-span-12 px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                      />
                      <input
                        dir="rtl"
                        value={videoTitleAr}
                        onChange={(e) => setVideoTitleAr(e.target.value)}
                        placeholder={
                          videoMode === 'download'
                            ? lang === 'ar'
                              ? 'عنوان رابط التنزيل بالعربية (اختياري)'
                              : 'Arabic download title (optional)'
                            : lang === 'ar'
                              ? 'عنوان الفيديو بالعربية (اختياري)'
                              : 'Arabic video title (optional)'
                        }
                        className="sm:col-span-4 px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                      />
                      <input
                        value={videoTitleEn}
                        onChange={(e) => setVideoTitleEn(e.target.value)}
                        placeholder={
                          videoMode === 'download'
                            ? lang === 'ar'
                              ? 'عنوان رابط التنزيل بالإنجليزية (اختياري)'
                              : 'English download title (optional)'
                            : lang === 'ar'
                              ? 'عنوان الفيديو بالإنجليزية (اختياري)'
                              : 'English video title (optional)'
                        }
                        className="sm:col-span-5 px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                      />
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] disabled:opacity-60 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {saving
                            ? lang === 'ar'
                              ? 'جارٍ الحفظ...'
                              : 'Saving...'
                            : videoMode === 'download'
                              ? lang === 'ar'
                                ? 'حفظ رابط التنزيل'
                                : 'Save Download Link'
                              : lang === 'ar'
                                ? 'حفظ رابط الفيديو'
                                : 'Save Video Link'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>

                {/* Presentation & PDF uploads */}
                <div className="grid sm:grid-cols-2 gap-3">
                  <label
                    className={`rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                      isBusy ? 'opacity-60 pointer-events-none' : 'hover:border-[#D4AF37] cursor-pointer'
                    }`}
                  >
                    <Presentation className="w-5 h-5 text-[#8A6A10]" aria-hidden="true" />
                    <span className="text-xs font-bold text-[#071426]">
                      {uploadingKey === 'course-slides'
                        ? lang === 'ar'
                          ? 'جارٍ رفع العرض التقديمي...'
                          : 'Uploading presentation...'
                        : lang === 'ar'
                          ? 'رفع عرض PowerPoint (PPT / PPTX)'
                          : 'Upload PowerPoint (PPT / PPTX)'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {lang === 'ar' ? 'معاينة عبر عارض Office' : 'Previewed via Office viewer'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPT_BY_KIND.slides}
                      className="hidden"
                      disabled={isBusy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleCourseUpload(f, 'slides');
                      }}
                    />
                  </label>

                  <label
                    className={`rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors ${
                      isBusy ? 'opacity-60 pointer-events-none' : 'hover:border-[#D4AF37] cursor-pointer'
                    }`}
                  >
                    <FileText className="w-5 h-5 text-[#8A6A10]" aria-hidden="true" />
                    <span className="text-xs font-bold text-[#071426]">
                      {uploadingKey === 'course-pdf'
                        ? lang === 'ar'
                          ? 'جارٍ رفع ملف PDF...'
                          : 'Uploading PDF...'
                        : lang === 'ar'
                          ? 'رفع ملف PDF'
                          : 'Upload PDF File'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {lang === 'ar' ? 'معاينة مدمجة داخل الصفحة' : 'Embedded preview in page'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPT_BY_KIND.pdf}
                      className="hidden"
                      disabled={isBusy}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleCourseUpload(f, 'pdf');
                      }}
                    />
                  </label>
                </div>

                <p className="text-[11px] text-slate-500">
                  {lang === 'ar'
                    ? 'ملاحظة: يتم حفظ الوسائط ونشرها فوراً في صفحة الدورات المسموعة. الفيديو يُضاف بإحدى الطريقتين فقط: رفع ملف أو إضافة رابط.'
                    : 'Media is saved and published immediately to the audio courses page. Video is added using one method only: upload a file or add a link.'}
                </p>

                {/* Existing resources */}
                {(draft.resources || []).length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-[#071426]">
                      {lang === 'ar'
                        ? `المرفقات الحالية (${(draft.resources || []).length})`
                        : `Current attachments (${(draft.resources || []).length})`}
                    </h4>
                    <div className="space-y-2">
                      {(draft.resources || []).map((resource) => (
                        <div
                          key={resource.id}
                          className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#8A6A10] flex items-center justify-center shrink-0">
                                <ResourceKindIcon kind={resource.kind} className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#071426]">
                                  {getResourceKindLabel(resource.kind, lang)}
                                  {resource.fileName ? (
                                    <span className="font-normal text-slate-500"> · {resource.fileName}</span>
                                  ) : null}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  {formatFileSize(resource.sizeBytes)}
                                  {resource.mimeType ? ` ${resource.mimeType}` : ''}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <a
                                href={resource.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-[#071426] hover:border-[#D4AF37]"
                              >
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{lang === 'ar' ? 'فتح' : 'Open'}</span>
                              </a>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteResource(resource.id)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                                aria-label={lang === 'ar' ? 'حذف المرفق' : 'Delete attachment'}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <div className="grid sm:grid-cols-3 gap-2">
                            <input
                              dir="rtl"
                              value={resource.titleAr}
                              onChange={(e) => updateResource(resource.id, { titleAr: e.target.value })}
                              placeholder={lang === 'ar' ? 'عنوان المرفق بالعربية' : 'Arabic title'}
                              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                            />
                            <input
                              value={resource.titleEn}
                              onChange={(e) => updateResource(resource.id, { titleEn: e.target.value })}
                              placeholder={lang === 'ar' ? 'العنوان بالإنجليزية' : 'English title'}
                              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white"
                            />
                            <p className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-500 truncate" dir="ltr" title={resource.url}>
                              {resource.url}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add URL resource (non-video) */}
                <form onSubmit={handleAddUrlResource} className="rounded-xl border border-slate-200 p-3 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#071426]">
                    <Plus className="w-4 h-4 text-[#8A6A10]" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'إضافة رابط (عرض تقديمي / PDF / صوت / رابط آخر)' : 'Add a link (slides / PDF / audio / other)'}</span>
                  </div>
                  <div className="grid sm:grid-cols-12 gap-2">
                    <select
                      value={urlKind}
                      onChange={(e) => setUrlKind(e.target.value as CourseResourceKind)}
                      className="sm:col-span-2 px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                    >
                      {(['slides', 'pdf', 'audio', 'link'] as const).map((kind) => (
                        <option key={kind} value={kind}>
                          {getResourceKindLabel(kind, lang)}
                        </option>
                      ))}
                    </select>
                    <input
                      dir="rtl"
                      value={urlTitleAr}
                      onChange={(e) => setUrlTitleAr(e.target.value)}
                      placeholder={lang === 'ar' ? 'العنوان بالعربية (اختياري)' : 'Arabic title (optional)'}
                      className="sm:col-span-2 px-2.5 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                    <input
                      value={urlTitleEn}
                      onChange={(e) => setUrlTitleEn(e.target.value)}
                      placeholder={lang === 'ar' ? 'العنوان بالإنجليزية (اختياري)' : 'English title (optional)'}
                      className="sm:col-span-2 px-2.5 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                    <input
                      dir="ltr"
                      value={urlValue}
                      onChange={(e) => setUrlValue(e.target.value)}
                      placeholder="https://youtube.com/watch?v=... أو رابط ملف"
                      className="sm:col-span-4 px-2.5 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#071426] text-white text-xs font-semibold hover:bg-[#102C50] disabled:opacity-60 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'إضافة' : 'Add'}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* Episode audio management */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-[#071426] flex items-center gap-2">
                    <AudioLines className="w-4 h-4 text-[#8A6A10]" aria-hidden="true" />
                    <span>
                      {lang === 'ar'
                        ? 'التسجيلات الصوتية للحلقات (عربي / إنجليزي)'
                        : 'Episode Narration Audio (Arabic / English)'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {lang === 'ar'
                      ? 'ارفع ملف MP3/WAV لكل حلقة، وسيتم تحديث مدة الحلقة تلقائياً. في حال عدم الرفع يعمل الملف الصوتي المولد تلقائياً من النص.'
                      : 'Upload an MP3/WAV per episode; the duration is updated automatically. If none is uploaded, the built-in generated narration MP3 is used.'}
                  </p>
                </div>

                <div className="space-y-3">
                  {(draft.episodes || []).map((ep) => {
                    const defaultAr = `${DEFAULT_AUDIO_BASE_PATH}/${ep.id}-ar.mp3`;
                    const defaultEn = `${DEFAULT_AUDIO_BASE_PATH}/${ep.id}-en.mp3`;
                    const arSrc = ep.audioUrlAr || ep.audioUrl || defaultAr;
                    const enSrc = ep.audioUrlEn || ep.audioUrl || defaultEn;
                    const arCustom = Boolean(ep.audioUrlAr || ep.audioUrl);
                    const enCustom = Boolean(ep.audioUrlEn || ep.audioUrl);
                    return (
                      <div key={ep.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#071426]">
                              <span className="font-mono-tabular text-[#8A6A10] me-1.5">{ep.number}.</span>
                              {lang === 'ar' ? ep.titleAr : ep.titleEn}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5 inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span className="font-mono-tabular">{formatClock(ep.durationSec)}</span>
                              <span>· {ep.durationLabel}</span>
                            </p>
                          </div>
                        </div>

                        <div className="grid md:grid-cols-2 gap-3">
                          {([
                            { code: 'ar' as const, label: lang === 'ar' ? 'الصوت العربي (AR)' : 'Arabic Audio (AR)', src: arSrc, custom: arCustom },
                            { code: 'en' as const, label: lang === 'ar' ? 'الصوت الإنجليزي (EN)' : 'English Audio (EN)', src: enSrc, custom: enCustom },
                          ]).map((slot) => {
                            const key = `audio-${slot.code}-${ep.id}`;
                            return (
                              <div key={slot.code} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-[11px] font-bold text-[#071426]">{slot.label}</p>
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                      slot.custom
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                                    }`}
                                  >
                                    {slot.custom
                                      ? lang === 'ar'
                                        ? 'ملف مخصص'
                                        : 'Custom file'
                                      : lang === 'ar'
                                        ? 'ملف مولّد افتراضي'
                                        : 'Default generated'}
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-500 truncate" dir="ltr" title={slot.src}>
                                  {slot.src}
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                  <label
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#071426] text-[#D4AF37] text-[11px] font-semibold cursor-pointer ${
                                      isBusy ? 'opacity-60 pointer-events-none' : 'hover:bg-[#102C50]'
                                    }`}
                                  >
                                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                    <span>
                                      {uploadingKey === key
                                        ? lang === 'ar'
                                          ? 'جارٍ الرفع...'
                                          : 'Uploading...'
                                        : lang === 'ar'
                                          ? 'رفع ملف صوتي'
                                          : 'Upload Audio'}
                                    </span>
                                    <input
                                      type="file"
                                      accept={AUDIO_ACCEPT}
                                      className="hidden"
                                      disabled={isBusy}
                                      onChange={(e) => {
                                        const f = e.target.files?.[0];
                                        e.target.value = '';
                                        if (f) void handleEpisodeAudioUpload(ep.id, slot.code, f);
                                      }}
                                    />
                                  </label>
                                  {slot.custom && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleRemoveEpisodeAudio(ep.id, slot.code)}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:border-rose-300 hover:text-rose-600 disabled:opacity-50 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>{lang === 'ar' ? 'استعادة الافتراضي' : 'Use default'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Course metadata */}
              <form onSubmit={handleSaveMetadata} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-[#071426]">
                    {lang === 'ar' ? 'بيانات الدورة والنصوص التعريفية' : 'Course Details & Descriptions'}
                  </h3>
                  <span className="text-[11px] text-slate-500">{draft.code}</span>
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'عنوان الدورة (AR)' : 'Course Title (AR)'}
                    </label>
                    <input
                      dir="rtl"
                      required
                      value={draft.titleAr}
                      onChange={(e) => setDraft({ ...draft, titleAr: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'عنوان الدورة (EN)' : 'Course Title (EN)'}
                    </label>
                    <input
                      required
                      value={draft.titleEn}
                      onChange={(e) => setDraft({ ...draft, titleEn: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'التصنيف (AR)' : 'Category (AR)'}
                    </label>
                    <input
                      dir="rtl"
                      value={draft.categoryAr}
                      onChange={(e) => setDraft({ ...draft, categoryAr: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'التصنيف (EN)' : 'Category (EN)'}
                    </label>
                    <input
                      value={draft.categoryEn}
                      onChange={(e) => setDraft({ ...draft, categoryEn: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'وصف الدورة (AR)' : 'Description (AR)'}
                    </label>
                    <textarea
                      dir="rtl"
                      rows={3}
                      value={draft.descriptionAr}
                      onChange={(e) => setDraft({ ...draft, descriptionAr: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'وصف الدورة (EN)' : 'Description (EN)'}
                    </label>
                    <textarea
                      rows={3}
                      value={draft.descriptionEn}
                      onChange={(e) => setDraft({ ...draft, descriptionEn: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'المدرب (AR)' : 'Instructor (AR)'}
                    </label>
                    <input
                      dir="rtl"
                      value={draft.instructorAr}
                      onChange={(e) => setDraft({ ...draft, instructorAr: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'المدرب (EN)' : 'Instructor (EN)'}
                    </label>
                    <input
                      value={draft.instructorEn}
                      onChange={(e) => setDraft({ ...draft, instructorEn: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'الجهة (AR)' : 'Entity (AR)'}
                    </label>
                    <input
                      dir="rtl"
                      value={draft.entityAr}
                      onChange={(e) => setDraft({ ...draft, entityAr: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'الجهة (EN)' : 'Entity (EN)'}
                    </label>
                    <input
                      value={draft.entityEn}
                      onChange={(e) => setDraft({ ...draft, entityEn: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'ملصق المدة الإجمالية' : 'Total Duration Label'}
                    </label>
                    <input
                      value={draft.totalDurationLabel}
                      onChange={(e) => setDraft({ ...draft, totalDurationLabel: e.target.value })}
                      placeholder="2 min · 3 Episodes"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                  <p className="text-[11px] text-slate-500">
                    {saving
                      ? lang === 'ar'
                        ? 'جارٍ الحفظ في قاعدة البيانات...'
                        : 'Saving to database...'
                      : lang === 'ar'
                        ? 'اضغط حفظ لتثبيت تعديلات البيانات وعناوين المرفقات.'
                        : 'Click save to persist details and attachment titles.'}
                  </p>
                  <button
                    type="submit"
                    disabled={isBusy}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'حفظ التغييرات' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
