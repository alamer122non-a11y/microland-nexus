import { useMemo, useState } from 'react';
import { Download, Headphones, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  deleteCmsAudioRegistrationApi,
  resolveBearerHeader,
  updateCmsAudioRegistrationApi,
} from '../../services/cmsApiService';
import { buildAudioRegistrationsCsv } from '../../utils/nexusLogic';
import type { AudioCourseRegistration, AudioRegistrationStatus } from '../../types/nexus';

interface AdminAudioRegistrationsManagerProps {
  registrations: AudioCourseRegistration[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

export function AdminAudioRegistrationsManager({
  registrations,
  onRefresh,
  notify,
}: AdminAudioRegistrationsManagerProps) {
  const { lang, staffToken } = useApp();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | AudioRegistrationStatus>('All');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [exporting, setExporting] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registrations.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.registrationCode.toLowerCase().includes(q) ||
        r.courseInterest.toLowerCase().includes(q) ||
        (r.city || '').toLowerCase().includes(q) ||
        (r.organization || '').toLowerCase().includes(q)
      );
    });
  }, [registrations, query, statusFilter]);

  const counts = useMemo(
    () => ({
      total: registrations.length,
      active: registrations.filter((r) => r.status === 'Active').length,
      reviewed: registrations.filter((r) => r.status === 'Reviewed').length,
      archived: registrations.filter((r) => r.status === 'Archived').length,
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

  return (
    <div className="space-y-6">
      {/* Admin-Only Notice */}
      <div className="bg-[#071426] text-white rounded-xl border border-[#D4AF37]/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-[#D4AF37]">
              {lang === 'ar'
                ? 'نافذة المشرفين — سجل المسجلين في الدورات المسموعة'
                : 'Supervisor-Only Registry — Audio Courses Registrants'}
            </p>
            <p className="text-slate-300">
              {lang === 'ar'
                ? 'تظهر هنا بيانات جميع الزوار المسجلين بالبريد الإلكتروني والبيانات الشخصية للدخول إلى الدورات المسموعة (مرئية للمشرفين المصرح لهم فقط).'
                : 'Displays verified registrant records submitted to unlock the Audio Courses window. Protected strictly for authenticated staff.'}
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

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { labelAr: 'إجمالي المسجلين', labelEn: 'Total Registrants', value: counts.total },
          { labelAr: 'تسجيلات نشطة', labelEn: 'Active', value: counts.active },
          { labelAr: 'تمت المراجعة', labelEn: 'Reviewed', value: counts.reviewed },
          { labelAr: 'مؤرشف', labelEn: 'Archived', value: counts.archived },
        ].map((k) => (
          <div key={k.labelEn} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <p className="text-xs text-slate-500">{lang === 'ar' ? k.labelAr : k.labelEn}</p>
            <p className="text-2xl font-bold font-mono-tabular text-[#071426]">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Status Filter */}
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
          {(['All', 'Active', 'Reviewed', 'Archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === st ? 'bg-[#071426] text-[#D4AF37]' : 'text-slate-600 hover:text-[#071426]'
              }`}
            >
              {st}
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
          filtered.map((reg) => (
            <div key={reg.id} className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono-tabular font-bold text-[#8A6A10]">{reg.registrationCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {reg.createdAt ? new Date(reg.createdAt).toLocaleString(lang === 'ar' ? 'ar-SD' : 'en-US') : ''}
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
                  <select
                    value={reg.status}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as AudioRegistrationStatus;
                      try {
                        await updateCmsAudioRegistrationApi(
                          reg.id,
                          nextStatus,
                          noteDrafts[reg.id] ?? reg.notes ?? '',
                          staffToken,
                        );
                        await onRefresh();
                        notify(lang === 'ar' ? 'تم تحديث حالة المسجّل.' : 'Registrant status updated.');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to update status.');
                      }
                    }}
                    className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-[#F8FAFC]"
                  >
                    <option value="Active">Active</option>
                    <option value="Reviewed">Reviewed</option>
                    <option value="Archived">Archived</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteCmsAudioRegistrationApi(reg.id, staffToken);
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

              <div className="text-xs sm:text-sm text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg px-4 py-3">
                <span className="font-bold text-[#071426]">
                  {lang === 'ar' ? 'الدورة المطلوبة: ' : 'Selected Course: '}
                </span>
                <span>{reg.courseInterest}</span>
              </div>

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
          ))
        )}
      </div>
    </div>
  );
}
