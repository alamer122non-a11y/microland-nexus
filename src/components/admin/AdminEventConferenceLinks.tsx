import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  activateCmsEventConferenceLinkApi,
  createCmsEventConferenceLinkApi,
  deleteCmsEventConferenceLinkApi,
  fetchCmsEventConferenceLinksApi,
  revokeCmsEventConferenceLinkApi,
} from '../../services/cmsApiService';
import { generateConferenceRoomLink, sanitizeMeetingUrl } from '../../utils/nexusLogic';
import type { CorporateEvent, EventConferenceLink } from '../../types/nexus';

interface Props {
  event: CorporateEvent;
  onClose: () => void;
  notify: (msg: string) => void;
}

function isMissingRpcMessage(message: string): boolean {
  return /admin_(?:list|create|activate|revoke|delete)_event_conference_link|Could not find the function|schema cache|does not exist/i.test(
    message,
  );
}

export function AdminEventConferenceLinks({ event, onClose, notify }: Props) {
  const { lang, staffToken } = useApp();
  const [links, setLinks] = useState<EventConferenceLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manualUrl, setManualUrl] = useState('');
  const [manualLabel, setManualLabel] = useState('');
  const [activateOnAdd, setActivateOnAdd] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [migrationMissing, setMigrationMissing] = useState(false);

  const describeError = (err: unknown, fallback: string): string => {
    const message = err instanceof Error ? err.message : fallback;
    if (isMissingRpcMessage(message)) {
      setMigrationMissing(true);
      return lang === 'ar'
        ? 'ميزة روابط المؤتمر تحتاج تطبيق الملف supabase/fixes/20261230_event_conference_links.sql في Supabase SQL Editor أولاً.'
        : 'The conference links feature requires applying supabase/fixes/20261230_event_conference_links.sql in Supabase SQL Editor first.';
    }
    return message;
  };

  const loadLinks = async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchCmsEventConferenceLinksApi(event.id, staffToken);
      setLinks(rows);
      setMigrationMissing(false);
    } catch (err) {
      setError(describeError(err, lang === 'ar' ? 'تعذر تحميل روابط المؤتمر.' : 'Unable to load conference links.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLinks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  const activeLink = links.find((l) => l.isActive) || null;

  const runAction = async (
    key: string,
    action: () => Promise<void>,
    successMessage: string,
  ) => {
    setBusyKey(key);
    setError(null);
    try {
      await action();
      await loadLinks();
      notify(successMessage);
    } catch (err) {
      const message = describeError(
        err,
        lang === 'ar' ? 'تعذر تنفيذ العملية على رابط المؤتمر.' : 'Unable to update the conference link.',
      );
      setError(message);
      notify(message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleGenerateLink = async () => {
    await runAction(
      'generate',
      async () => {
        const url = generateConferenceRoomLink(event.slug);
        await createCmsEventConferenceLinkApi(
          {
            eventId: event.id,
            url,
            label: lang === 'ar' ? 'قاعة المؤتمر' : 'Conference Room',
            activate: true,
          },
          staffToken,
        );
      },
      lang === 'ar'
        ? 'تم إنشاء رابط مؤتمر جديد وتنشيطه. تم إلغاء الرابط السابق تلقائياً.'
        : 'A new conference link was generated and activated. The previous link was revoked automatically.',
    );
  };

  const handleAddManualLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeMeetingUrl(manualUrl);
    if (!safeUrl) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال رابط https صالح (مثل Google Meet أو Zoom أو Jitsi).'
          : 'Please enter a valid https link (for example Google Meet, Zoom, or Jitsi).',
      );
      return;
    }
    await runAction(
      'add-manual',
      async () => {
        await createCmsEventConferenceLinkApi(
          {
            eventId: event.id,
            url: safeUrl,
            label: manualLabel.trim(),
            activate: activateOnAdd,
          },
          staffToken,
        );
      },
      lang === 'ar' ? 'تمت إضافة رابط المؤتمر.' : 'Conference link added.',
    );
    setManualUrl('');
    setManualLabel('');
  };

  const handleActivateLink = async (link: EventConferenceLink) => {
    if (
      activeLink &&
      activeLink.id !== link.id &&
      typeof window !== 'undefined' &&
      !window.confirm(
        lang === 'ar'
          ? 'سيتم إلغاء الرابط النشط حالياً وتنشيط هذا الرابط بدلاً منه. هل أنت متأكد؟'
          : 'The currently active link will be revoked and replaced by this link. Continue?',
      )
    ) {
      return;
    }
    await runAction(
      `activate-${link.id}`,
      async () => {
        await activateCmsEventConferenceLinkApi(link.id, staffToken);
      },
      lang === 'ar' ? 'تم تنشيط رابط المؤتمر.' : 'Conference link activated.',
    );
  };

  const handleRevokeLink = async (link: EventConferenceLink) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        lang === 'ar'
          ? 'سيتم إلغاء رابط المؤتمر النشط ولن يظهر للمسجلين حتى يتم تنشيط رابط آخر. هل أنت متأكد؟'
          : 'The active conference link will be revoked and hidden from registrants until another link is activated. Continue?',
      )
    ) {
      return;
    }
    await runAction(
      `revoke-${link.id}`,
      async () => {
        await revokeCmsEventConferenceLinkApi(link.id, staffToken);
      },
      lang === 'ar' ? 'تم إلغاء رابط المؤتمر.' : 'Conference link revoked.',
    );
  };

  const handleDeleteLink = async (link: EventConferenceLink) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        lang === 'ar'
          ? 'سيتم حذف هذا الرابط نهائياً من السجل. هل أنت متأكد؟'
          : 'This link will be permanently deleted from the history. Continue?',
      )
    ) {
      return;
    }
    await runAction(
      `delete-${link.id}`,
      async () => {
        await deleteCmsEventConferenceLinkApi(link.id, staffToken);
      },
      lang === 'ar' ? 'تم حذف الرابط.' : 'Conference link deleted.',
    );
  };

  const handleCopy = async (link: EventConferenceLink) => {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopiedId(link.id);
      setTimeout(() => setCopiedId((prev) => (prev === link.id ? null : prev)), 2000);
    } catch {
      setError(lang === 'ar' ? 'تعذر نسخ الرابط.' : 'Unable to copy the link.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#071426]/70 backdrop-blur-sm overflow-y-auto p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'إدارة روابط المؤتمر' : 'Manage Conference Links'}
    >
      <div className="max-w-3xl mx-auto my-4 sm:my-10 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-slate-200 bg-[#F2F5F9]">
          <div className="space-y-1 min-w-0">
            <h3 className="text-lg font-bold text-[#071426] flex items-center gap-2">
              <Link2 className="w-5 h-5 text-[#8A6A10]" aria-hidden="true" />
              <span>{lang === 'ar' ? 'روابط المؤتمر / البث المباشر' : 'Conference / Livestream Links'}</span>
            </h3>
            <p className="text-xs text-slate-600 truncate">{lang === 'ar' ? event.titleAr : event.titleEn}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="p-2 rounded-lg text-slate-500 hover:bg-white hover:text-[#071426] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          <div className="rounded-xl border border-[#D4AF37]/40 bg-[#FFF9E8] p-4 text-xs text-[#5C4709] leading-relaxed">
            {lang === 'ar'
              ? 'الرابط النشط فقط يظهر للشخص فور إكمال تسجيله في المؤتمر. عند إلغاء الرابط يتوقف ظهوره فوراً، وعند تنشيط رابط آخر يتم إلغاء السابق واستبداله تلقائياً.'
              : 'Only the active link is shown to attendees immediately after they complete registration. Revoking hides it immediately; activating another link replaces the previous one automatically.'}
          </div>

          {migrationMissing && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'ar'
                  ? 'قاعدة البيانات لم تستلم ملف الترحيل بعد. افتح Supabase SQL Editor والصق محتوى الملف supabase/fixes/20261230_event_conference_links.sql ثم أعد المحاولة.'
                  : 'The database migration has not been applied yet. Open Supabase SQL Editor, run supabase/fixes/20261230_event_conference_links.sql, then try again.'}
              </span>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
              <span className="break-words">{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#071426]">
                  {lang === 'ar' ? 'إنشاء رابط مؤتمر سريع' : 'Quick Create Conference Link'}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {lang === 'ar'
                    ? 'ينشئ رابط قاعة Jitsi Meet عشوائياً وجاهزاً للاستخدام فوراً، وينشطه ويُلغي الرابط النشط السابق.'
                    : 'Generates a ready-to-use random Jitsi Meet room link, activates it, and revokes the previous active link.'}
                </p>
              </div>
              <button
                type="button"
                disabled={busyKey !== null || loading}
                onClick={() => void handleGenerateLink()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] transition-colors disabled:opacity-50 cursor-pointer shrink-0"
              >
                {busyKey === 'generate' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Wand2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{lang === 'ar' ? 'إنشاء رابط جديد' : 'Create New Link'}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => void handleAddManualLink(e)}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <p className="text-sm font-bold text-[#071426]">
                {lang === 'ar' ? 'إضافة رابط جاهز (Google Meet / Zoom / غيرها)' : 'Add Existing Link (Google Meet / Zoom / Other)'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={manualLabel}
                  onChange={(e) => setManualLabel(e.target.value)}
                  maxLength={160}
                  placeholder={lang === 'ar' ? 'اسم الرابط (اختياري)' : 'Link label (optional)'}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs"
                />
                <input
                  dir="ltr"
                  value={manualUrl}
                  onChange={(e) => setManualUrl(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono-tabular"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activateOnAdd}
                    onChange={(e) => setActivateOnAdd(e.target.checked)}
                  />
                  <span>{lang === 'ar' ? 'تنشيط الرابط فور إضافته' : 'Activate immediately'}</span>
                </label>
                <button
                  type="submit"
                  disabled={busyKey !== null || loading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#102C50] text-[#102C50] text-xs font-bold hover:bg-[#F2F5F9] disabled:opacity-50 cursor-pointer"
                >
                  {busyKey === 'add-manual' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{lang === 'ar' ? 'إضافة الرابط' : 'Add Link'}</span>
                </button>
              </div>
            </form>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h4 className="text-sm font-bold text-[#071426]">
                  {lang === 'ar' ? 'روابط المؤتمر المسجلة' : 'Saved Conference Links'}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {activeLink
                    ? lang === 'ar'
                      ? 'يوجد رابط نشط حالياً ويظهر للمسجلين.'
                      : 'An active link is currently shown to registrants.'
                    : lang === 'ar'
                      ? 'لا يوجد رابط نشط حالياً.'
                      : 'No active link right now.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadLinks()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>

            {loading && links.length === 0 ? (
              <div className="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#102C50]" aria-hidden="true" />
                <span>{lang === 'ar' ? 'جارٍ تحميل روابط المؤتمر...' : 'Loading conference links...'}</span>
              </div>
            ) : links.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] p-6 text-center text-xs text-slate-500">
                {lang === 'ar'
                  ? 'لا توجد روابط مؤتمر محفوظة لهذا المؤتمر بعد.'
                  : 'No conference links have been saved for this event yet.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {links.map((link) => {
                  const hasBeenRevoked = Boolean(link.revokedAt) && !link.isActive;
                  const dateValue = link.updatedAt || link.createdAt;
                  const parsedDate = dateValue ? new Date(String(dateValue)) : null;
                  const dateLabel =
                    parsedDate && !Number.isNaN(parsedDate.getTime())
                      ? parsedDate.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')
                      : '';
                  const isBusy =
                    busyKey === `activate-${link.id}` ||
                    busyKey === `revoke-${link.id}` ||
                    busyKey === `delete-${link.id}`;
                  return (
                    <div
                      key={link.id}
                      className={`rounded-xl border p-4 space-y-3 ${
                        link.isActive
                          ? 'border-emerald-300 bg-emerald-50/60'
                          : hasBeenRevoked
                            ? 'border-rose-200 bg-rose-50/40'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                link.isActive
                                  ? 'bg-emerald-600 text-white'
                                  : hasBeenRevoked
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {link.isActive
                                ? lang === 'ar'
                                  ? 'نشط'
                                  : 'Active'
                                : hasBeenRevoked
                                  ? lang === 'ar'
                                    ? 'ملغى'
                                    : 'Revoked'
                                  : lang === 'ar'
                                    ? 'غير نشط'
                                    : 'Inactive'}
                            </span>
                            {link.label && (
                              <span className="text-xs font-bold text-[#071426]">{link.label}</span>
                            )}
                            {dateLabel && (
                              <span className="text-[10px] text-slate-500 font-mono-tabular">{dateLabel}</span>
                            )}
                          </div>
                          <p
                            dir="ltr"
                            className="text-xs font-mono-tabular text-[#071426] break-all select-all"
                          >
                            {link.url}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleCopy(link)}
                            title={lang === 'ar' ? 'نسخ الرابط' : 'Copy link'}
                            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#071426] cursor-pointer"
                          >
                            {copiedId === link.id ? (
                              <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                            ) : (
                              <Copy className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                          <a
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={lang === 'ar' ? 'فتح الرابط' : 'Open link'}
                            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#071426]"
                          >
                            <ExternalLink className="w-4 h-4" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            disabled={isBusy || busyKey !== null}
                            onClick={() =>
                              void (link.isActive ? handleRevokeLink(link) : handleActivateLink(link))
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer ${
                              link.isActive
                                ? 'bg-rose-600 text-white hover:bg-rose-700'
                                : 'bg-[#071426] text-white hover:bg-[#102C50]'
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : link.isActive ? (
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Power className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {link.isActive
                                ? lang === 'ar'
                                  ? 'إلغاء الرابط'
                                  : 'Revoke Link'
                                : lang === 'ar'
                                  ? 'تنشيط'
                                  : 'Activate'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || busyKey !== null}
                            onClick={() => void handleDeleteLink(link)}
                            title={lang === 'ar' ? 'حذف الرابط نهائياً' : 'Delete link permanently'}
                            aria-label={lang === 'ar' ? 'حذف الرابط نهائياً' : 'Delete link permanently'}
                            className="p-2 rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
