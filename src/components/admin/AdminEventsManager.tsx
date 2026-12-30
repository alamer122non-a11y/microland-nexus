import { useState } from 'react';
import { Download, Eye, EyeOff, Link2, Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  deleteCmsEventApi,
  resolveBearerHeader,
  saveCmsEventApi,
  updateCmsRegistrationStatusApi,
} from '../../services/cmsApiService';
import {
  buildRegistrationsCsv,
  canAccessTrack,
  canEditEventRecord,
  getRoleAllowedTracks,
  isSuperAdminRole,
} from '../../utils/nexusLogic';
import { AdminEventWizard } from './AdminEventWizard';
import { AdminEventConferenceLinks } from './AdminEventConferenceLinks';
import type { CorporateEvent, EventRegistration, EventStatus } from '../../types/nexus';

interface Props {
  events: CorporateEvent[];
  registrations: EventRegistration[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
  filterConferencesOnly?: boolean;
}

export function AdminEventsManager({
  events,
  registrations,
  onRefresh,
  notify,
  filterConferencesOnly = false,
}: Props) {
  const { lang, staffToken, activeActor } = useApp();
  const [wizardTarget, setWizardTarget] = useState<CorporateEvent | null | undefined>(undefined);
  const [linkManagerEvent, setLinkManagerEvent] = useState<CorporateEvent | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const scopedEvents = isSuperAdminRole(activeActor?.role)
    ? events
    : events.filter((e) => canAccessTrack(activeActor?.role, e.section || 'micro_land_conferences'));

  const allowedTracks = getRoleAllowedTracks(activeActor?.role);
  const scopedRegistrations = isSuperAdminRole(activeActor?.role)
    ? registrations
    : registrations.filter((r) => !r.section || allowedTracks.includes(r.section));

  const baseList = filterConferencesOnly
    ? scopedEvents.filter((e) => e.isConference || e.categorySlug === 'conferences' || e.eventType === 'Conference')
    : scopedEvents;

  const displayedEvents =
    statusFilter === 'All' ? baseList : baseList.filter((e) => e.status === statusFilter);

  const handleToggleVisibility = async (ev: CorporateEvent) => {
    try {
      await saveCmsEventApi(
        {
          ...ev,
          isHidden: !ev.isHidden,
        },
        staffToken,
      );
      await onRefresh();
      notify(ev.isHidden ? (lang === 'ar' ? 'تم إظهار الفعالية' : 'Event visible') : lang === 'ar' ? 'تم إخفاء الفعالية' : 'Event hidden');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update visibility');
    }
  };

  const handleQuickStatus = async (ev: CorporateEvent, nextStatus: EventStatus) => {
    try {
      await saveCmsEventApi({ ...ev, status: nextStatus }, staffToken);
      await onRefresh();
      notify(lang === 'ar' ? 'تم تحديث حالة الفعالية' : 'Event status updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update status');
    }
  };

  const handleDelete = async (ev: CorporateEvent) => {
    try {
      await deleteCmsEventApi(ev.id, staffToken);
      await onRefresh();
      notify(lang === 'ar' ? 'تم نقل الفعالية إلى الأرشيف المحذوف' : 'Event removed');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleExportCsv = async () => {
    try {
      let csvText = '';
      const headers = await resolveBearerHeader(staffToken);
      if (headers.Authorization) {
        const resp = await fetch('/api/export/registrations.csv', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: JSON.stringify({ registrations: scopedRegistrations }),
        });
        if (resp.ok) {
          csvText = await resp.text();
        }
      }
      if (!csvText) {
        csvText = buildRegistrationsCsv(scopedRegistrations);
      }
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'microland-registrations.csv';
      a.click();
      URL.revokeObjectURL(url);
      notify(lang === 'ar' ? 'تم تصدير قائمة المسجلين إلى CSV' : 'Exported registrations CSV');
    } catch {
      notify('Export failed');
    }
  };

  if (wizardTarget !== undefined) {
    return (
      <AdminEventWizard
        initialEvent={wizardTarget}
        notify={notify}
        onCancel={() => setWizardTarget(undefined)}
        onSaved={async () => {
          setWizardTarget(undefined);
          await onRefresh();
        }}
      />
    );
  }

  return (
    <>
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#071426]">
            {filterConferencesOnly
              ? lang === 'ar'
                ? 'إدارة المؤتمرات الرسمية وأرشيف مايكرولاند'
                : 'Conferences Archive Management'
              : lang === 'ar'
                ? 'إدارة الفعاليات والتسجيلات'
                : 'Events & Attendee Management'}
          </h2>
          <p className="text-xs text-slate-500">
            {lang === 'ar'
              ? `إجمالي السجلات المعروضة: ${displayedEvents.length}`
              : `Showing ${displayedEvents.length} records`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-white"
          >
            <option value="All">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
            {['Upcoming', 'Ongoing', 'Completed', 'Postponed', 'Cancelled', 'Draft'].map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setWizardTarget(null)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إضافة فعالية (6 خطوات)' : 'New Event (Wizard)'}</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F2F5F9] text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الفعالية' : 'Event'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التصنيف' : 'Category'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التاريخ' : 'Date'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-4 text-end">{lang === 'ar' ? 'الإجراءات' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedEvents.map((ev) => {
                const editable = canEditEventRecord(activeActor?.role, activeActor?.uid, ev);
                return (
                  <tr key={ev.id} className={ev.isHidden ? 'bg-slate-50 opacity-70' : ''}>
                    <td className="py-3 px-4 font-medium">
                      <p>{lang === 'ar' ? ev.titleAr : ev.titleEn}</p>
                      <p className="text-[11px] text-slate-400">
                        <span className="text-[#8A6A10] font-semibold">{ev.section || 'micro_land_conferences'}</span>
                        {' · '}
                        {ev.isConference ? 'Conference · ' : ''}
                        {ev.isHidden ? (lang === 'ar' ? 'مخفية' : 'Hidden') : lang === 'ar' ? 'ظاهرة' : 'Visible'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{ev.categorySlug || ev.eventType}</td>
                    <td className="py-3 px-4 text-xs font-mono-tabular">
                      {lang === 'ar' ? ev.displayDateAr || ev.eventDate : ev.displayDateEn || ev.eventDate}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <select
                        disabled={!editable}
                        value={ev.status}
                        onChange={(e) => void handleQuickStatus(ev, e.target.value as EventStatus)}
                        className="px-2 py-1 border border-slate-200 rounded bg-white text-xs font-semibold disabled:opacity-50"
                      >
                        {['Upcoming', 'Ongoing', 'Completed', 'Postponed', 'Cancelled', 'Draft'].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-end">
                      <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!editable}
                        onClick={() => void handleToggleVisibility(ev)}
                        title={ev.isHidden ? 'Show on site' : 'Hide from site'}
                        className="p-1.5 text-slate-600 hover:text-[#071426] disabled:opacity-30 cursor-pointer"
                      >
                        {ev.isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        disabled={!editable}
                        onClick={() => setLinkManagerEvent(ev)}
                        title={lang === 'ar' ? 'إدارة روابط المؤتمر (إنشاء / إلغاء / تنشيط)' : 'Manage conference links (create / revoke / activate)'}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#D4AF37]/60 text-[11px] font-semibold text-[#8A6A10] hover:bg-[#FFF9E8] disabled:opacity-30 cursor-pointer whitespace-nowrap"
                      >
                        <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{lang === 'ar' ? 'روابط المؤتمر' : 'Conference Links'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!editable}
                        onClick={() => setWizardTarget(ev)}
                        aria-label={`Edit ${ev.titleEn}`}
                        className="p-1.5 text-slate-600 hover:text-[#102C50] disabled:opacity-30 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={!editable}
                        onClick={() => void handleDelete(ev)}
                        aria-label={`Delete ${ev.titleEn}`}
                        className="p-1.5 text-rose-600 hover:text-rose-800 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attendee Registrations Table + CSV Export */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-base font-bold text-[#071426]">
            {lang === 'ar' ? 'قائمة المشاركين المسجلين' : 'Attendee Registrations'} ({scopedRegistrations.length})
          </h3>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={scopedRegistrations.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 text-xs font-semibold rounded-lg hover:bg-[#F2F5F9] disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{lang === 'ar' ? 'تصدير CSV' : 'Export CSV'}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F2F5F9] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3 text-start">Code</th>
                <th className="py-2.5 px-3 text-start">Attendee</th>
                <th className="py-2.5 px-3 text-start">Event</th>
                <th className="py-2.5 px-3 text-start">Organization</th>
                <th className="py-2.5 px-3 text-start">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedRegistrations.map((reg) => (
                <tr key={reg.id}>
                  <td className="py-2.5 px-3 font-mono-tabular font-semibold">{reg.registrationCode}</td>
                  <td className="py-2.5 px-3">
                    <p className="font-medium">{reg.fullName}</p>
                    <p className="text-slate-500">
                      {reg.email} · {reg.phone}
                    </p>
                  </td>
                  <td className="py-2.5 px-3">{reg.eventTitle}</td>
                  <td className="py-2.5 px-3">{reg.organization || '-'}</td>
                  <td className="py-2.5 px-3">
                    <select
                      value={reg.status}
                      onChange={async (e) => {
                        try {
                          await updateCmsRegistrationStatusApi(
                            reg.id,
                            e.target.value as EventRegistration['status'],
                            reg.notes || '',
                            staffToken,
                          );
                          await onRefresh();
                          notify(lang === 'ar' ? 'تم تحديث حالة التسجيل' : 'Registration updated');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to update registration');
                        }
                      }}
                      className="px-2 py-1 border border-slate-200 rounded bg-white"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Pending">Pending</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
              {scopedRegistrations.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    {lang === 'ar' ? 'لا توجد طلبات تسجيل مسجلة بعد.' : 'No attendee registrations yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
    {linkManagerEvent && (
      <AdminEventConferenceLinks
        event={linkManagerEvent}
        notify={notify}
        onClose={() => setLinkManagerEvent(null)}
      />
    )}
    </>
  );
}
