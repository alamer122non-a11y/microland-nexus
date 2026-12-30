import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Lock,
  MapPin,
  Newspaper,
  Share2,
  Users,
  Video,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { fetchEventConferenceAccessApi, submitPublicRegistrationApi } from '../services/cmsApiService';
import {
  buildSocialShareUrls,
  registrationFormSchema,
  resolveEventConferenceLink,
  sanitizeExternalUrl,
  sanitizeMeetingUrl,
  stripConferenceLinks,
  translateEventStatus,
  translateEventType,
} from '../utils/nexusLogic';
import { SafeImage } from '../components/SafeImage';

function conferenceAccessStorageKey(eventId: string): string {
  return `microland_event_registration_${eventId}`;
}

export function EventDetailPage({ slug, navigate }: { slug: string; navigate: (to: string) => void }) {
  const { lang, pick, events, refreshPortalData } = useApp();
  const event = events.find((e) => e.slug === slug);
  const eventId = event?.id || '';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [conferenceUrl, setConferenceUrl] = useState('');
  const [conferenceLabel, setConferenceLabel] = useState('');
  const [conferenceManaged, setConferenceManaged] = useState(false);
  const [conferenceLinkCopied, setConferenceLinkCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!eventId) return;
    let savedCode = '';
    try {
      savedCode = localStorage.getItem(conferenceAccessStorageKey(eventId)) || '';
    } catch {
      savedCode = '';
    }
    if (!savedCode) return;
    void fetchEventConferenceAccessApi(eventId, savedCode)
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.registrationCode) {
          setConfirmedCode(res.registrationCode);
          setConferenceManaged(Boolean(res.conferenceLinkManaged));
          setConferenceUrl(sanitizeExternalUrl(res.conferenceUrl || ''));
          setConferenceLabel(res.conferenceLabel || '');
        } else {
          try {
            localStorage.removeItem(conferenceAccessStorageKey(eventId));
          } catch {
            // ignore storage cleanup failures
          }
        }
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  if (!event) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#071426]">
          {lang === 'ar' ? 'الفعالية غير موجودة' : 'Event Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/events')}
          className="px-5 py-2.5 bg-[#071426] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          {lang === 'ar' ? 'العودة للفعاليات' : 'Back to Events'}
        </button>
      </div>
    );
  }

  const canRegister = event.status === 'Upcoming' || event.status === 'Ongoing';
  const safeMapUrl = sanitizeExternalUrl(event.mapUrl);
  const safeVideoUrl = sanitizeExternalUrl(event.videoUrl);
  const fallbackConferenceUrl = sanitizeMeetingUrl(resolveEventConferenceLink(event));
  const displayDescription = stripConferenceLinks(pick(event.descriptionEn, event.descriptionAr));
  const activeConferenceUrl = sanitizeMeetingUrl(conferenceUrl);
  const finalConferenceUrl = conferenceManaged
    ? activeConferenceUrl
    : activeConferenceUrl || fallbackConferenceUrl;
  const showNoActiveManagedLink = conferenceManaged && !activeConferenceUrl;
  const showConferenceGateHint =
    canRegister &&
    Boolean(
      fallbackConferenceUrl ||
        event.livestreamUrl ||
        event.isConference ||
        event.eventType === 'Conference',
    );
  const currentUrl = typeof window !== 'undefined' ? window.location.href : `https://microland-nexus.org/events/${event.slug}`;
  const shareLinks = buildSocialShareUrls(currentUrl, pick(event.titleEn, event.titleAr));

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleCopyConferenceLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setConferenceLinkCopied(true);
      setTimeout(() => setConferenceLinkCopied(false), 2500);
    } catch {
      setConferenceLinkCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsed = registrationFormSchema.safeParse({
      eventId: event.id,
      eventTitle: pick(event.titleEn, event.titleAr),
      section: event.section || 'micro_land_conferences',
      fullName,
      email,
      phone,
      organization,
      notes,
    });
    if (!parsed.success) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى التحقق من صحة الاسم والبريد الإلكتروني ورقم الهاتف.'
          : 'Please enter a valid name, email address, and phone number.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = await submitPublicRegistrationApi({
        eventId: event.id,
        eventTitle: parsed.data.eventTitle,
        section: event.section || 'micro_land_conferences',
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        organization: parsed.data.organization,
        notes: parsed.data.notes,
      });
      setConfirmedCode(saved.registrationCode);
      setConferenceManaged(Boolean(saved.conferenceLinkManaged));
      setConferenceUrl(sanitizeExternalUrl(saved.conferenceUrl || ''));
      setConferenceLabel(saved.conferenceLabel || '');
      setConferenceLinkCopied(false);
      try {
        localStorage.setItem(conferenceAccessStorageKey(event.id), saved.registrationCode);
      } catch {
        // ignore storage failures (private browsing)
      }
      setFullName('');
      setEmail('');
      setPhone('');
      setOrganization('');
      setNotes('');
      await refreshPortalData().catch(() => null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر إتمام التسجيل عبر الخادم حالياً.'
            : 'Unable to complete registration right now.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white text-[#071426] py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/events')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C50] hover:text-[#8A6A10] cursor-pointer"
          >
            <ArrowLeft className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
            <span>{lang === 'ar' ? 'العودة إلى الفعاليات والمؤتمرات' : 'Back to Events'}</span>
          </button>

          {/* Share Bar: WhatsApp, Facebook, Copy Link */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              {lang === 'ar' ? 'مشاركة:' : 'Share:'}
            </span>
            <a
              href={shareLinks.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-[#F2F5F9]"
            >
              WhatsApp
            </a>
            <a
              href={shareLinks.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-[#F2F5F9]"
            >
              Facebook
            </a>
            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-[#F2F5F9] cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : lang === 'ar' ? 'نسخ الرابط' : 'Copy Link'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Event Dossier */}
          <div className="lg:col-span-7 space-y-8">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{translateEventType(event.eventType, lang)}</span>
                <span aria-hidden="true">·</span>
                <span>{translateEventStatus(event.status, lang)}</span>
                <span aria-hidden="true">·</span>
                <span>{pick(event.organizerEn, event.organizerAr)}</span>
              </div>
              <h1 className="text-3xl font-bold leading-tight">{pick(event.titleEn, event.titleAr)}</h1>
              <div className="flex flex-wrap gap-5 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <Calendar className="w-4 h-4 text-[#102C50]" aria-hidden="true" />
                  {pick(event.displayDateEn, event.displayDateAr) || event.eventDate}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <Clock className="w-4 h-4 text-[#102C50]" aria-hidden="true" />
                  {event.startTime} - {event.endTime}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#102C50]" aria-hidden="true" />
                  {pick(event.locationEn, event.locationAr)}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <Users className="w-4 h-4 text-[#102C50]" aria-hidden="true" />
                  {event.capacity} {lang === 'ar' ? 'مقعد' : 'seats'}
                </span>
              </div>
            </div>

            <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <SafeImage src={event.coverImage} alt={pick(event.titleEn, event.titleAr)} />
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-bold">{lang === 'ar' ? 'تفاصيل الفعالية' : 'Overview & Scope'}</h2>
              <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">{displayDescription}</p>
              <div className="flex flex-wrap gap-4 pt-1">
                {safeMapUrl && (
                  <a
                    href={safeMapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C50] underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {lang === 'ar' ? 'فتح خريطة الموقع' : 'Open Venue Map'}
                  </a>
                )}
                {showConferenceGateHint && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A6A10] bg-[#FFF9E8] border border-[#D4AF37]/40 rounded-lg px-2.5 py-1">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    {lang === 'ar'
                      ? 'رابط المؤتمر / البث يظهر فور إكمال التسجيل'
                      : 'Conference / livestream link unlocks right after registration'}
                  </span>
                )}
              </div>
            </div>

            {/* Video Player or External Reel Link */}
            {safeVideoUrl && (
              <div className="space-y-3">
                <h2 className="text-xl font-bold">{lang === 'ar' ? 'الفيديو التوثيقي' : 'Event Video'}</h2>
                {/\.(mp4|webm|ogg)(\?.*)?$/i.test(safeVideoUrl) ||
                safeVideoUrl.startsWith('/media/') ||
                safeVideoUrl.startsWith('/uploads/') ? (
                  <video src={safeVideoUrl} controls className="w-full rounded-xl border border-slate-200 bg-black" />
                ) : (
                  <a
                    href={safeVideoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] transition-colors"
                  >
                    <Video className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'ar'
                        ? 'مشاهدة الفيديو التوثيقي على فيسبوك (Reel)'
                        : 'Watch Official Reel Video on Facebook'}
                    </span>
                  </a>
                )}
              </div>
            )}

            {/* Photo Gallery */}
            {event.gallery && event.gallery.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">{lang === 'ar' ? 'ألبوم الصور' : 'Photo Gallery'}</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {event.gallery.map((imgUrl, idx) => (
                    <div key={`${imgUrl}-${idx}`} className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                      <SafeImage src={imgUrl} alt={`${pick(event.titleEn, event.titleAr)} ${idx + 1}`} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Agenda */}
            {event.agenda && event.agenda.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">{lang === 'ar' ? 'جدول الأعمال' : 'Agenda'}</h2>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {event.agenda.map((slot, i) => (
                    <div key={i} className="p-4 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                      <span className="font-mono-tabular text-xs font-semibold text-[#8A6A10] shrink-0">
                        {slot.time}
                      </span>
                      <span className="text-sm font-medium text-[#071426]">
                        {pick(slot.titleEn, slot.titleAr)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Speakers */}
            {event.speakers && event.speakers.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">{lang === 'ar' ? 'المتحدثون' : 'Speakers'}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {event.speakers.map((sp, i) => (
                    <div key={sp.id || i} className="p-4 rounded-xl border border-slate-200 bg-[#F2F5F9]/60 space-y-1">
                      <p className="text-sm font-bold text-[#071426]">{pick(sp.nameEn, sp.nameAr)}</p>
                      <p className="text-xs text-[#102C50] font-semibold">{pick(sp.roleEn, sp.roleAr)}</p>
                      {(sp.topicEn || sp.topicAr) && (
                        <p className="text-xs text-slate-600">{pick(sp.topicEn, sp.topicAr)}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sponsors & Partners */}
            {event.sponsors && event.sponsors.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">{lang === 'ar' ? 'الشركاء والرعاة' : 'Sponsors & Partners'}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {event.sponsors.map((sr, i) => (
                    <div key={sr.id || i} className="p-4 rounded-xl border border-slate-200 bg-white space-y-1">
                      <p className="text-sm font-bold text-[#071426]">{pick(sr.nameEn, sr.nameAr)}</p>
                      {(sr.tierEn || sr.tierAr) && (
                        <p className="text-xs text-[#8A6A10] font-semibold">{pick(sr.tierEn, sr.tierAr)}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Scientific Papers */}
            {event.papers && event.papers.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">{lang === 'ar' ? 'الأوراق العلمية' : 'Scientific Papers'}</h2>
                <div className="space-y-3">
                  {event.papers.map((pp, i) => (
                    <div key={pp.id || i} className="p-4 rounded-xl border border-slate-200 bg-[#F2F5F9] flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-bold">{pick(pp.titleEn, pp.titleAr)}</p>
                        {(pp.authorEn || pp.authorAr) && (
                          <p className="text-xs text-slate-600 mt-0.5">{pick(pp.authorEn, pp.authorAr)}</p>
                        )}
                      </div>
                      {pp.pdfUrl && sanitizeExternalUrl(pp.pdfUrl) && (
                        <a
                          href={sanitizeExternalUrl(pp.pdfUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#071426] text-white text-xs font-semibold rounded-lg shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Downloadable PDF Attachments */}
            {event.attachments && event.attachments.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold">{lang === 'ar' ? 'الملفات والمرفقات (PDF)' : 'Downloadable Documents & Files'}</h2>
                <div className="space-y-2.5">
                  {event.attachments.map((att, i) => {
                    const safeHref = sanitizeExternalUrl(att.fileUrl);
                    return (
                      <div key={att.id || i} className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold">
                          <FileText className="w-4 h-4 text-[#102C50]" aria-hidden="true" />
                          {pick(att.titleEn, att.titleAr)}
                        </span>
                        {safeHref && (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            download
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#102C50] text-white text-xs font-semibold rounded-lg"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{lang === 'ar' ? 'تنزيل' : 'Download'}</span>
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Outcomes & Recommendations */}
            {(event.outcomesEn || event.outcomesAr || event.recommendationsEn || event.recommendationsAr) && (
              <div className="bg-[#F2F5F9] border border-slate-200 rounded-xl p-6 space-y-4">
                {(event.outcomesEn || event.outcomesAr) && (
                  <div className="space-y-1.5">
                    <h2 className="text-base font-bold">{lang === 'ar' ? 'النتائج والمخرجات' : 'Key Outcomes'}</h2>
                    <p className="text-sm text-slate-700 leading-relaxed">{pick(event.outcomesEn, event.outcomesAr)}</p>
                  </div>
                )}
                {(event.recommendationsEn || event.recommendationsAr) && (
                  <div className="space-y-1.5">
                    <h2 className="text-base font-bold">{lang === 'ar' ? 'التوصيات' : 'Recommendations'}</h2>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {pick(event.recommendationsEn, event.recommendationsAr)}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Press Coverage */}
            {event.pressCoverage && event.pressCoverage.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Newspaper className="w-5 h-5 text-[#102C50]" />
                  <span>{lang === 'ar' ? 'التغطية الإعلامية والصحفية' : 'Press Coverage'}</span>
                </h2>
                <div className="space-y-3">
                  {event.pressCoverage.map((pc) => (
                    <div key={pc.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-1">
                      <p className="text-xs text-slate-500">
                        {pick(pc.outletEn, pc.outletAr)} · {pc.publishedDate}
                      </p>
                      <p className="text-sm font-bold">{pick(pc.titleEn, pc.titleAr)}</p>
                      <p className="text-xs text-slate-600">{pick(pc.summaryEn, pc.summaryAr)}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Registration Sidebar */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 bg-[#F2F5F9] border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#071426]">
                  {lang === 'ar' ? 'التسجيل الإلكتروني في الفعالية' : 'Attendee Registration'}
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  {canRegister
                    ? lang === 'ar'
                      ? 'سجّل بياناتك للحصول على رقم تأكيد فوري للمشاركة.'
                      : 'Complete the form below to receive your unique confirmation pass.'
                    : lang === 'ar'
                      ? 'هذه الفعالية مدرجة ضمن الأرشيف الرسمي؛ التوثيق متاح للتصفح والمشاركة.'
                      : 'This event is archived in the official MicroLand dossier; registration is closed.'}
                </p>
              </div>

              {confirmedCode ? (
                <div className="bg-white border border-emerald-200 rounded-xl p-6 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'تم تأكيد تسجيلك بنجاح' : 'Registration Confirmed'}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {lang === 'ar' ? 'رقم التسجيل الفريد الخاص بك:' : 'Your unique registration code:'}
                  </p>
                  <p className="text-xl font-bold font-mono-tabular text-[#071426] bg-[#F2F5F9] px-4 py-2 rounded-lg text-center">
                    {confirmedCode}
                  </p>
                  {finalConferenceUrl ? (
                    <div className="rounded-xl border border-[#D4AF37]/50 bg-[#FFF9E8] p-4 space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-bold text-[#8A6A10]">
                        <Video className="w-4 h-4" aria-hidden="true" />
                        <span>{conferenceLabel || (lang === 'ar' ? 'رابط حضور المؤتمر' : 'Conference Access Link')}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {lang === 'ar'
                          ? 'ظهر لك رابط المؤتمر فور تأكيد التسجيل. افتحه للانضمام إلى المؤتمر.'
                          : 'Your conference link unlocked right after registration. Open it to join the conference.'}
                      </p>
                      <p
                        dir="ltr"
                        className="text-xs font-mono-tabular text-[#071426] bg-white border border-slate-200 rounded-lg px-3 py-2 break-all select-all text-start"
                      >
                        {finalConferenceUrl}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={finalConferenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#071426] text-[#D4AF37] text-xs font-bold hover:bg-[#102C50] transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'فتح رابط المؤتمر' : 'Open Conference Link'}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopyConferenceLink(finalConferenceUrl)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4AF37]/60 bg-white text-[#8A6A10] text-xs font-bold hover:bg-[#FFF9E8] cursor-pointer"
                        >
                          {conferenceLinkCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {conferenceLinkCopied
                              ? lang === 'ar'
                                ? 'تم النسخ'
                                : 'Copied'
                              : lang === 'ar'
                                ? 'نسخ الرابط'
                                : 'Copy Link'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : showNoActiveManagedLink ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 leading-relaxed">
                      {lang === 'ar'
                        ? 'تم تأكيد تسجيلك، لكن لا يوجد رابط مؤتمر نشط حالياً. يرجى التواصل مع إدارة المؤتمرات.'
                        : 'Your registration is confirmed, but no conference link is active right now. Please contact the conference team.'}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmedCode(null);
                      setConferenceUrl('');
                      setConferenceLabel('');
                      setConferenceManaged(false);
                      setConferenceLinkCopied(false);
                      try {
                        localStorage.removeItem(conferenceAccessStorageKey(event.id));
                      } catch {
                        // ignore storage cleanup failures
                      }
                    }}
                    className="w-full py-2 text-xs font-semibold text-[#102C50] underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'تسجيل مشارك آخر' : 'Register Another Attendee'}
                  </button>
                </div>
              ) : (
                canRegister && (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="reg-name" className="block text-xs font-semibold text-[#071426] mb-1">
                        {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#102C50]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-semibold text-[#071426] mb-1">
                        {lang === 'ar' ? 'البريد الإلكتروني *' : 'Email Address *'}
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#102C50]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-phone" className="block text-xs font-semibold text-[#071426] mb-1">
                        {lang === 'ar' ? 'رقم الهاتف *' : 'Phone Number *'}
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#102C50]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-org" className="block text-xs font-semibold text-[#071426] mb-1">
                        {lang === 'ar' ? 'المؤسسة / الجهة' : 'Organization'}
                      </label>
                      <input
                        id="reg-org"
                        type="text"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#102C50]"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-notes" className="block text-xs font-semibold text-[#071426] mb-1">
                        {lang === 'ar' ? 'ملاحظات إضافية' : 'Notes'}
                      </label>
                      <textarea
                        id="reg-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#102C50]"
                      />
                    </div>

                    {errorMsg && <p className="text-xs text-rose-600 font-medium">{errorMsg}</p>}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 bg-[#071426] text-white font-semibold text-sm rounded-lg hover:bg-[#102C50] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {submitting
                        ? lang === 'ar'
                          ? 'جارٍ التسجيل...'
                          : 'Submitting...'
                        : lang === 'ar'
                          ? 'تأكيد التسجيل'
                          : 'Confirm Registration'}
                    </button>
                  </form>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
