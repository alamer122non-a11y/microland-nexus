import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Headphones,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  deleteCmsAudioRegistrationApi,
  resolveBearerHeader,
  reviewCmsAudioRegistrationApi,
  updateCmsAudioRegistrationApi,
} from '../../services/cmsApiService';
import { buildAudioRegistrationsCsv } from '../../utils/nexusLogic';
import type {
  AudioApprovalStatus,
  AudioCourseRegistration,
  AudioRegistrantReviewAction,
} from '../../types/nexus';

interface AdminAudioRegistrationsManagerProps {
  registrations: AudioCourseRegistration[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

interface IssuedCredential {
  registrationId: string;
  fullName: string;
  registrationCode: string;
  password: string;
  kind: 'approve' | 'reset_password';
}

const APPROVAL_BADGE: Record<AudioApprovalStatus, { ar: string; en: string; className: string }> = {
  Pending: {
    ar: 'بانتظار الموافقة',
    en: 'Pending Approval',
    className: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  Approved: {
    ar: 'تمت الموافقة',
    en: 'Approved',
    className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  Rejected: {
    ar: 'مرفوض',
    en: 'Rejected',
    className: 'bg-rose-100 text-rose-800 border-rose-200',
  },
};

export function AdminAudioRegistrationsManager({
  registrations,
  onRefresh,
  notify,
}: AdminAudioRegistrationsManagerProps) {
  const { lang, staffToken, audioCourses } = useApp();
  const [query, setQuery] = useState('');
  const [approvalFilter, setApprovalFilter] = useState<'All' | AudioApprovalStatus>('All');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [courseDrafts, setCourseDrafts] = useState<Record<string, string>>({});
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedCredential | null>(null);
  const [exporting, setExporting] = useState(false);

  const courseTitle = (courseId: string, fallback: string) => {
    const found = audioCourses.find((c) => c.id === courseId);
    if (found) {
      return lang === 'ar' ? found.titleAr || found.titleEn : found.titleEn || found.titleAr;
    }
    return fallback || courseId;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registrations.filter((r) => {
      if (approvalFilter !== 'All' && r.approvalStatus !== approvalFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.registrationCode.toLowerCase().includes(q) ||
        r.courseInterest.toLowerCase().includes(q) ||
        (r.courseId || '').toLowerCase().includes(q) ||
        (r.city || '').toLowerCase().includes(q) ||
        (r.organization || '').toLowerCase().includes(q)
      );
    });
  }, [registrations, query, approvalFilter]);

  const counts = useMemo(
    () => ({
      total: registrations.length,
      pending: registrations.filter((r) => r.approvalStatus === 'Pending').length,
      approved: registrations.filter((r) => r.approvalStatus === 'Approved').length,
      rejected: registrations.filter((r) => r.approvalStatus === 'Rejected').length,
    }),
    [registrations],
  );

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      let blob: Blob;
      if (isSupabaseConfigured) {
        const csvText = buildAudioRegistrationsCsv(filtered);
        blob = new Blob([`\uFEFF${csvText}`], { type: 'text/csv;charset=utf-8;' });
      } else {
        const headers = await resolveBearerHeader(staffToken);
        const res = await fetch('/api/export/audio-registrations.csv', {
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
      a.download = 'microland-audio-registrants.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(lang === 'ar' ? 'تم تصدير سجل المسجلين بنجاح.' : 'Audio registrants CSV exported.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  const handleReview = async (reg: AudioCourseRegistration, action: AudioRegistrantReviewAction) => {
    setBusyId(reg.id);
    try {
      const customPassword = (passwordDrafts[reg.id] || '').trim();
      if ((action === 'approve' || action === 'reset_password') && customPassword && customPassword.length < 6) {
        notify(
          lang === 'ar'
            ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل، أو اتركها فارغة للتوليد التلقائي.'
            : 'Password must be at least 6 characters, or leave it blank to auto-generate.',
        );
        return;
      }
      const selectedCourseId = courseDrafts[reg.id] || reg.courseId || audioCourses[0]?.id || '';
      if (action === 'approve' && !selectedCourseId) {
        notify(lang === 'ar' ? 'يرجى اختيار الدورة قبل الاعتماد.' : 'Please select a course before approving.');
        return;
      }
      const result = await reviewCmsAudioRegistrationApi(
        reg.id,
        action,
        {
          password: customPassword || undefined,
          courseId: action === 'approve' ? selectedCourseId : undefined,
          notes: noteDrafts[reg.id] ?? reg.notes ?? '',
        },
        staffToken,
      );
      if (result.password) {
        setIssued({
          registrationId: reg.id,
          fullName: result.registration.fullName || reg.fullName,
          registrationCode: result.registration.registrationCode || reg.registrationCode,
          password: result.password,
          kind: action === 'approve' ? 'approve' : 'reset_password',
        });
      }
      if (action === 'reject' && issued?.registrationId === reg.id) {
        setIssued(null);
      }
      setPasswordDrafts((prev) => {
        const next = { ...prev };
        delete next[reg.id];
        return next;
      });
      await onRefresh();
      if (action === 'approve') {
        notify(lang === 'ar' ? 'تمت الموافقة على المسجّل وإصدار كلمة المرور.' : 'Registrant approved and password issued.');
      } else if (action === 'reject') {
        notify(lang === 'ar' ? 'تم رفض طلب التسجيل وإلغاء وصول المسجّل.' : 'Registration rejected and registrant access revoked.');
      } else {
        notify(lang === 'ar' ? 'تم إعادة تعيين كلمة المرور.' : 'Password reset successfully.');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to review registration.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyPassword = async () => {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.password);
      notify(lang === 'ar' ? 'تم نسخ كلمة المرور.' : 'Password copied.');
    } catch {
      notify(lang === 'ar' ? 'تعذر النسخ تلقائياً. انسخ كلمة المرور يدوياً.' : 'Unable to copy automatically. Copy the password manually.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Admin-Only Notice */}
      <div className="bg-[#071426] text-white rounded-xl border border-[#D4AF37]/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-[#D4AF37]">
              {lang === 'ar'
                ? 'نافذة المشرفين — الموافقة على تسجيلات الدورات المسموعة'
                : 'Supervisor-Only Registry — Audio Course Registration Approvals'}
            </p>
            <p className="text-slate-300">
              {lang === 'ar'
                ? 'يعتمد المشرف طلب التسجيل ويُسند الدورة ويصدر كلمة مرور للمسجّل. لا يظهر للمسجّل إلا الدورة التي تمت الموافقة عليها فقط. تُعرض كلمة المرور مرة واحدة بعد الاعتماد أو إعادة التعيين.'
                : 'Supervisors approve requests, assign the course, and issue a registrant password. Registrants only see their approved course. The password is shown once after approval or reset.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleExportCsv()}
          disabled={exporting || registrations.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
        </button>
      </div>

      {/* Issued Password Banner (shown once) */}
      {issued && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <KeyRound className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs space-y-1">
                <p className="font-bold text-emerald-900">
                  {issued.kind === 'approve'
                    ? lang === 'ar'
                      ? 'تمت الموافقة وإصدار كلمة المرور — سلّمها للمسجّل الآن'
                      : 'Approved and password issued — give it to the registrant now'
                    : lang === 'ar'
                      ? 'تم إعادة تعيين كلمة المرور — سلّمها للمسجّل الآن'
                      : 'Password reset — give it to the registrant now'}
                </p>
                <p className="text-emerald-800">
                  {issued.fullName}
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span className="font-mono-tabular font-bold">{issued.registrationCode}</span>
                </p>
                <p className="text-emerald-700">
                  {lang === 'ar'
                    ? 'لن تظهر كلمة المرور مرة أخرى. انسخها وأرسلها للمسجّل عبر قناة موثوقة.'
                    : 'This password will not be shown again. Copy it and send it to the registrant through a trusted channel.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIssued(null)}
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <code
              dir="ltr"
              className="px-4 py-2 rounded-lg bg-white border border-emerald-300 font-mono-tabular text-base font-bold text-[#071426] select-all"
            >
              {issued.password}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyPassword()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 cursor-pointer"
            >
              <Copy className="w-4 h-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'نسخ كلمة المرور' : 'Copy Password'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { labelAr: 'إجمالي المسجلين', labelEn: 'Total Registrants', value: counts.total },
          { labelAr: 'بانتظار الموافقة', labelEn: 'Pending Approval', value: counts.pending },
          { labelAr: 'تمت الموافقة', labelEn: 'Approved', value: counts.approved },
          { labelAr: 'مرفوض', labelEn: 'Rejected', value: counts.rejected },
        ].map((k) => (
          <div key={k.labelEn} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <p className="text-xs text-slate-500">{lang === 'ar' ? k.labelAr : k.labelEn}</p>
            <p className="text-2xl font-bold font-mono-tabular text-[#071426]">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Approval Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'ابحث بالاسم، الإيميل، الهاتف، الدورة أو الرمز...'
                : 'Search by name, email, phone, code, or course...'
            }
            className="w-full ps-9 pe-3 py-2.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:border-[#D4AF37]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg w-fit">
          {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setApprovalFilter(st)}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                approvalFilter === st ? 'bg-[#071426] text-[#D4AF37]' : 'text-slate-600 hover:text-[#071426]'
              }`}
            >
              {lang === 'ar'
                ? st === 'All'
                  ? 'الكل'
                  : APPROVAL_BADGE[st].ar
                : st}
            </button>
          ))}
        </div>
      </div>

      {/* Registrants List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <Headphones className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#071426]">
              {lang === 'ar' ? 'لا توجد تسجيلات مطابقة للعرض حالياً.' : 'No matching audio course registrations found.'}
            </p>
          </div>
        ) : (
          filtered.map((reg) => {
            const badge = APPROVAL_BADGE[reg.approvalStatus] || APPROVAL_BADGE.Pending;
            const isBusy = busyId === reg.id;
            const selectedCourseId = courseDrafts[reg.id] ?? reg.courseId ?? audioCourses[0]?.id ?? '';
            return (
              <div key={reg.id} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-bold text-[#8A6A10]">{reg.registrationCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {reg.createdAt ? new Date(reg.createdAt).toLocaleString(lang === 'ar' ? 'ar-SD' : 'en-US') : ''}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                      >
                        {lang === 'ar' ? badge.ar : badge.en}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#071426]">{reg.fullName}</h3>
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-[#071426]">{reg.email}</span>
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{reg.phone}</span>
                      {reg.city ? ` · ${reg.city}` : ''}
                      {reg.organization ? ` · ${reg.organization}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteCmsAudioRegistrationApi(reg.id, staffToken);
                          if (issued?.registrationId === reg.id) setIssued(null);
                          await onRefresh();
                          notify(lang === 'ar' ? 'تم حذف سجل المسجّل.' : 'Registrant record removed.');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to remove record.');
                        }
                      }}
                      aria-label={lang === 'ar' ? 'حذف السجل' : 'Remove registrant'}
                      className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                  <div className="text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg px-4 py-3">
                    <p className="text-[11px] font-bold text-slate-500 mb-0.5">
                      {lang === 'ar' ? 'الدورة المسجلة:' : 'Registered Course:'}
                    </p>
                    <p className="font-semibold text-[#071426]">{reg.courseInterest}</p>
                  </div>
                  <div className="text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg px-4 py-3">
                    <p className="text-[11px] font-bold text-slate-500 mb-0.5">
                      {lang === 'ar' ? 'حالة كلمة المرور:' : 'Password Status:'}
                    </p>
                    <p className="font-semibold text-[#071426]">
                      {reg.hasPassword
                        ? lang === 'ar'
                          ? 'تم إصدار كلمة مرور'
                          : 'Password issued'
                        : lang === 'ar'
                          ? 'لم تُصدر كلمة مرور بعد'
                          : 'No password issued yet'}
                      {reg.approvedBy ? (
                        <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                          {lang === 'ar' ? 'بواسطة: ' : 'By: '}
                          {reg.approvedBy}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>

                {reg.approvalStatus !== 'Approved' ? (
                  <div className="space-y-3 rounded-xl border border-slate-200 p-4 bg-white">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-[#071426] mb-1">
                          {lang === 'ar' ? 'إسناد الدورة *' : 'Assign Course *'}
                        </label>
                        <select
                          value={selectedCourseId}
                          onChange={(e) =>
                            setCourseDrafts((prev) => ({ ...prev, [reg.id]: e.target.value }))
                          }
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-[#F8FAFC]"
                        >
                          {audioCourses.length === 0 && (
                            <option value={selectedCourseId}>{reg.courseInterest || '-'}</option>
                          )}
                          {audioCourses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {lang === 'ar' ? c.titleAr || c.titleEn : c.titleEn || c.titleAr}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-[#071426] mb-1">
                          {lang === 'ar' ? 'كلمة المرور (اختياري)' : 'Password (optional)'}
                        </label>
                        <input
                          type="text"
                          value={passwordDrafts[reg.id] || ''}
                          onChange={(e) =>
                            setPasswordDrafts((prev) => ({ ...prev, [reg.id]: e.target.value }))
                          }
                          placeholder={
                            lang === 'ar'
                              ? 'اتركها فارغة للتوليد التلقائي'
                              : 'Leave blank to auto-generate'
                          }
                          className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                          dir="ltr"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleReview(reg, 'approve')}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {isBusy
                            ? lang === 'ar'
                              ? 'جارٍ الاعتماد...'
                              : 'Approving...'
                            : lang === 'ar'
                              ? 'اعتماد وإصدار كلمة المرور'
                              : 'Approve & Issue Password'}
                        </span>
                      </button>
                      {reg.approvalStatus === 'Pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(reg, 'reject')}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'رفض الطلب' : 'Reject Request'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                    <p className="text-xs text-slate-600">
                      <span className="font-bold text-[#071426]">
                        {lang === 'ar' ? 'الدورة المعتمدة: ' : 'Approved Course: '}
                      </span>
                      <span>{courseTitle(reg.courseId, reg.courseInterest)}</span>
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="text"
                        value={passwordDrafts[reg.id] || ''}
                        onChange={(e) =>
                          setPasswordDrafts((prev) => ({ ...prev, [reg.id]: e.target.value }))
                        }
                        placeholder={
                          lang === 'ar'
                            ? 'كلمة مرور جديدة (اتركها فارغة للتوليد التلقائي)'
                            : 'New password (leave blank to auto-generate)'
                        }
                        className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                        dir="ltr"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(reg, 'reset_password')}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'إعادة تعيين كلمة المرور' : 'Reset Password'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleReview(reg, 'reject')}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'إلغاء الاعتماد' : 'Revoke Approval'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    value={noteDrafts[reg.id] ?? reg.notes ?? ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [reg.id]: e.target.value }))}
                    placeholder={lang === 'ar' ? 'ملاحظات المشرف أو متابعة المتدرب...' : 'Supervisor notes...'}
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await updateCmsAudioRegistrationApi(
                          reg.id,
                          reg.status,
                          noteDrafts[reg.id] ?? reg.notes ?? '',
                          staffToken,
                        );
                        await onRefresh();
                        notify(lang === 'ar' ? 'تم حفظ الملاحظة.' : 'Supervisor note saved.');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to save note.');
                      }
                    }}
                    className="px-4 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] cursor-pointer shrink-0"
                  >
                    {lang === 'ar' ? 'حفظ الملاحظة' : 'Save Note'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
