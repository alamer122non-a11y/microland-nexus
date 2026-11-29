import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  deleteCmsOnlineCourseApi,
  deleteCmsOnlineRegistrationApi,
  resolveBearerHeader,
  saveCmsOnlineCourseApi,
  updateCmsOnlineRegistrationApi,
} from '../../services/cmsApiService';
import type {
  OnlineCourse,
  OnlineCourseRegistration,
  OnlineCourseStatus,
  OnlinePlatform,
} from '../../types/nexus';
import { buildOnlineRegistrationsCsv, sanitizeMeetingUrl } from '../../utils/nexusLogic';

interface AdminOnlineCoursesManagerProps {
  courses: OnlineCourse[];
  registrations: OnlineCourseRegistration[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

const EMPTY_COURSE_DRAFT = {
  id: '',
  code: 'ONL-05',
  platform: 'Google Meet' as OnlinePlatform,
  titleEn: '',
  titleAr: '',
  categoryEn: 'Digital Transformation',
  categoryAr: 'التحول الرقمي',
  instructorEn: '',
  instructorAr: '',
  entityEn: 'MicroLand Organization for Education & Sustainable Digital Learning',
  entityAr: 'منظمة مايكرولاند للتعليم والتعليم الرقمي المستدام',
  sessionDate: '2026-12-28',
  timeLabel: '19:00 - 21:00 (Sudan Time)',
  durationHours: 2,
  summaryEn: '',
  summaryAr: '',
  topicsEnText: '',
  topicsArText: '',
  meetingUrl: '',
  meetingPasscode: '',
  status: 'Upcoming' as OnlineCourseStatus,
  isHidden: false,
};

export function AdminOnlineCoursesManager({
  courses,
  registrations,
  onRefresh,
  notify,
}: AdminOnlineCoursesManagerProps) {
  const { lang, pick, staffToken } = useApp();
  const [subTab, setSubTab] = useState<'courses' | 'registrations'>('courses');

  // Course editor state
  const [draft, setDraft] = useState(EMPTY_COURSE_DRAFT);
  const [savingCourse, setSavingCourse] = useState(false);

  // Registrants registry state
  const [query, setQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'All' | OnlinePlatform>('All');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [exporting, setExporting] = useState(false);

  const filteredRegistrations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registrations.filter((r) => {
      if (platformFilter !== 'All' && r.platform !== platformFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.registrationCode.toLowerCase().includes(q) ||
        r.courseTitle.toLowerCase().includes(q) ||
        (r.city || '').toLowerCase().includes(q)
      );
    });
  }, [registrations, platformFilter, query]);

  const handleEditCourse = (c: OnlineCourse) => {
    setDraft({
      id: c.id,
      code: c.code,
      platform: c.platform,
      titleEn: c.titleEn,
      titleAr: c.titleAr,
      categoryEn: c.categoryEn,
      categoryAr: c.categoryAr,
      instructorEn: c.instructorEn,
      instructorAr: c.instructorAr,
      entityEn: c.entityEn,
      entityAr: c.entityAr,
      sessionDate: c.sessionDate,
      timeLabel: c.timeLabel,
      durationHours: c.durationHours,
      summaryEn: c.summaryEn,
      summaryAr: c.summaryAr,
      topicsEnText: (c.topicsEn || []).join('\n'),
      topicsArText: (c.topicsAr || []).join('\n'),
      meetingUrl: c.meetingUrl || '',
      meetingPasscode: c.meetingPasscode || '',
      status: c.status,
      isHidden: Boolean(c.isHidden),
    });
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCourse(true);
    try {
      await saveCmsOnlineCourseApi(
        {
          id: draft.id || undefined,
          code: draft.code.trim(),
          platform: draft.platform,
          titleEn: draft.titleEn.trim(),
          titleAr: draft.titleAr.trim(),
          categoryEn: draft.categoryEn.trim(),
          categoryAr: draft.categoryAr.trim(),
          instructorEn: draft.instructorEn.trim(),
          instructorAr: draft.instructorAr.trim(),
          entityEn: draft.entityEn.trim(),
          entityAr: draft.entityAr.trim(),
          sessionDate: draft.sessionDate.trim(),
          timeLabel: draft.timeLabel.trim(),
          durationHours: Number(draft.durationHours) || 2,
          summaryEn: draft.summaryEn.trim(),
          summaryAr: draft.summaryAr.trim(),
          topicsEn: draft.topicsEnText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
          topicsAr: draft.topicsArText
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean),
          meetingUrl: draft.meetingUrl.trim(),
          meetingPasscode: draft.meetingPasscode.trim(),
          status: draft.status,
          isHidden: draft.isHidden,
        },
        staffToken,
      );
      setDraft(EMPTY_COURSE_DRAFT);
      await onRefresh();
      notify(lang === 'ar' ? 'تم حفظ الدورة الأونلاين ورابط الغرفة بنجاح.' : 'Online course saved successfully.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save online course.');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      let blob: Blob;
      if (isSupabaseConfigured) {
        const csvText = buildOnlineRegistrationsCsv(filteredRegistrations);
        blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' });
      } else {
        const headers = await resolveBearerHeader(staffToken);
        const res = await fetch('/api/export/online-registrations.csv', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        if (!res.ok) throw new Error('Export failed');
        blob = await res.blob();
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'microland-online-registrants.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(lang === 'ar' ? 'تم تصدير سجل مسجلي الدورات الأونلاين.' : 'Online registrants CSV exported.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Supervisor Header Strip */}
      <div className="bg-[#071426] text-white rounded-xl border border-[#D4AF37]/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-[#D4AF37]">
              {lang === 'ar'
                ? 'إدارة الدورات الأونلاين (Google Meet & Zoom) وسجل المسجلين'
                : 'Online Courses Management (Google Meet & Zoom) & Registrants'}
            </p>
            <p className="text-slate-300">
              {lang === 'ar'
                ? 'إعداد روابط غرف البث المباشر المحمية وكلمات المرور، وإدارة بيانات المشاركين المسجلين في كل دورة.'
                : 'Configure protected Google Meet & Zoom classroom links, passcodes, and review verified session attendees.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('courses')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition-colors ${
              subTab === 'courses' ? 'bg-[#D4AF37] text-[#071426]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? `الدورات (${courses.length})` : `Courses (${courses.length})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('registrations')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition-colors ${
              subTab === 'registrations' ? 'bg-[#D4AF37] text-[#071426]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? `المسجلون (${registrations.length})` : `Registrants (${registrations.length})`}</span>
          </button>
        </div>
      </div>

      {subTab === 'courses' ? (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Form Editor (5 cols) */}
          <form onSubmit={handleSaveCourse} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#071426]">
                {draft.id
                  ? lang === 'ar'
                    ? 'تعديل دورة أونلاين'
                    : 'Edit Online Course'
                  : lang === 'ar'
                    ? 'إضافة دورة أونلاين جديدة'
                    : 'Create Online Course'}
              </h3>
              {draft.id && (
                <button
                  type="button"
                  onClick={() => setDraft(EMPTY_COURSE_DRAFT)}
                  className="text-xs text-slate-500 hover:text-[#071426] underline cursor-pointer"
                >
                  {lang === 'ar' ? 'جديد' : 'Reset'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'ar' ? 'المنصة' : 'Platform'}
                </label>
                <select
                  value={draft.platform}
                  onChange={(e) => setDraft({ ...draft, platform: e.target.value as OnlinePlatform })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="Google Meet">Google Meet</option>
                  <option value="Zoom">Zoom</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'ar' ? 'الحالة' : 'Status'}
                </label>
                <select
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as OnlineCourseStatus })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="Live Now">Live Now</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Recording Available">Recording Available</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'ar' ? 'الرمز' : 'Code'}
                </label>
                <input
                  required
                  value={draft.code}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'ar' ? 'التاريخ' : 'Session Date'}
                </label>
                <input
                  required
                  value={draft.sessionDate}
                  onChange={(e) => setDraft({ ...draft, sessionDate: e.target.value })}
                  placeholder="2026-12-28"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono-tabular"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {lang === 'ar' ? 'الساعات' : 'Hours'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={draft.durationHours}
                  onChange={(e) => setDraft({ ...draft, durationHours: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {lang === 'ar' ? 'توقيت الجلسة' : 'Session Time Window'}
              </label>
              <input
                required
                value={draft.timeLabel}
                onChange={(e) => setDraft({ ...draft, timeLabel: e.target.value })}
                placeholder="19:00 - 21:00 (Sudan Time)"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>

            <div className="space-y-2">
              <input
                required
                value={draft.titleAr}
                onChange={(e) => setDraft({ ...draft, titleAr: e.target.value })}
                placeholder={lang === 'ar' ? 'عنوان الدورة بالعربية *' : 'Course Title (Arabic) *'}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                required
                value={draft.titleEn}
                onChange={(e) => setDraft({ ...draft, titleEn: e.target.value })}
                placeholder={lang === 'ar' ? 'عنوان الدورة بالإنجليزية *' : 'Course Title (English) *'}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={draft.instructorAr}
                onChange={(e) => setDraft({ ...draft, instructorAr: e.target.value })}
                placeholder={lang === 'ar' ? 'اسم المحاضر (عربي)' : 'Instructor (AR)'}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                required
                value={draft.instructorEn}
                onChange={(e) => setDraft({ ...draft, instructorEn: e.target.value })}
                placeholder={lang === 'ar' ? 'اسم المحاضر (إنجليزي)' : 'Instructor (EN)'}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={draft.entityAr}
                onChange={(e) => setDraft({ ...draft, entityAr: e.target.value })}
                placeholder={lang === 'ar' ? 'الكيان المنفذ (عربي)' : 'Entity (AR)'}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <input
                value={draft.entityEn}
                onChange={(e) => setDraft({ ...draft, entityEn: e.target.value })}
                placeholder={lang === 'ar' ? 'الكيان المنفذ (إنجليزي)' : 'Entity (EN)'}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
              <p className="text-[11px] font-bold text-[#071426]">
                {lang === 'ar' ? 'بيانات غرفة Google Meet / Zoom (محمية حتى التسجيل)' : 'Protected Meeting Room Credentials'}
              </p>
              <input
                type="url"
                value={draft.meetingUrl}
                onChange={(e) => setDraft({ ...draft, meetingUrl: e.target.value })}
                placeholder="https://meet.google.com/... or https://zoom.us/j/..."
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono-tabular"
              />
              <input
                value={draft.meetingPasscode}
                onChange={(e) => setDraft({ ...draft, meetingPasscode: e.target.value })}
                placeholder={lang === 'ar' ? 'رمز الدخول / كلمة المرور (اختياري)' : 'Meeting Passcode (Optional)'}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono-tabular"
              />
            </div>

            <textarea
              required
              rows={2}
              value={draft.summaryAr}
              onChange={(e) => setDraft({ ...draft, summaryAr: e.target.value })}
              placeholder={lang === 'ar' ? 'وصف الدورة بالعربية *' : 'Summary (Arabic) *'}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />
            <textarea
              required
              rows={2}
              value={draft.summaryEn}
              onChange={(e) => setDraft({ ...draft, summaryEn: e.target.value })}
              placeholder={lang === 'ar' ? 'وصف الدورة بالإنجليزية *' : 'Summary (English) *'}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />

            <textarea
              rows={2}
              value={draft.topicsArText}
              onChange={(e) => setDraft({ ...draft, topicsArText: e.target.value })}
              placeholder={lang === 'ar' ? 'محاور الدورة بالعربية (سطر لكل محور)' : 'Arabic Topics (one per line)'}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />
            <textarea
              rows={2}
              value={draft.topicsEnText}
              onChange={(e) => setDraft({ ...draft, topicsEnText: e.target.value })}
              placeholder={lang === 'ar' ? 'محاور الدورة بالإنجليزية (سطر لكل محور)' : 'English Topics (one per line)'}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
            />

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.isHidden}
                onChange={(e) => setDraft({ ...draft, isHidden: e.target.checked })}
              />
              <span>{lang === 'ar' ? 'إخفاء مؤقت عن الزوار' : 'Hide from public catalog'}</span>
            </label>

            <button
              type="submit"
              disabled={savingCourse}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#071426] hover:bg-[#102C50] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>
                {savingCourse
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : draft.id
                    ? lang === 'ar'
                      ? 'تحديث الدورة'
                      : 'Update Course'
                    : lang === 'ar'
                      ? 'حفظ ونشر الدورة'
                      : 'Publish Online Course'}
              </span>
            </button>
          </form>

          {/* Existing Courses List (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {courses.map((course) => {
              const safeUrl = sanitizeMeetingUrl(course.meetingUrl || '');
              return (
                <div key={course.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono-tabular font-bold text-[#8A6A10]">{course.code}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-bold ${
                            course.platform === 'Google Meet' ? 'text-emerald-700' : 'text-sky-700'
                          }`}
                        >
                          {course.platform}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-600">{course.status}</span>
                        {course.isHidden && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-rose-600 font-semibold">
                              {lang === 'ar' ? 'مخفية' : 'Hidden'}
                            </span>
                          </>
                        )}
                      </div>
                      <h4 className="text-base font-bold text-[#071426]">
                        {pick(course.titleEn, course.titleAr)}
                      </h4>
                      <p className="text-xs text-slate-600">
                        {pick(course.instructorEn, course.instructorAr)} ·{' '}
                        <span className="font-mono-tabular">
                          {course.sessionDate} ({course.timeLabel})
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditCourse(course)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#071426] hover:bg-slate-50 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteCmsOnlineCourseApi(course.id, staffToken);
                            await onRefresh();
                            notify(lang === 'ar' ? 'تم أرشفة الدورة.' : 'Course archived.');
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Unable to archive course.');
                          }
                        }}
                        aria-label={lang === 'ar' ? 'حذف الدورة' : 'Delete course'}
                        className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-slate-500">
                        {lang === 'ar' ? 'رابط الغرفة المحمي:' : 'Protected Room Link:'}
                      </p>
                      <p className="font-mono-tabular text-[#071426] truncate">
                        {safeUrl || (lang === 'ar' ? 'غير مضاف بعد' : 'Not configured')}
                      </p>
                    </div>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#8A6A10] hover:underline shrink-0"
                      >
                        <span>{lang === 'ar' ? 'معاينة الرابط' : 'Open Link'}</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Registrants Registry Tab */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث باسم المشارك، الإيميل، الهاتف، أو الدورة...' : 'Search registrants...'}
                className="w-full ps-9 pe-3 py-2.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg">
                {(['All', 'Google Meet', 'Zoom'] as const).map((plat) => (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => setPlatformFilter(plat)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                      platformFilter === plat ? 'bg-[#071426] text-[#D4AF37]' : 'text-slate-600'
                    }`}
                  >
                    {plat}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void handleExportCsv()}
                disabled={exporting || registrations.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
              </button>
            </div>
          </div>

          {filteredRegistrations.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
              <Users className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#071426]">
                {lang === 'ar' ? 'لا يوجد مسجلون في الدورات الأونلاين بعد.' : 'No online course registrants found.'}
              </p>
            </div>
          ) : (
            filteredRegistrations.map((reg) => (
              <div key={reg.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-bold text-[#8A6A10]">{reg.registrationCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-bold ${reg.platform === 'Google Meet' ? 'text-emerald-700' : 'text-sky-700'}`}>
                        {reg.platform}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {reg.createdAt ? new Date(reg.createdAt).toLocaleString(lang === 'ar' ? 'ar-SD' : 'en-US') : ''}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-[#071426]">{reg.fullName}</h4>
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-[#071426]">{reg.email}</span>
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{reg.phone}</span>
                      {reg.city ? ` · ${reg.city}` : ''}
                      {reg.organization ? ` · ${reg.organization}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={reg.status}
                      onChange={async (e) => {
                        const nextStatus = e.target.value as OnlineCourseRegistration['status'];
                        try {
                          await updateCmsOnlineRegistrationApi(
                            reg.id,
                            nextStatus,
                            noteDrafts[reg.id] ?? reg.notes ?? '',
                            staffToken,
                          );
                          await onRefresh();
                          notify(lang === 'ar' ? 'تم تحديث حالة المسجّل.' : 'Status updated.');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to update status.');
                        }
                      }}
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-[#F8FAFC]"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Pending">Pending</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteCmsOnlineRegistrationApi(reg.id, staffToken);
                          await onRefresh();
                          notify(lang === 'ar' ? 'تم حذف التسجيل.' : 'Registration removed.');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to remove record.');
                        }
                      }}
                      aria-label={lang === 'ar' ? 'حذف التسجيل' : 'Delete registration'}
                      className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-xs text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg px-4 py-2.5">
                  <span className="font-bold text-[#071426]">
                    {lang === 'ar' ? 'الدورة: ' : 'Session: '}
                  </span>
                  <span>{reg.courseTitle}</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    value={noteDrafts[reg.id] ?? reg.notes ?? ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [reg.id]: e.target.value }))}
                    placeholder={lang === 'ar' ? 'ملاحظات المشرف أو تأكيد الحضور...' : 'Supervisor notes...'}
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await updateCmsOnlineRegistrationApi(
                          reg.id,
                          reg.status,
                          noteDrafts[reg.id] ?? reg.notes ?? '',
                          staffToken,
                        );
                        await onRefresh();
                        notify(lang === 'ar' ? 'تم حفظ الملاحظة.' : 'Note saved.');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to save note.');
                      }
                    }}
                    className="px-4 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] cursor-pointer shrink-0"
                  >
                    {lang === 'ar' ? 'حفظ' : 'Save'}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
