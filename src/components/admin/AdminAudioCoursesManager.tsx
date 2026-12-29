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
  const [pendingNewId, setPendingNewId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<{
    kind: 'video' | 'slides' | 'pdf';
    current: number;
    total: number;
  } | null>(null);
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
    if (pendingNewId) {
      if (courses.some((c) => c.id === pendingNewId)) {
        setPendingNewId(null);
        setSelectedCourseId(pendingNewId);
      }
      return;
    }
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
  }, [selectedFromProps, pendingNewId, courses]);

  const isBusy = saving || Boolean(uploadingKey);
  const isNewDraft = Boolean(pendingNewId && draft?.id === pendingNewId);
  const resourceCounts = draft ? getCourseResourceCounts(draft) : null;

  const handleSelectCourse = (courseId: string) => {
    if (isBusy || courseId === draft?.id) return;
    if (pendingNewId) {
      const confirmed =
        typeof window === 'undefined' ||
        window.confirm(
          lang === 'ar'
            ? 'لديك دورة جديدة غير محفوظة. هل تريد تجاهلها واختيار دورة أخرى؟'
            : 'You have an unsaved new course. Discard it and open another course?',
        );
      if (!confirmed) return;
      setPendingNewId(null);
    }
    setSelectedCourseId(courseId);
  };

  const startNewCourse = () => {
    if (isBusy) return;
    if (draft && pendingNewId) {
      const confirmed =
        typeof window === 'undefined' ||
        window.confirm(
          lang === 'ar'
            ? 'لديك دورة جديدة غير محفوظة. هل تريد استبدالها بدورة جديدة؟'
            : 'You have an unsaved new course. Replace it with a new one?',
        );
      if (!confirmed) return;
    }
    const newId = `aud-${crypto.randomUUID().slice(0, 8)}`;
    const existingCodes = new Set(courses.map((c) => c.code.trim().toUpperCase()));
    let seq = courses.length + 1;
    let code = `AUD-${String(seq).padStart(2, '0')}`;
    while (existingCodes.has(code)) {
      seq += 1;
      code = `AUD-${String(seq).padStart(2, '0')}`;
    }
    const newCourse: AudioCourse = {
      id: newId,
      code,
      categoryAr: '',
      categoryEn: '',
      titleAr: '',
      titleEn: '',
      descriptionAr: '',
      descriptionEn: '',
      instructorAr: '',
      instructorEn: '',
      entityAr: '',
      entityEn: '',
      totalDurationLabel: '',
      episodes: [],
      resources: [],
    };
    setPendingNewId(newId);
    setDraft(newCourse);
    setVideoMode('upload');
    setVideoLinkValue('');
    setVideoTitleAr('');
    setVideoTitleEn('');
    setUrlValue('');
    setUrlTitleAr('');
    setUrlTitleEn('');
  };

  const cancelNewCourse = () => {
    if (isBusy) return;
    setPendingNewId(null);
    setSelectedCourseId(courses[0]?.id || '');
  };

  const persistCourse = async (nextDraft: AudioCourse, successMessage: string): Promise<boolean> => {
    const isNewCourse = !courses.some((c) => c.id === nextDraft.id);
    if (isNewCourse) {
      const missing =
        !nextDraft.code.trim() || !nextDraft.titleAr.trim() || !nextDraft.titleEn.trim();
      if (missing) {
        notify(
          lang === 'ar'
            ? 'أدخل رمز الدورة وعنوانها بالعربية والإنجليزية أولاً ثم اضغط «حفظ الدورة».'
            : 'Enter the course code and title in Arabic and English first, then click "Save Course".',
        );
        return false;
      }
    }
    setSaving(true);
    setDraft(nextDraft);
    try {
      const nextCourses = isNewCourse
        ? [...courses, nextDraft]
        : courses.map((c) => (c.id === nextDraft.id ? nextDraft : c));
      await saveCmsBlobApi('audio_courses', nextCourses, staffToken);
      await onRefresh();
      if (isNewCourse) {
        setSelectedCourseId(nextDraft.id);
        setPendingNewId(nextDraft.id);
      }
      if (successMessage) notify(successMessage);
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
    const episodes = draft.episodes || [];
    const nextDraft: AudioCourse = {
      ...draft,
      code: draft.code.trim(),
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
      totalDurationLabel: (draft.totalDurationLabel.trim() || (episodes.length > 0 ? recalcTotalDurationLabel(episodes) : '')),
    };
    const wasNew = !courses.some((c) => c.id === nextDraft.id);
    const saved = await persistCourse(
      nextDraft,
      wasNew
        ? lang === 'ar'
          ? 'تم إنشاء الدورة الجديدة وحفظها ونشرها في صفحة الدورات المسموعة.'
          : 'New course created, saved, and published to the audio courses page.'
        : lang === 'ar'
          ? 'تم حفظ بيانات الدورة والوسائط بنجاح.'
          : 'Course details and media saved successfully.',
    );
    if (!saved && !wasNew) setDraft(cloneCourse(selectedFromProps || draft));
  };

  const handleDeleteCourse = async () => {
    if (!draft || isBusy || !courses.some((c) => c.id === draft.id)) return;
    const targetTitle = lang === 'ar' ? draft.titleAr || draft.titleEn : draft.titleEn || draft.titleAr;
    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(
        lang === 'ar'
          ? `هل تريد حذف الدورة «${targetTitle}» نهائياً؟ سيتم حذف حلقاتها ووسائطها من الكتالوج.`
          : `Delete the course "${targetTitle}" permanently? Its episodes and media will be removed from the catalog.`,
      );
    if (!confirmed) return;
    setSaving(true);
    try {
      const nextCourses = courses.filter((c) => c.id !== draft.id);
      await saveCmsBlobApi('audio_courses', nextCourses, staffToken);
      await onRefresh();
      if (pendingNewId === draft.id) setPendingNewId(null);
      const nextSelectedId = nextCourses[0]?.id || '';
      setSelectedCourseId(nextSelectedId);
      if (!nextSelectedId) setDraft(null);
      notify(lang === 'ar' ? 'تم حذف الدورة من الكتالوج.' : 'Course deleted from the catalog.');
    } catch (err) {
      notify(err instanceof Error ? err.message : lang === 'ar' ? 'تعذر حذف الدورة.' : 'Unable to delete the course.');
    } finally {
      setSaving(false);
    }
  };

  const addEpisode = () => {
    if (!draft || isBusy) return;
    const nextNumber = draft.episodes.length + 1;
    const newEpisode: AudioEpisode = {
      id: `ep-${crypto.randomUUID().slice(0, 8)}`,
      number: String(nextNumber),
      titleAr: '',
      titleEn: '',
      durationLabel: '00:00',
      durationSec: 0,
      summaryAr: '',
      summaryEn: '',
      transcriptAr: '',
      transcriptEn: '',
    };
    const nextEpisodes = [...draft.episodes, newEpisode];
    setDraft({
      ...draft,
      episodes: nextEpisodes,
      totalDurationLabel: recalcTotalDurationLabel(nextEpisodes),
    });
  };

  const updateEpisode = (episodeId: string, patch: Partial<AudioEpisode>) => {
    if (!draft) return;
    const nextEpisodes = draft.episodes.map((ep) => {
      if (ep.id !== episodeId) return ep;
      const next = { ...ep, ...patch };
      if (patch.durationSec !== undefined) {
        const safeSec = Math.max(0, Math.round(Number(patch.durationSec) || 0));
        next.durationSec = safeSec;
        next.durationLabel = formatClock(safeSec);
      }
      return next;
    });
    setDraft({
      ...draft,
      episodes: nextEpisodes,
      totalDurationLabel: recalcTotalDurationLabel(nextEpisodes),
    });
  };

  const deleteEpisode = (episodeId: string) => {
    if (!draft || isBusy) return;
    const target = draft.episodes.find((ep) => ep.id === episodeId);
    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(
        lang === 'ar'
          ? `هل تريد حذف الحلقة ${target?.number || ''} «${target?.titleAr || target?.titleEn || ''}»؟`
          : `Delete episode ${target?.number || ''} "${target?.titleEn || target?.titleAr || ''}"?`,
      );
    if (!confirmed) return;
    const nextEpisodes = draft.episodes
      .filter((ep) => ep.id !== episodeId)
      .map((ep, index) => ({ ...ep, number: String(index + 1) }));
    setDraft({
      ...draft,
      episodes: nextEpisodes,
      totalDurationLabel: nextEpisodes.length > 0 ? recalcTotalDurationLabel(nextEpisodes) : '',
    });
  };

  const handleCourseUploads = async (files: File[], kind: 'video' | 'slides' | 'pdf') => {
    if (!draft || isBusy || files.length === 0) return;
    const currentDraft = draft;
    const isVideo = kind === 'video';
    const kindLabelAr = isVideo ? 'مقاطع فيديو' : kind === 'slides' ? 'عروض تقديمية' : 'ملفات PDF';
    const kindLabelEn = isVideo ? 'video' : kind === 'slides' ? 'presentation' : 'PDF';
    setUploadingKey(`course-${kind}`);
    const created: CourseResource[] = [];
    const rejectedLongVideos: string[] = [];
    const failed: string[] = [];
    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setUploadProgress({ kind, current: i + 1, total: files.length });
        try {
          let videoDurationSec: number | null = null;
          if (isVideo) {
            videoDurationSec = await readVideoDurationSec(file);
            if (videoDurationSec !== null && videoDurationSec > MAX_INLINE_VIDEO_DURATION_SEC) {
              rejectedLongVideos.push(`${file.name} (${formatClock(videoDurationSec)})`);
              continue;
            }
          }
          const uploaded = await uploadProtectedFileApi(file, staffToken);
          created.push({
            id: `res-${crypto.randomUUID().slice(0, 8)}`,
            kind,
            titleAr: '',
            titleEn: '',
            url: uploaded.url,
            fileName: file.name,
            mimeType: uploaded.mimeType,
            sizeBytes: uploaded.size,
            ...(isVideo && videoDurationSec !== null
              ? { durationSec: Math.max(1, Math.round(videoDurationSec)) }
              : {}),
          });
        } catch {
          failed.push(file.name);
        }
      }

      const parts: string[] = [];
      if (created.length > 0) {
        const existingCount = (currentDraft.resources || []).filter((r) => r.kind === kind).length;
        const numbered = created.map((resource, index) => {
          const seq = existingCount + index + 1;
          const suffix = seq > 1 ? ` ${seq}` : '';
          return {
            ...resource,
            titleAr: `${defaultResourceTitle(kind, 'ar', 'course')}${suffix}`,
            titleEn: `${defaultResourceTitle(kind, 'en', 'course')}${suffix}`,
          };
        });
        const nextDraft: AudioCourse = {
          ...currentDraft,
          resources: [...(currentDraft.resources || []), ...numbered],
        };
        const saved = await persistCourse(nextDraft, '');
        if (!saved) {
          setDraft(cloneCourse(currentDraft));
        } else {
          parts.push(
            lang === 'ar'
              ? `تم رفع ${numbered.length} من ${kindLabelAr} وحفظها ونشرها في صفحة الدورات المسموعة.`
              : `${numbered.length} ${kindLabelEn} item(s) uploaded, saved, and published to the audio courses page.`,
          );
        }
      }
      if (rejectedLongVideos.length > 0) {
        parts.push(
          lang === 'ar'
            ? `تم تجاهل الفيديوهات الأطول من 30 دقيقة: ${rejectedLongVideos.join('، ')} — استخدم تبويب «رابط تنزيل» لها.`
            : `Videos longer than 30 minutes were skipped: ${rejectedLongVideos.join(', ')} — use the "Download Link" tab for them.`,
        );
      }
      if (failed.length > 0) {
        parts.push(
          lang === 'ar'
            ? `تعذر رفع: ${failed.join('، ')}`
            : `Failed to upload: ${failed.join(', ')}`,
        );
      }
      if (parts.length > 0) notify(parts.join(' '));
    } finally {
      setUploadProgress(null);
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
    const sameKindCount = (draft.resources || []).filter((r) => r.kind === targetKind).length;
    const seq = sameKindCount + 1;
    const suffix = seq > 1 ? ` ${seq}` : '';
    const newResource: CourseResource = {
      id: `res-${crypto.randomUUID().slice(0, 8)}`,
      kind: targetKind,
      titleAr: videoTitleAr.trim() || `${defaultResourceTitle(targetKind, 'ar', 'course')}${suffix}`,
      titleEn: videoTitleEn.trim() || `${defaultResourceTitle(targetKind, 'en', 'course')}${suffix}`,
      url: normalized,
    };
    const saved = await persistCourse(
      { ...draft, resources: [...(draft.resources || []), newResource] },
      lang === 'ar'
        ? isDownloadLink
          ? 'تمت إضافة رابط تنزيل الفيديو وحفظه ونشره في صفحة الدورات المسموعة.'
          : 'تمت إضافة رابط الفيديو وحفظه ونشره في صفحة الدورات المسموعة.'
        : isDownloadLink
          ? 'Video download link added, saved, and published.'
          : 'Video link added, saved, and published.',
    );
    if (saved) {
      setVideoLinkValue('');
      setVideoTitleAr('');
      setVideoTitleEn('');
    } else {
      setDraft(cloneCourse(draft));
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
      videoUrl: target && draft.videoUrl === target.url ? undefined : draft.videoUrl,
      resources: (draft.resources || []).filter((r) => r.id !== resourceId),
    };
    await persistCourse(
      nextDraft,
      lang === 'ar' ? 'تم حذف المرفق من الدورة.' : 'Attachment removed from the course.',
    );
  };

  const renderResourceCard = (resource: CourseResource) => (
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
              {[
                resource.durationSec ? formatClock(resource.durationSec) : '',
                formatFileSize(resource.sizeBytes),
                resource.mimeType || '',
              ]
                .filter(Boolean)
                .join(' · ')}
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
  );

  const resourceGroups: Array<{
    key: string;
    labelAr: string;
    labelEn: string;
    kinds: CourseResourceKind[];
  }> = [
    { key: 'videos', labelAr: 'الفيديوهات وروابط التنزيل', labelEn: 'Videos & Download Links', kinds: ['video', 'download'] },
    { key: 'slides', labelAr: 'العروض التقديمية (PowerPoint)', labelEn: 'PowerPoint Presentations', kinds: ['slides'] },
    { key: 'pdf', labelAr: 'ملفات PDF', labelEn: 'PDF Files', kinds: ['pdf'] },
    { key: 'other', labelAr: 'روابط أخرى', labelEn: 'Other Links', kinds: ['audio', 'link'] },
  ];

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
                ? 'لكل دورة: مجموعة من الفيديوهات (رفع عدة ملفات معاً أو روابط فيديو، وكل فيديو حتى 30 دقيقة، أو روابط تنزيل للفيديوهات الأطول)، ومجموعة من عروض PowerPoint، ومجموعة من ملفات PDF — يمكن اختيار عدة ملفات في مرة واحدة. ولكل حلقة: ارفع التسجيل الصوتي العربي والإنجليزي. تُحفظ الوسائط وتظهر مباشرة في صفحة الدورات المسموعة.'
                : 'Per course: a collection of videos (upload multiple files at once or add video links, each up to 30 minutes, or download links for longer videos), plus a collection of PowerPoint presentations and a collection of PDFs — you can select multiple files at once. Per episode: upload Arabic and English narration audio. Changes are saved and published immediately to the audio courses page.'}
            </p>
          </div>
        </div>
        <span className="font-mono-tabular text-xs font-bold bg-[#D4AF37] text-[#071426] px-3 py-1.5 rounded-lg">
          {courses.length} {lang === 'ar' ? 'دورات' : 'courses'}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Course selector */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-[#071426] px-1">
              {lang === 'ar' ? 'الدورات المسموعة' : 'Audio Courses'}
            </h3>
            <button
              type="button"
              disabled={isBusy}
              onClick={startNewCourse}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#071426] text-[#D4AF37] text-[11px] font-bold hover:bg-[#102C50] disabled:opacity-60 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'دورة جديدة' : 'New Course'}</span>
            </button>
          </div>
          {isNewDraft && (
            <div className="w-full text-start rounded-xl border border-dashed border-[#D4AF37] bg-[#071426] text-white p-3 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-[#D4AF37]">
                  {draft?.code || (lang === 'ar' ? 'رمز جديد' : 'NEW')}
                </span>
                <span className="text-[#D4AF37]">{lang === 'ar' ? 'جديدة — غير منشورة' : 'New — not published'}</span>
              </div>
              <p className="text-xs font-bold leading-snug">
                {draft?.titleAr || draft?.titleEn || (lang === 'ar' ? 'دورة جديدة بدون عنوان' : 'Untitled new course')}
              </p>
              <p className="text-[11px] text-slate-300">
                {lang === 'ar'
                  ? `${draft?.episodes?.length || 0} حلقات — أكمل البيانات ثم اضغط حفظ`
                  : `${draft?.episodes?.length || 0} episodes — fill details then save`}
              </p>
            </div>
          )}
          {courses.length === 0 && !isNewDraft && (
            <p className="rounded-lg bg-[#F8FAFC] border border-dashed border-slate-300 p-3 text-[11px] text-slate-500 text-center leading-relaxed">
              {lang === 'ar'
                ? 'لا توجد دورات مسموعة في قاعدة البيانات حالياً. اضغط «دورة جديدة» لإنشاء أول دورة.'
                : 'No audio courses found in the database yet. Click "New Course" to create the first one.'}
            </p>
          )}
          <div className="space-y-2">
            {courses.map((course) => {
              const active = course.id === (draft?.id || selectedFromProps?.id);
              const counts = getCourseResourceCounts(course);
              const mediaTotal = counts.video + counts.download + counts.slides + counts.pdf;
              return (
                <button
                  key={course.id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleSelectCourse(course.id)}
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
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-5">
          {!draft ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500 space-y-4">
              <p>{lang === 'ar' ? 'اختر دورة للبدء أو أنشئ دورة جديدة.' : 'Select a course to start or create a new course.'}</p>
              <button
                type="button"
                disabled={isBusy}
                onClick={startNewCourse}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] disabled:opacity-60 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'ar' ? 'إنشاء دورة جديدة' : 'Create New Course'}</span>
              </button>
            </div>
          ) : (
            <>
              {isNewDraft && (
                <div className="order-1 rounded-xl border border-[#D4AF37]/50 bg-[#071426] text-white p-4 text-xs leading-relaxed">
                  <p className="font-bold text-[#D4AF37]">
                    {lang === 'ar' ? 'دورة جديدة (لم تُنشر بعد)' : 'New course (not published yet)'}
                  </p>
                  <p className="text-slate-200 mt-1">
                    {lang === 'ar'
                      ? 'أكمل بيانات الدورة بالأسفل (الرمز، العنوان العربي والإنجليزي، الوصف...)، أضف الحلقات إن رغبت، ثم اضغط «حفظ الدورة ونشرها» في أسفل الصفحة. بعد الحفظ تظهر الدورة في الكتالوج العام وفي قائمة اختيار الدورة عند اعتماد المسجّلين.'
                      : 'Fill in the course details below (code, Arabic/English title, description...), add episodes if needed, then click "Save & Publish Course" at the bottom. After saving, the course appears in the public catalog and in the course picker when approving registrants.'}
                  </p>
                </div>
              )}
              {!isNewDraft && (
                <>
              {/* Course media uploads */}
              <section className="order-3 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#071426]">
                      {lang === 'ar'
                        ? 'وسائط الدورة: مجموعة فيديوهات، مجموعة عروض PowerPoint، ومجموعة ملفات PDF'
                        : 'Course Media: Video Collection, PowerPoint Collection & PDF Collection'}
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

                {/* Course video collection: upload multiple videos at once, or add video links */}
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-[#8A6A10] flex items-center justify-center shrink-0">
                        <Film className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-xs font-bold text-[#071426]">
                          {lang === 'ar'
                            ? 'مجموعة فيديوهات الدورة (يمكن إضافة أكثر من فيديو)'
                            : 'Course Video Collection (add multiple videos)'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                          {lang === 'ar'
                            ? 'لكل دورة مجموعة فيديوهات: ارفع عدة ملفات فيديو (MP4 / WEBM) مرة واحدة، أو أضف روابط فيديو (YouTube / Google Drive / رابط مباشر). كل فيديو حتى 30 دقيقة، وللفيديوهات الأطول استخدم «رابط تنزيل». تُضاف الفيديوهات الجديدة إلى المجموعة ولا تستبدل السابقة.'
                            : 'Each course has a video collection: upload several video files (MP4 / WEBM) at once, or add video links (YouTube / Google Drive / direct MP4). Each video is up to 30 minutes; for longer videos use "Download Link". New videos are added to the collection without replacing previous ones.'}
                        </p>
                      </div>
                    </div>
                    {(resourceCounts?.video || 0) + (resourceCounts?.download || 0) > 0 && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                        {lang === 'ar'
                          ? `الفيديوهات: ${(resourceCounts?.video || 0) + (resourceCounts?.download || 0)}`
                          : `Videos: ${(resourceCounts?.video || 0) + (resourceCounts?.download || 0)}`}
                      </span>
                    )}
                  </div>

                  <div
                    role="tablist"
                    aria-label={lang === 'ar' ? 'طريقة إضافة الفيديو' : 'Video source'}
                    className="inline-flex flex-wrap rounded-lg bg-white border border-slate-200 p-1 gap-1"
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
                      <span>{lang === 'ar' ? 'رفع ملفات فيديو (متعدد)' : 'Upload Video Files (multiple)'}</span>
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
                            ? `جارٍ رفع الفيديوهات${uploadProgress ? ` (${uploadProgress.current} من ${uploadProgress.total})` : ''}...`
                            : `Uploading videos${uploadProgress ? ` (${uploadProgress.current} of ${uploadProgress.total})` : ''}...`
                          : lang === 'ar'
                            ? 'اختر ملف فيديو أو أكثر (MP4 / WEBM) — حتى 30 دقيقة لكل فيديو'
                            : 'Choose one or more video files (MP4 / WEBM) — up to 30 minutes each'}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {lang === 'ar'
                          ? 'يمكنك تحديد عدة ملفات معاً (Ctrl / Shift) — حتى 100 ميجابايت لكل ملف. الفيديوهات الأطول من 30 دقيقة تُتجاهل تلقائياً.'
                          : 'You can select multiple files at once (Ctrl / Shift) — up to 100 MB each. Videos longer than 30 minutes are skipped automatically.'}
                      </span>
                      <input
                        type="file"
                        accept={ACCEPT_BY_KIND.video}
                        multiple
                        className="hidden"
                        disabled={isBusy}
                        onChange={(e) => {
                          const list = Array.from(e.target.files || []);
                          e.target.value = '';
                          if (list.length > 0) void handleCourseUploads(list, 'video');
                        }}
                      />
                    </label>
                  ) : (
                    <form onSubmit={handleAddVideoLink} className="grid sm:grid-cols-12 gap-2">
                      {videoMode === 'download' && (
                        <p className="sm:col-span-12 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 leading-relaxed">
                          {lang === 'ar'
                            ? 'الفيديوهات التي تزيد مدتها عن 30 دقيقة لا تُشغَّل داخل الصفحة، بل تظهر للطلاب كزر «تحميل الفيديو». ضع هنا رابط تحميل الفيديو (مثل Google Drive / OneDrive / رابط ملف مباشر) — يمكنك إضافة أكثر من رابط تنزيل.'
                            : 'Videos longer than 30 minutes are not played inline; students see a "Download Video" button instead. Paste the video download link here (e.g. Google Drive / OneDrive / direct file link) — you can add more than one download link.'}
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
                                ? 'إضافة رابط التنزيل'
                                : 'Add Download Link'
                              : lang === 'ar'
                                ? 'إضافة رابط الفيديو'
                                : 'Add Video Link'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>

                {/* PowerPoint & PDF collections: upload multiple files at once */}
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
                          ? `جارٍ رفع العروض التقديمية${uploadProgress ? ` (${uploadProgress.current} من ${uploadProgress.total})` : ''}...`
                          : `Uploading presentations${uploadProgress ? ` (${uploadProgress.current} of ${uploadProgress.total})` : ''}...`
                        : lang === 'ar'
                          ? 'رفع مجموعة عروض PowerPoint (PPT / PPTX)'
                          : 'Upload PowerPoint Collection (PPT / PPTX)'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {lang === 'ar'
                        ? 'حدد ملفاً أو أكثر معاً — معاينة عبر عارض Office'
                        : 'Select one or more files at once — previewed via Office viewer'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPT_BY_KIND.slides}
                      multiple
                      className="hidden"
                      disabled={isBusy}
                      onChange={(e) => {
                        const list = Array.from(e.target.files || []);
                        e.target.value = '';
                        if (list.length > 0) void handleCourseUploads(list, 'slides');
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
                          ? `جارٍ رفع ملفات PDF${uploadProgress ? ` (${uploadProgress.current} من ${uploadProgress.total})` : ''}...`
                          : `Uploading PDF files${uploadProgress ? ` (${uploadProgress.current} of ${uploadProgress.total})` : ''}...`
                        : lang === 'ar'
                          ? 'رفع مجموعة ملفات PDF'
                          : 'Upload PDF Collection'}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {lang === 'ar'
                        ? 'حدد ملفاً أو أكثر معاً — معاينة مدمجة داخل الصفحة'
                        : 'Select one or more files at once — embedded preview in page'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPT_BY_KIND.pdf}
                      multiple
                      className="hidden"
                      disabled={isBusy}
                      onChange={(e) => {
                        const list = Array.from(e.target.files || []);
                        e.target.value = '';
                        if (list.length > 0) void handleCourseUploads(list, 'pdf');
                      }}
                    />
                  </label>
                </div>

                <p className="text-[11px] text-slate-500">
                  {lang === 'ar'
                    ? 'ملاحظة: يتم حفظ الوسائط ونشرها فوراً في صفحة الدورات المسموعة. يمكن رفع عدة فيديوهات وعروض PowerPoint وملفات PDF في مرة واحدة، وكل إضافة جديدة تُضاف إلى مجموعة الدورة.'
                    : 'Media is saved and published immediately to the audio courses page. Multiple videos, PowerPoint presentations, and PDFs can be uploaded in one go, and new items are added to the course collection.'}
                </p>

                {/* Existing resources grouped by type */}
                {(draft.resources || []).length > 0 && (
                  <div className="space-y-4">
                    <h4 className="text-xs font-bold text-[#071426]">
                      {lang === 'ar'
                        ? `مرفقات الدورة الحالية (${(draft.resources || []).length})`
                        : `Current course attachments (${(draft.resources || []).length})`}
                    </h4>
                    {resourceGroups.map((group) => {
                      const items = (draft.resources || []).filter((r) => group.kinds.includes(r.kind));
                      if (items.length === 0) return null;
                      return (
                        <div key={group.key} className="space-y-2">
                          <h5 className="text-[11px] font-bold text-[#8A6A10] flex items-center gap-1.5">
                            <ResourceKindIcon kind={group.kinds[0]} className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? group.labelAr : group.labelEn}</span>
                            <span className="font-mono-tabular text-slate-500">({items.length})</span>
                          </h5>
                          <div className="space-y-2">{items.map(renderResourceCard)}</div>
                        </div>
                      );
                    })}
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

              {/* Episodes editor */}
              <section className="order-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#071426] flex items-center gap-2">
                      <AudioLines className="w-4 h-4 text-[#8A6A10]" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'حلقات الدورة (العناوين والنصوص)' : 'Course Episodes (Titles & Text)'}</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {lang === 'ar'
                        ? 'أضف حلقات الدورة وحرّر عنوانها بالعربية والإنجليزية ومدتها بالثواني والملخص والنص. لا تنسَ الضغط على «حفظ الدورة» لحفظ التعديلات.'
                        : 'Add episodes and edit their Arabic/English titles, duration in seconds, summary and transcript. Remember to click "Save Course" to persist changes.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={addEpisode}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] disabled:opacity-60 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'إضافة حلقة' : 'Add Episode'}</span>
                  </button>
                </div>

                {draft.episodes.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-center text-xs text-slate-500">
                    {lang === 'ar'
                      ? 'لا توجد حلقات بعد. اضغط «إضافة حلقة» لإنشاء الحلقة الأولى.'
                      : 'No episodes yet. Click "Add Episode" to create the first one.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {draft.episodes.map((ep, index) => (
                      <div key={ep.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#071426]">
                            <span className="font-mono-tabular text-[#8A6A10] me-1.5">
                              {ep.number || index + 1}.
                            </span>
                            {lang === 'ar'
                              ? ep.titleAr || `حلقة ${index + 1}`
                              : ep.titleEn || `Episode ${index + 1}`}
                          </p>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => deleteEpisode(ep.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-rose-600 hover:border-rose-300 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{lang === 'ar' ? 'حذف الحلقة' : 'Delete Episode'}</span>
                          </button>
                        </div>
                        <div className="grid sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-2">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                              {lang === 'ar' ? 'الرقم' : 'No.'}
                            </label>
                            <input
                              value={ep.number}
                              onChange={(e) => updateEpisode(ep.id, { number: e.target.value })}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                              {lang === 'ar' ? 'العنوان (AR)' : 'Title (AR)'}
                            </label>
                            <input
                              dir="rtl"
                              value={ep.titleAr}
                              onChange={(e) => updateEpisode(ep.id, { titleAr: e.target.value })}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                              {lang === 'ar' ? 'العنوان (EN)' : 'Title (EN)'}
                            </label>
                            <input
                              value={ep.titleEn}
                              onChange={(e) => updateEpisode(ep.id, { titleEn: e.target.value })}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                              {lang === 'ar' ? 'المدة (ثانية)' : 'Duration (sec)'}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={ep.durationSec}
                              onChange={(e) => updateEpisode(ep.id, { durationSec: Number(e.target.value) || 0 })}
                              className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white font-mono-tabular"
                            />
                          </div>
                        </div>
                        <div className="grid md:grid-cols-2 gap-2">
                          <textarea
                            dir="rtl"
                            rows={2}
                            value={ep.summaryAr}
                            onChange={(e) => updateEpisode(ep.id, { summaryAr: e.target.value })}
                            placeholder={lang === 'ar' ? 'الملخص (AR)' : 'Summary (AR)'}
                            className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                          />
                          <textarea
                            rows={2}
                            value={ep.summaryEn}
                            onChange={(e) => updateEpisode(ep.id, { summaryEn: e.target.value })}
                            placeholder={lang === 'ar' ? 'الملخص (EN)' : 'Summary (EN)'}
                            className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                          />
                          <textarea
                            dir="rtl"
                            rows={4}
                            value={ep.transcriptAr}
                            onChange={(e) => updateEpisode(ep.id, { transcriptAr: e.target.value })}
                            placeholder={lang === 'ar' ? 'النص الكامل (AR)' : 'Transcript (AR)'}
                            className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                          />
                          <textarea
                            rows={4}
                            value={ep.transcriptEn}
                            onChange={(e) => updateEpisode(ep.id, { transcriptEn: e.target.value })}
                            placeholder={lang === 'ar' ? 'النص الكامل (EN)' : 'Transcript (EN)'}
                            className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Episode audio management */}
              <section className="order-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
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

                {(draft.episodes || []).length === 0 && (
                  <p className="rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-4 text-center text-xs text-slate-500">
                    {lang === 'ar'
                      ? 'أضف حلقة أولاً من قسم «حلقات الدورة» بالأعلى ثم ارفع تسجيلها الصوتي هنا.'
                      : 'Add an episode in the "Course Episodes" section above, then upload its narration audio here.'}
                  </p>
                )}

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
                </>
              )}

              {/* Course metadata */}
              <form onSubmit={handleSaveMetadata} className="order-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-bold text-[#071426]">
                    {lang === 'ar' ? 'بيانات الدورة والنصوص التعريفية' : 'Course Details & Descriptions'}
                  </h3>
                  <span className="text-[11px] text-slate-500">{draft.code}</span>
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'رمز الدورة (Code)' : 'Course Code'}
                    </label>
                    <input
                      dir="ltr"
                      required
                      value={draft.code}
                      onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                      placeholder="AUD-05"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'المعرّف الداخلي (ID)' : 'Internal ID'}
                    </label>
                    <input
                      dir="ltr"
                      readOnly
                      value={draft.id}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono-tabular bg-slate-50 text-slate-500"
                    />
                  </div>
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
                      : isNewDraft
                        ? lang === 'ar'
                          ? 'أكمل البيانات المطلوبة ثم اضغط «حفظ الدورة ونشرها» لتظهر في الكتالوج.'
                          : 'Complete the required fields then click "Save & Publish Course" to make it live in the catalog.'
                        : lang === 'ar'
                          ? 'اضغط حفظ لتثبيت تعديلات البيانات والحلقات وعناوين المرفقات.'
                          : 'Click save to persist details, episodes, and attachment titles.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {isNewDraft && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={cancelNewCourse}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-bold hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                      >
                        <span>{lang === 'ar' ? 'إلغاء الدورة الجديدة' : 'Discard New Course'}</span>
                      </button>
                    )}
                    {!isNewDraft && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteCourse()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'ar' ? 'حذف الدورة' : 'Delete Course'}</span>
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] disabled:opacity-60 cursor-pointer"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {isNewDraft
                          ? lang === 'ar'
                            ? 'حفظ الدورة ونشرها'
                            : 'Save & Publish Course'
                          : lang === 'ar'
                            ? 'حفظ التغييرات'
                            : 'Save Changes'}
                      </span>
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
