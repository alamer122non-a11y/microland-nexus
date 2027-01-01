import React, { useEffect, useState } from 'react';
import { Bold, Eye, EyeOff, Heading2, List, Pencil, Plus, Trash2, Upload, Video } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { NewsVideoPlayer } from '../NewsVideoPlayer';
import { resolveNewsVideoPlayback } from '../../utils/courseMedia';
import {
  deleteCmsNewsApi,
  saveCmsNewsApi,
  uploadProtectedFileApi,
} from '../../services/cmsApiService';
import {
  PORTAL_SECTIONS,
  canAccessTrack,
  createSlug,
  getDefaultTrackForRole,
  getRoleAllowedTracks,
  isSuperAdminRole,
} from '../../utils/nexusLogic';
import type { NewsArticle, NewsContentType, NewsStatus, PortalSection } from '../../types/nexus';

interface Props {
  news: NewsArticle[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
  defaultOpenNew?: boolean;
}

const EMPTY_FORM = {
  id: '',
  slug: '',
  section: 'micro_land_group' as PortalSection,
  titleEn: '',
  titleAr: '',
  subtitleEn: '',
  subtitleAr: '',
  contentEn: '',
  contentAr: '',
  contentType: 'Group News' as NewsContentType,
  categoryEn: 'Corporate',
  categoryAr: 'أخبار المجموعة',
  coverImage: '/media/official/drone_conf_koorasudan.jpg',
  videoUrl: '',
  authorName: 'MicroLand Editorial',
  status: 'Published' as NewsStatus,
  publishedAt: new Date().toISOString().slice(0, 10),
  scheduledAt: '',
  isHidden: false,
};

function toDateTimeLocalValue(value: unknown): string {
  if (!value) return '';
  const raw = typeof value === 'string' ? value : String(value);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminNewsManager({ news, onRefresh, notify, defaultOpenNew = false }: Props) {
  const { lang, staffToken, activeActor } = useApp();
  const [editing, setEditing] = useState<boolean>(defaultOpenNew);
  const [form, setForm] = useState({
    ...EMPTY_FORM,
    section: getDefaultTrackForRole(activeActor?.role),
  });
  const [saving, setSaving] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);

  const allowedTracks = getRoleAllowedTracks(activeActor?.role);
  const availableTracks = PORTAL_SECTIONS.filter((s) => allowedTracks.length === 0 || allowedTracks.includes(s.id));
  const scopedNews = isSuperAdminRole(activeActor?.role)
    ? news
    : news.filter((item) => canAccessTrack(activeActor?.role, item.section || 'micro_land_group'));

  useEffect(() => {
    if (defaultOpenNew) {
      setForm({
        ...EMPTY_FORM,
        section: getDefaultTrackForRole(activeActor?.role),
        publishedAt: new Date().toISOString().slice(0, 10),
      });
      setEditing(true);
    }
  }, [defaultOpenNew, activeActor?.role]);

  const openNew = () => {
    setForm({
      ...EMPTY_FORM,
      section: getDefaultTrackForRole(activeActor?.role),
      publishedAt: new Date().toISOString().slice(0, 10),
    });
    setEditing(true);
  };

  const openEdit = (item: NewsArticle) => {
    setForm({
      id: item.id,
      slug: item.slug,
      section: item.section || 'micro_land_group',
      titleEn: item.titleEn,
      titleAr: item.titleAr,
      subtitleEn: item.subtitleEn || '',
      subtitleAr: item.subtitleAr || '',
      contentEn: item.contentEn,
      contentAr: item.contentAr,
      contentType: item.contentType,
      categoryEn: item.categoryEn || 'Corporate',
      categoryAr: item.categoryAr || 'أخبار المجموعة',
      coverImage: item.coverImage || '',
      videoUrl: item.videoUrl || '',
      authorName: item.authorName || 'MicroLand Editorial',
      status: item.status,
      publishedAt: item.publishedAt || new Date().toISOString().slice(0, 10),
      scheduledAt: toDateTimeLocalValue(item.scheduledAt),
      isHidden: Boolean(item.isHidden),
    });
    setEditing(true);
  };

  const insertFormatting = (field: 'contentEn' | 'contentAr', token: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: `${prev[field]}${prev[field] ? '\n' : ''}${token}`,
    }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await uploadProtectedFileApi(file, staffToken);
      setForm((prev) => ({ ...prev, coverImage: res.url }));
      notify(lang === 'ar' ? 'تم رفع الصورة بنجاح' : 'Image uploaded successfully');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed');
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const looksLikeVideo =
      file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|m4v)$/i.test(file.name);
    if (!looksLikeVideo) {
      notify(
        lang === 'ar'
          ? 'يرجى اختيار ملف فيديو بصيغة MP4 أو WEBM.'
          : 'Please choose an MP4 or WEBM video file.',
      );
      input.value = '';
      return;
    }
    setUploadingVideo(true);
    try {
      const res = await uploadProtectedFileApi(file, staffToken);
      setForm((prev) => ({ ...prev, videoUrl: res.url }));
      notify(
        lang === 'ar'
          ? 'تم رفع الفيديو بنجاح، ويمكنك تشغيله الآن في نفس المكان مع جميع أزرار التحكم.'
          : 'Video uploaded successfully. It now plays inline with all playback controls.',
      );
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'فشل رفع الفيديو'
            : 'Video upload failed',
      );
    } finally {
      setUploadingVideo(false);
      input.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const slug = form.slug.trim() || createSlug(form.titleEn, 'news');
      await saveCmsNewsApi(
        {
          id: form.id || undefined,
          slug,
          section: form.section,
          titleEn: form.titleEn.trim(),
          titleAr: form.titleAr.trim(),
          subtitleEn: form.subtitleEn.trim(),
          subtitleAr: form.subtitleAr.trim(),
          contentEn: form.contentEn.trim(),
          contentAr: form.contentAr.trim(),
          contentType: form.contentType,
          categoryEn: form.categoryEn.trim(),
          categoryAr: form.categoryAr.trim(),
          coverImage: form.coverImage.trim(),
          videoUrl: form.videoUrl.trim(),
          authorName: form.authorName.trim(),
          status: form.status,
          publishedAt: form.publishedAt,
          scheduledAt: form.scheduledAt.trim(),
          isHidden: form.isHidden,
        },
        staffToken,
      );
      await onRefresh();
      setEditing(false);
      notify(lang === 'ar' ? 'تم حفظ الخبر في قاعدة البيانات' : 'News article saved');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: NewsArticle) => {
    try {
      await deleteCmsNewsApi(item.id, staffToken);
      await onRefresh();
      notify(lang === 'ar' ? 'تم حذف الخبر' : 'News article deleted');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleToggleHide = async (item: NewsArticle) => {
    try {
      await saveCmsNewsApi({ ...item, isHidden: !item.isHidden }, staffToken);
      await onRefresh();
      notify(item.isHidden ? (lang === 'ar' ? 'تم إظهار الخبر' : 'Article visible') : lang === 'ar' ? 'تم إخفاء الخبر' : 'Article hidden');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#071426]">
          {lang === 'ar' ? 'إدارة الأخبار والمحتوى الإعلامي' : 'Newsroom Content Management'}
        </h2>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إضافة خبر جديد' : 'New Article'}</span>
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">العنوان (AR) *</label>
              <input
                required
                dir="rtl"
                value={form.titleAr}
                onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Title (EN) *</label>
              <input
                required
                value={form.titleEn}
                onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">العنوان الفرعي (AR)</label>
              <input
                dir="rtl"
                value={form.subtitleAr}
                onChange={(e) => setForm({ ...form, subtitleAr: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Subtitle (EN)</label>
              <input
                value={form.subtitleEn}
                onChange={(e) => setForm({ ...form, subtitleEn: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-6 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'المسار المؤسسي' : 'Track'}</label>
              <select
                value={form.section}
                onChange={(e) => setForm({ ...form, section: e.target.value as PortalSection })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                {availableTracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {lang === 'ar' ? tr.nameAr : tr.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Content Type</label>
              <select
                value={form.contentType}
                onChange={(e) => setForm({ ...form, contentType: e.target.value as NewsContentType })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                {['Group News', 'Official Announcement', 'Initiative', 'Achievement', 'Report', 'Article', 'Tech News', 'Partnership'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as NewsStatus })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                {['Draft', 'Pending Review', 'Published', 'Scheduled', 'Archived'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Publish Date</label>
              <input
                type="date"
                value={form.publishedAt}
                onChange={(e) => setForm({ ...form, publishedAt: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'جدولة تلقائية' : 'Scheduled At'}</label>
              <input
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <label className="flex items-center gap-2 pt-6 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={form.isHidden}
                onChange={(e) => setForm({ ...form, isHidden: e.target.checked })}
                className="w-4 h-4 accent-[#D4AF37]"
              />
              <span>{lang === 'ar' ? 'إخفاء مؤقت' : 'Hide Article'}</span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex-1">
              <label className="block text-xs font-semibold mb-1">Cover Image Path / URL</label>
              <input
                value={form.coverImage}
                onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold hover:bg-[#F2F5F9] cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{lang === 'ar' ? 'رفع صورة' : 'Upload Cover'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageUpload} />
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="flex-1 w-full">
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'ar' ? 'فيديو الخبر (رابط أو ملف MP4 / WEBM)' : 'News Video URL or MP4 / WEBM Upload'}
                </label>
                <input
                  dir="ltr"
                  value={form.videoUrl}
                  onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                  placeholder="https://... or /uploads/video.mp4"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label
                  className={`inline-flex items-center gap-2 px-4 py-2 border border-slate-200 bg-white rounded-lg text-xs font-semibold hover:bg-[#F2F5F9] ${
                    uploadingVideo ? 'opacity-60 cursor-wait' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {uploadingVideo
                      ? lang === 'ar'
                        ? 'جارٍ رفع الفيديو...'
                        : 'Uploading video...'
                      : lang === 'ar'
                        ? 'رفع فيديو'
                        : 'Upload Video'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    className="hidden"
                    disabled={uploadingVideo}
                    onChange={handleVideoUpload}
                  />
                </label>
                {form.videoUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, videoUrl: '' }))}
                    className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600 hover:bg-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'إزالة الفيديو' : 'Remove Video'}
                  </button>
                )}
              </div>
            </div>

            {resolveNewsVideoPlayback(form.videoUrl) && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                  {lang === 'ar'
                    ? 'معاينة الفيديو — يعمل في نفس المكان مع جميع أزرار التحكم'
                    : 'Inline preview — plays right here with full playback controls'}
                </p>
                <NewsVideoPlayer
                  url={form.videoUrl}
                  poster={form.coverImage}
                  title={lang === 'ar' ? 'معاينة فيديو الخبر' : 'News video preview'}
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">المحتوى (AR) *</label>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => insertFormatting('contentAr', '**نقطة رئيسية**')} className="p-1 border rounded text-xs" title="Bold">
                    <Bold className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => insertFormatting('contentAr', '- بند جديد')} className="p-1 border rounded text-xs" title="List">
                    <List className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <textarea
                required
                dir="rtl"
                rows={6}
                value={form.contentAr}
                onChange={(e) => setForm({ ...form, contentAr: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">Content (EN) *</label>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => insertFormatting('contentEn', '**Key Point**')} className="p-1 border rounded text-xs" title="Bold">
                    <Bold className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => insertFormatting('contentEn', 'Section Title')} className="p-1 border rounded text-xs" title="Heading">
                    <Heading2 className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => insertFormatting('contentEn', '- Bullet item')} className="p-1 border rounded text-xs" title="List">
                    <List className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <textarea
                required
                rows={6}
                value={form.contentEn}
                onChange={(e) => setForm({ ...form, contentEn: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : lang === 'ar' ? 'حفظ ونشر الخبر' : 'Save Article'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-4 py-2.5 border border-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-[#F2F5F9] text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'العنوان' : 'Title'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التصنيف' : 'Type'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedNews.map((item) => (
                <tr key={item.id} className={item.isHidden ? 'bg-slate-50 opacity-70' : 'hover:bg-slate-50'}>
                  <td className="py-3 px-4 font-medium">
                    <p>{lang === 'ar' ? item.titleAr : item.titleEn}</p>
                    <p className="text-[11px] text-[#8A6A10] font-semibold">
                      {item.section || 'micro_land_group'}
                      {item.videoUrl ? (lang === 'ar' ? ' · يحتوي فيديو' : ' · Video') : ''}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{item.contentType}</td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    {item.status} {item.isHidden ? `(${lang === 'ar' ? 'مخفي' : 'Hidden'})` : ''}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono-tabular text-slate-500">{item.publishedAt}</td>
                  <td className="py-3 px-4 text-end">
                    <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleHide(item)}
                      className="p-1.5 text-slate-600 hover:text-[#071426] cursor-pointer"
                    >
                      {item.isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      aria-label={`Edit ${item.titleEn}`}
                      className="p-1.5 text-slate-600 hover:text-[#102C50] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      aria-label={`Delete ${item.titleEn}`}
                      className="p-1.5 text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
