import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Layers,
  Mic,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { saveCmsEventApi, saveCmsPressApi, uploadProtectedFileApi } from '../../services/cmsApiService';
import {
  EVENT_CATEGORIES,
  PORTAL_SECTIONS,
  createSlug,
  getDefaultTrackForRole,
  getRoleAllowedTracks,
} from '../../utils/nexusLogic';
import type {
  CorporateEvent,
  EventAttachment,
  EventCategorySlug,
  EventPaper,
  EventSpeaker,
  EventSponsor,
  EventStatus,
  PortalSection,
} from '../../types/nexus';

interface Props {
  initialEvent?: CorporateEvent | null;
  onSaved: (saved: CorporateEvent) => Promise<void> | void;
  onCancel?: () => void;
  notify: (msg: string) => void;
}

const STEPS = [
  { id: 1, en: 'Basic Info', ar: 'المعلومات الأساسية', icon: Layers },
  { id: 2, en: 'Date & Venue', ar: 'التاريخ والمكان', icon: Calendar },
  { id: 3, en: 'Speakers & Partners', ar: 'المتحدثون والرعاة', icon: Mic },
  { id: 4, en: 'Photos & Video', ar: 'الصور والفيديو', icon: ImageIcon },
  { id: 5, en: 'PDFs & Press', ar: 'الملفات والصحافة', icon: FileText },
  { id: 6, en: 'Review & Publish', ar: 'المراجعة والنشر', icon: CheckCircle2 },
];

function toDateTimeLocalValue(value: unknown): string {
  if (!value) return '';
  const raw = typeof value === 'string' ? value : String(value);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function AdminEventWizard({ initialEvent, onSaved, onCancel, notify }: Props) {
  const { lang, staffToken, activeActor } = useApp();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const allowedTracks = getRoleAllowedTracks(activeActor?.role);
  const availableTracks = PORTAL_SECTIONS.filter((s) => allowedTracks.length === 0 || allowedTracks.includes(s.id));

  const [form, setForm] = useState<{
    id: string;
    slug: string;
    section: PortalSection;
    titleEn: string;
    titleAr: string;
    descriptionEn: string;
    descriptionAr: string;
    categorySlug: EventCategorySlug | string;
    eventType: string;
    isConference: boolean;
    eventDate: string;
    displayDateEn: string;
    displayDateAr: string;
    startTime: string;
    endTime: string;
    locationEn: string;
    locationAr: string;
    mapUrl: string;
    organizerEn: string;
    organizerAr: string;
    capacity: number;
    coverImage: string;
    gallery: string[];
    videoUrl: string;
    livestreamUrl: string;
    speakers: EventSpeaker[];
    sponsors: EventSponsor[];
    papers: EventPaper[];
    attachments: EventAttachment[];
    outcomesEn: string;
    outcomesAr: string;
    recommendationsEn: string;
    recommendationsAr: string;
    status: EventStatus;
    scheduledAt: string;
    isHidden: boolean;
  }>({
    id: initialEvent?.id || '',
    slug: initialEvent?.slug || '',
    section: initialEvent?.section || getDefaultTrackForRole(activeActor?.role),
    titleEn: initialEvent?.titleEn || '',
    titleAr: initialEvent?.titleAr || '',
    descriptionEn: initialEvent?.descriptionEn || '',
    descriptionAr: initialEvent?.descriptionAr || '',
    categorySlug: (initialEvent?.categorySlug as EventCategorySlug) || 'conferences',
    eventType: initialEvent?.eventType || 'Conference',
    isConference: initialEvent?.isConference ?? true,
    eventDate: initialEvent?.eventDate || new Date().toISOString().slice(0, 10),
    displayDateEn: initialEvent?.displayDateEn || '',
    displayDateAr: initialEvent?.displayDateAr || '',
    startTime: initialEvent?.startTime || '09:00',
    endTime: initialEvent?.endTime || '17:00',
    locationEn: initialEvent?.locationEn || 'MicroLand Center',
    locationAr: initialEvent?.locationAr || 'مركز مايكرولاند',
    mapUrl: initialEvent?.mapUrl || '',
    organizerEn: initialEvent?.organizerEn || 'MicroLand Group',
    organizerAr: initialEvent?.organizerAr || 'مجموعة مايكرولاند',
    capacity: initialEvent?.capacity || 200,
    coverImage: initialEvent?.coverImage || '/media/official/drone_conf_alyoumaltali.jpg',
    gallery: initialEvent?.gallery || [],
    videoUrl: initialEvent?.videoUrl || '',
    livestreamUrl: initialEvent?.livestreamUrl || '',
    speakers: initialEvent?.speakers || [],
    sponsors: initialEvent?.sponsors || [],
    papers: initialEvent?.papers || [],
    attachments: initialEvent?.attachments || [],
    outcomesEn: initialEvent?.outcomesEn || '',
    outcomesAr: initialEvent?.outcomesAr || '',
    recommendationsEn: initialEvent?.recommendationsEn || '',
    recommendationsAr: initialEvent?.recommendationsAr || '',
    status: initialEvent?.status || 'Upcoming',
    scheduledAt: toDateTimeLocalValue(initialEvent?.scheduledAt),
    isHidden: initialEvent?.isHidden ?? false,
  });

  // Inline temporary drafts for Step 3 & Step 5
  const [spkDraft, setSpkDraft] = useState({ nameEn: '', nameAr: '', roleEn: '', roleAr: '', topicEn: '', topicAr: '' });
  const [sprDraft, setSprDraft] = useState({ nameEn: '', nameAr: '', tierEn: 'Official Partner', tierAr: 'شريك رسمي' });
  const [pdfTitleEn, setPdfTitleEn] = useState('');
  const [pdfTitleAr, setPdfTitleAr] = useState('');
  const [pdfUrlDraft, setPdfUrlDraft] = useState('');
  const [paperDraft, setPaperDraft] = useState({ titleEn: '', titleAr: '', authorEn: '', authorAr: '' });
  const [galleryUrlDraft, setGalleryUrlDraft] = useState('');
  const [pressDraft, setPressDraft] = useState({ titleEn: '', titleAr: '', outletEn: '', outletAr: '', articleUrl: '', summaryEn: '', summaryAr: '' });

  const handleFileUpload = async (
    file: File,
    fieldKey: string,
    onDone: (url: string, origName: string) => void,
  ) => {
    setUploadingField(fieldKey);
    try {
      const res = await uploadProtectedFileApi(file, staffToken);
      onDone(res.url, file.name);
      notify(lang === 'ar' ? 'تم رفع الملف إلى الخادم بنجاح' : 'File uploaded successfully');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingField(null);
    }
  };

  const handleCategoryChange = (slug: string) => {
    const found = EVENT_CATEGORIES.find((c) => c.slug === slug);
    setForm((prev) => ({
      ...prev,
      categorySlug: slug,
      eventType: found ? found.nameEn : prev.eventType,
      isConference: slug === 'conferences' ? true : prev.isConference,
    }));
  };

  const handlePublish = async () => {
    if (!form.titleEn.trim() || !form.titleAr.trim()) {
      notify(lang === 'ar' ? 'يرجى إدخال اسم الفعالية بالعربية والإنجليزية في الخطوة 1' : 'Please fill English and Arabic titles in Step 1');
      setStep(1);
      return;
    }
    setSaving(true);
    try {
      const slug = form.slug.trim() || createSlug(form.titleEn, 'event');
      const saved = await saveCmsEventApi(
        {
          id: form.id || undefined,
          slug,
          section: form.section,
          titleEn: form.titleEn.trim(),
          titleAr: form.titleAr.trim(),
          descriptionEn: form.descriptionEn.trim() || form.titleEn.trim(),
          descriptionAr: form.descriptionAr.trim() || form.titleAr.trim(),
          categorySlug: form.categorySlug,
          eventType: form.eventType,
          isConference: form.isConference,
          eventDate: form.eventDate,
          displayDateEn: form.displayDateEn.trim() || undefined,
          displayDateAr: form.displayDateAr.trim() || undefined,
          startTime: form.startTime,
          endTime: form.endTime,
          locationEn: form.locationEn.trim(),
          locationAr: form.locationAr.trim(),
          mapUrl: form.mapUrl.trim() || undefined,
          organizerEn: form.organizerEn.trim(),
          organizerAr: form.organizerAr.trim(),
          capacity: Number(form.capacity) || 200,
          coverImage: form.coverImage.trim(),
          gallery: form.gallery,
          videoUrl: form.videoUrl.trim() || undefined,
          livestreamUrl: form.livestreamUrl.trim() || undefined,
          speakers: form.speakers,
          sponsors: form.sponsors,
          papers: form.papers,
          attachments: form.attachments,
          outcomesEn: form.outcomesEn.trim() || undefined,
          outcomesAr: form.outcomesAr.trim() || undefined,
          recommendationsEn: form.recommendationsEn.trim() || undefined,
          recommendationsAr: form.recommendationsAr.trim() || undefined,
          status: form.status,
          scheduledAt: form.scheduledAt.trim(),
          isHidden: form.isHidden,
        },
        staffToken,
      );

      if (pressDraft.titleAr.trim() || pressDraft.titleEn.trim()) {
        await saveCmsPressApi(
          {
            eventId: saved.id,
            section: form.section,
            titleEn: pressDraft.titleEn.trim() || pressDraft.titleAr.trim(),
            titleAr: pressDraft.titleAr.trim() || pressDraft.titleEn.trim(),
            outletEn: pressDraft.outletEn.trim() || 'MicroLand Media Desk',
            outletAr: pressDraft.outletAr.trim() || 'المكتب الإعلامي لمايكرولاند',
            publishedDate: form.eventDate || new Date().toISOString().slice(0, 10),
            summaryEn: pressDraft.summaryEn.trim() || form.descriptionEn.slice(0, 160),
            summaryAr: pressDraft.summaryAr.trim() || form.descriptionAr.slice(0, 160),
            articleUrl: pressDraft.articleUrl.trim() || undefined,
            isPublished: true,
          },
          staffToken,
        );
      }

      notify(lang === 'ar' ? 'تم حفظ الفعالية وتحديث البيانات بنجاح' : 'Event saved and published');
      await onSaved(saved);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save event');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      {/* Wizard Header + 6 Step Progress */}
      <div className="bg-[#071426] text-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#D4AF37]">
              {lang === 'ar' ? 'معالج إنشاء وتحديث الفعاليات (6 خطوات)' : '6-Step Event & Conference Wizard'}
            </p>
            <h2 className="text-lg font-bold mt-0.5">
              {form.id
                ? lang === 'ar'
                  ? `تعديل: ${form.titleAr || form.titleEn}`
                  : `Editing: ${form.titleEn}`
                : lang === 'ar'
                  ? 'إضافة فعالية أو مؤتمر جديد'
                  : 'Create New Event or Conference'}
            </h2>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 border border-white/20 rounded-lg text-xs font-semibold hover:bg-white/10 cursor-pointer"
            >
              {lang === 'ar' ? 'إغلاق المعالج' : 'Close Wizard'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {STEPS.map((st) => {
            const Icon = st.icon;
            const active = step === st.id;
            const completed = step > st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStep(st.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-start transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37] text-[#071426]'
                    : completed
                      ? 'bg-[#102C50] text-[#D4AF37]'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {st.id}. {lang === 'ar' ? st.ar : st.en}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Wizard Step Content */}
      <div className="p-6 space-y-6">
        {step === 1 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'الخطوة 1: المعلومات الأساسية والتصنيف' : 'Step 1: Basic Info & Classification'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">اسم الفعالية (عربي) *</label>
                <input
                  dir="rtl"
                  value={form.titleAr}
                  onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                  placeholder="مؤتمر مايكرولاند للتحول الرقمي"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Event Title (English) *</label>
                <input
                  dir="ltr"
                  value={form.titleEn}
                  onChange={(e) => setForm({ ...form, titleEn: e.target.value })}
                  placeholder="MicroLand Digital Transformation Conference"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'ar' ? 'المسار المؤسسي' : 'Institutional Track'}
                </label>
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
                <label className="block text-xs font-semibold mb-1">
                  {lang === 'ar' ? 'التصنيف (9 فئات)' : 'Category (9 Categories)'}
                </label>
                <select
                  value={form.categorySlug}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                >
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {lang === 'ar' ? `${c.nameAr} (${c.nameEn})` : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">URL Slug</label>
                <input
                  dir="ltr"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="auto-generated-from-title"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 pt-6 text-xs font-semibold text-[#071426] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isConference}
                  onChange={(e) => setForm({ ...form, isConference: e.target.checked })}
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                <span>{lang === 'ar' ? 'إدراج في صفحة المؤتمرات الرسمية' : 'Feature in Official Conferences Archive'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">الوصف التفصيلي (عربي) *</label>
                <textarea
                  dir="rtl"
                  rows={4}
                  value={form.descriptionAr}
                  onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Detailed Description (English) *</label>
                <textarea
                  dir="ltr"
                  rows={4}
                  value={form.descriptionEn}
                  onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'الخطوة 2: التاريخ والمكان والجهة المنظمة' : 'Step 2: Date, Venue & Organizer'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'تاريخ الفعالية' : 'Event Date'}</label>
                <input
                  type="date"
                  value={form.eventDate}
                  onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'وقت البداية' : 'Start Time'}</label>
                <input
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'وقت النهاية' : 'End Time'}</label>
                <input
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">الموقع / القاعة (AR)</label>
                <input
                  dir="rtl"
                  value={form.locationAr}
                  onChange={(e) => setForm({ ...form, locationAr: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Venue / Location (EN)</label>
                <input
                  dir="ltr"
                  value={form.locationEn}
                  onChange={(e) => setForm({ ...form, locationEn: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">الجهة المنظمة (AR)</label>
                <input
                  dir="rtl"
                  value={form.organizerAr}
                  onChange={(e) => setForm({ ...form, organizerAr: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Organizer (EN)</label>
                <input
                  dir="ltr"
                  value={form.organizerEn}
                  onChange={(e) => setForm({ ...form, organizerEn: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Google Maps URL ({lang === 'ar' ? 'اختياري' : 'Optional'})</label>
                <input
                  dir="ltr"
                  value={form.mapUrl}
                  onChange={(e) => setForm({ ...form, mapUrl: e.target.value })}
                  placeholder="https://maps.google.com/..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'السعة الاستيعابية' : 'Capacity'}</label>
                <input
                  type="number"
                  value={form.capacity}
                  onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">تسمية التاريخ المخصصة (AR - مثال: أغسطس 2024)</label>
                <input
                  dir="rtl"
                  value={form.displayDateAr}
                  onChange={(e) => setForm({ ...form, displayDateAr: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Display Date Label (EN)</label>
                <input
                  dir="ltr"
                  value={form.displayDateEn}
                  onChange={(e) => setForm({ ...form, displayDateEn: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <h3 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'الخطوة 3: المتحدثون والشركاء والرعاة' : 'Step 3: Speakers, Partners & Sponsors'}
            </h3>

            {/* Speakers Builder */}
            <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-[#F2F5F9]/60">
              <p className="text-xs font-bold text-[#102C50]">{lang === 'ar' ? 'إضافة متحدث' : 'Add Speaker'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  dir="rtl"
                  placeholder="الاسم (AR)"
                  value={spkDraft.nameAr}
                  onChange={(e) => setSpkDraft({ ...spkDraft, nameAr: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <input
                  placeholder="Name (EN)"
                  value={spkDraft.nameEn}
                  onChange={(e) => setSpkDraft({ ...spkDraft, nameEn: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <input
                  dir="rtl"
                  placeholder="المسمى المهني (AR)"
                  value={spkDraft.roleAr}
                  onChange={(e) => setSpkDraft({ ...spkDraft, roleAr: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <input
                  placeholder="Role (EN)"
                  value={spkDraft.roleEn}
                  onChange={(e) => setSpkDraft({ ...spkDraft, roleEn: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <input
                  dir="rtl"
                  placeholder="عنوان الجلسة (AR)"
                  value={spkDraft.topicAr}
                  onChange={(e) => setSpkDraft({ ...spkDraft, topicAr: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!spkDraft.nameAr.trim() && !spkDraft.nameEn.trim()) return;
                    setForm((prev) => ({
                      ...prev,
                      speakers: [
                        ...prev.speakers,
                        {
                          nameEn: spkDraft.nameEn.trim() || spkDraft.nameAr.trim(),
                          nameAr: spkDraft.nameAr.trim() || spkDraft.nameEn.trim(),
                          roleEn: spkDraft.roleEn.trim() || 'Keynote Speaker',
                          roleAr: spkDraft.roleAr.trim() || 'متحدث رئيسي',
                          topicEn: spkDraft.topicEn.trim(),
                          topicAr: spkDraft.topicAr.trim(),
                        },
                      ],
                    }));
                    setSpkDraft({ nameEn: '', nameAr: '', roleEn: '', roleAr: '', topicEn: '', topicAr: '' });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إضافة متحدث' : 'Add Speaker'}</span>
                </button>
              </div>
              {form.speakers.length > 0 && (
                <div className="space-y-2 pt-2">
                  {form.speakers.map((s, idx) => (
                    <div key={`${s.nameEn}-${idx}`} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs">
                      <span>
                        <strong>{lang === 'ar' ? s.nameAr : s.nameEn}</strong> — {lang === 'ar' ? s.roleAr : s.roleEn}
                      </span>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, speakers: p.speakers.filter((_, i) => i !== idx) }))}
                        className="text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Sponsors Builder */}
            <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-[#F2F5F9]/60">
              <p className="text-xs font-bold text-[#102C50]">{lang === 'ar' ? 'إضافة راعٍ أو شريك' : 'Add Sponsor / Partner'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  dir="rtl"
                  placeholder="اسم الجهة (AR)"
                  value={sprDraft.nameAr}
                  onChange={(e) => setSprDraft({ ...sprDraft, nameAr: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <input
                  placeholder="Partner Name (EN)"
                  value={sprDraft.nameEn}
                  onChange={(e) => setSprDraft({ ...sprDraft, nameEn: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <input
                  dir="rtl"
                  placeholder="فئة الرعاية (AR)"
                  value={sprDraft.tierAr}
                  onChange={(e) => setSprDraft({ ...sprDraft, tierAr: e.target.value })}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!sprDraft.nameAr.trim() && !sprDraft.nameEn.trim()) return;
                    setForm((prev) => ({
                      ...prev,
                      sponsors: [
                        ...prev.sponsors,
                        {
                          nameEn: sprDraft.nameEn.trim() || sprDraft.nameAr.trim(),
                          nameAr: sprDraft.nameAr.trim() || sprDraft.nameEn.trim(),
                          tierEn: sprDraft.tierEn,
                          tierAr: sprDraft.tierAr,
                        },
                      ],
                    }));
                    setSprDraft({ nameEn: '', nameAr: '', tierEn: 'Official Partner', tierAr: 'شريك رسمي' });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#102C50] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إضافة راعٍ' : 'Add Sponsor'}</span>
                </button>
              </div>
              {form.sponsors.length > 0 && (
                <div className="space-y-2 pt-2">
                  {form.sponsors.map((sp, idx) => (
                    <div key={`${sp.nameEn}-${idx}`} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs">
                      <span>
                        <strong>{lang === 'ar' ? sp.nameAr : sp.nameEn}</strong> · {lang === 'ar' ? sp.tierAr : sp.tierEn}
                      </span>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, sponsors: p.sponsors.filter((_, i) => i !== idx) }))}
                        className="text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <h3 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'الخطوة 4: الغلاف ومعرض الصور والفيديو والبث المباشر' : 'Step 4: Cover, Gallery, Video & Livestream'}
            </h3>
            <div className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'صورة الغلاف الرئيسية' : 'Main Cover Image URL'}</label>
                <input
                  dir="ltr"
                  value={form.coverImage}
                  onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer hover:bg-[#F2F5F9]">
                <Upload className="w-4 h-4" />
                <span>{uploadingField === 'cover' ? '...' : lang === 'ar' ? 'رفع غلاف' : 'Upload Cover'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFileUpload(f, 'cover', (url) => setForm((p) => ({ ...p, coverImage: url })));
                  }}
                />
              </label>
            </div>

            <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-[#F2F5F9]/60">
              <p className="text-xs font-bold text-[#102C50]">{lang === 'ar' ? 'صور المعرض الإضافية' : 'Additional Gallery Photos'}</p>
              <div className="flex flex-wrap gap-2">
                <input
                  dir="ltr"
                  placeholder="https://... or /uploads/..."
                  value={galleryUrlDraft}
                  onChange={(e) => setGalleryUrlDraft(e.target.value)}
                  className="flex-1 min-w-[200px] px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!galleryUrlDraft.trim()) return;
                    setForm((p) => ({ ...p, gallery: [...p.gallery, galleryUrlDraft.trim()] }));
                    setGalleryUrlDraft('');
                  }}
                  className="px-3 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة رابط' : 'Add Photo URL'}
                </button>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 bg-white rounded-lg text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingField === 'gallery' ? '...' : lang === 'ar' ? 'رفع صورة' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFileUpload(f, 'gallery', (url) => setForm((p) => ({ ...p, gallery: [...p.gallery, url] })));
                    }}
                  />
                </label>
              </div>
              {form.gallery.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {form.gallery.map((g, i) => (
                    <div key={`${g}-${i}`} className="flex items-center gap-2 bg-white border border-slate-200 px-2.5 py-1.5 rounded text-xs">
                      <span className="max-w-[180px] truncate">{g}</span>
                      <button type="button" onClick={() => setForm((p) => ({ ...p, gallery: p.gallery.filter((_, idx) => idx !== i) }))} className="text-rose-600 cursor-pointer">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-semibold">{lang === 'ar' ? 'رابط أو ملف الفيديو (MP4/WEBM)' : 'Event Video URL / Upload'}</label>
                <div className="flex gap-2">
                  <input
                    dir="ltr"
                    value={form.videoUrl}
                    onChange={(e) => setForm({ ...form, videoUrl: e.target.value })}
                    placeholder="/uploads/... or YouTube/Vimeo"
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleFileUpload(f, 'video', (url) => setForm((p) => ({ ...p, videoUrl: url })));
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-2">
                  {lang === 'ar' ? 'رابط بث احتياطي (للمسجلين فقط)' : 'Fallback Livestream URL (Registrants Only)'}
                </label>
                <input
                  dir="ltr"
                  value={form.livestreamUrl}
                  onChange={(e) => setForm({ ...form, livestreamUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                  {lang === 'ar'
                    ? 'يُستخدم فقط إذا لم تُنشأ روابط مؤتمر من زر «روابط المؤتمر» في جدول إدارة الفعاليات. إنشاء الروابط وإلغاؤها وتنشيطها يتم من هناك.'
                    : 'Used only when no managed conference link exists. Create, revoke, and activate managed links from the Conference Links button in the events table.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <h3 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'الخطوة 5: ملفات PDF والأوراق العلمية والتغطية الصحفية والتوصيات' : 'Step 5: PDFs, Papers, Outcomes & Press'}
            </h3>

            {/* PDF Attachments */}
            <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-[#F2F5F9]/60">
              <p className="text-xs font-bold text-[#102C50]">{lang === 'ar' ? 'مرفقات PDF القابلة للتحميل' : 'Downloadable PDF Attachments'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  dir="rtl"
                  placeholder="عنوان الملف (AR)"
                  value={pdfTitleAr}
                  onChange={(e) => setPdfTitleAr(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <input
                  placeholder="File Title (EN)"
                  value={pdfTitleEn}
                  onChange={(e) => setPdfTitleEn(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <div className="flex gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#071426] text-white rounded-lg text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'pdf' ? '...' : lang === 'ar' ? 'رفع PDF' : 'Upload PDF'}</span>
                    <input
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          void handleFileUpload(f, 'pdf', (url, origName) => {
                            setForm((p) => ({
                              ...p,
                              attachments: [
                                ...p.attachments,
                                {
                                  titleEn: pdfTitleEn.trim() || origName,
                                  titleAr: pdfTitleAr.trim() || origName,
                                  fileUrl: url,
                                  fileType: 'pdf',
                                },
                              ],
                            }));
                            setPdfTitleEn('');
                            setPdfTitleAr('');
                          });
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  dir="ltr"
                  placeholder="Or paste external PDF URL..."
                  value={pdfUrlDraft}
                  onChange={(e) => setPdfUrlDraft(e.target.value)}
                  className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!pdfUrlDraft.trim()) return;
                    setForm((p) => ({
                      ...p,
                      attachments: [
                        ...p.attachments,
                        {
                          titleEn: pdfTitleEn.trim() || 'Event Brochure PDF',
                          titleAr: pdfTitleAr.trim() || 'ملف الفعالية PDF',
                          fileUrl: pdfUrlDraft.trim(),
                          fileType: 'pdf',
                        },
                      ],
                    }));
                    setPdfUrlDraft('');
                  }}
                  className="px-3 py-2 border border-slate-200 bg-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة رابط PDF' : 'Link PDF'}
                </button>
              </div>
              {form.attachments.length > 0 && (
                <div className="space-y-1.5">
                  {form.attachments.map((att, idx) => (
                    <div key={`${att.fileUrl}-${idx}`} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs">
                      <span className="truncate">{lang === 'ar' ? att.titleAr : att.titleEn} ({att.fileUrl})</span>
                      <button type="button" onClick={() => setForm((p) => ({ ...p, attachments: p.attachments.filter((_, i) => i !== idx) }))} className="text-rose-600 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Scientific Papers */}
            <div className="p-4 border border-slate-200 rounded-xl space-y-3 bg-[#F2F5F9]/60">
              <p className="text-xs font-bold text-[#102C50]">{lang === 'ar' ? 'الأوراق العلمية وجلسات المؤتمر' : 'Conference Papers & Abstracts'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input dir="rtl" placeholder="عنوان الورقة (AR)" value={paperDraft.titleAr} onChange={(e) => setPaperDraft({ ...paperDraft, titleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white" />
                <input placeholder="Paper Title (EN)" value={paperDraft.titleEn} onChange={(e) => setPaperDraft({ ...paperDraft, titleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white" />
                <button
                  type="button"
                  onClick={() => {
                    if (!paperDraft.titleAr.trim() && !paperDraft.titleEn.trim()) return;
                    setForm((p) => ({
                      ...p,
                      papers: [
                        ...p.papers,
                        {
                          titleEn: paperDraft.titleEn.trim() || paperDraft.titleAr.trim(),
                          titleAr: paperDraft.titleAr.trim() || paperDraft.titleEn.trim(),
                          authorEn: paperDraft.authorEn.trim(),
                          authorAr: paperDraft.authorAr.trim(),
                        },
                      ],
                    }));
                    setPaperDraft({ titleEn: '', titleAr: '', authorEn: '', authorAr: '' });
                  }}
                  className="px-3 py-2 bg-[#102C50] text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة ورقة علمية' : 'Add Paper'}
                </button>
              </div>
              {form.papers.map((pp, idx) => (
                <div key={`${pp.titleEn}-${idx}`} className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs">
                  <span>{lang === 'ar' ? pp.titleAr : pp.titleEn}</span>
                  <button type="button" onClick={() => setForm((p) => ({ ...p, papers: p.papers.filter((_, i) => i !== idx) }))} className="text-rose-600 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">المخرجات والنتائج (AR)</label>
                <textarea dir="rtl" rows={3} value={form.outcomesAr} onChange={(e) => setForm({ ...form, outcomesAr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Outcomes & Highlights (EN)</label>
                <textarea dir="ltr" rows={3} value={form.outcomesEn} onChange={(e) => setForm({ ...form, outcomesEn: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">التوصيات الختامية (AR)</label>
                <textarea dir="rtl" rows={3} value={form.recommendationsAr} onChange={(e) => setForm({ ...form, recommendationsAr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Recommendations (EN)</label>
                <textarea dir="ltr" rows={3} value={form.recommendationsEn} onChange={(e) => setForm({ ...form, recommendationsEn: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              </div>
            </div>

            <div className="p-4 border border-slate-200 rounded-xl space-y-3">
              <p className="text-xs font-bold text-[#071426]">{lang === 'ar' ? 'ربط تغطية صحفية جديدة بهذه الفعالية (اختياري)' : 'Optional Press Coverage Entry for This Event'}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input dir="rtl" placeholder="عنوان الخبر الصحفي (AR)" value={pressDraft.titleAr} onChange={(e) => setPressDraft({ ...pressDraft, titleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs" />
                <input dir="rtl" placeholder="اسم الصحيفة / المنصة (AR)" value={pressDraft.outletAr} onChange={(e) => setPressDraft({ ...pressDraft, outletAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs" />
                <input dir="ltr" placeholder="Article URL (https://...)" value={pressDraft.articleUrl} onChange={(e) => setPressDraft({ ...pressDraft, articleUrl: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs" />
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-5">
            <h3 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'الخطوة 6: الحالة والجدولة والمراجعة النهائية والنشر' : 'Step 6: Status, Scheduling, Review & Publish'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'حالة الفعالية' : 'Event Status'}</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as EventStatus })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
                >
                  {['Upcoming', 'Ongoing', 'Completed', 'Postponed', 'Cancelled', 'Draft'].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'جدولة النشر التلقائي (اختياري)' : 'Scheduled Publish Time'}</label>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <label className="flex items-center gap-2.5 pt-6 text-xs font-semibold text-[#071426] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isHidden}
                  onChange={(e) => setForm({ ...form, isHidden: e.target.checked })}
                  className="w-4 h-4 accent-[#D4AF37]"
                />
                <span>{lang === 'ar' ? 'إخفاء مؤقت من البوابة العامة' : 'Temporarily Hide from Public Portal'}</span>
              </label>
            </div>

            <div className="bg-[#F2F5F9] border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-500">{lang === 'ar' ? 'العنوان' : 'Title'}</p>
                <p className="font-bold text-[#071426] mt-0.5">{form.titleAr || '—'} / {form.titleEn || '—'}</p>
              </div>
              <div>
                <p className="text-slate-500">{lang === 'ar' ? 'المسار والتصنيف والحالة' : 'Track, Category & Status'}</p>
                <p className="font-bold text-[#102C50] mt-0.5">{form.section} · {form.categorySlug} · {form.status}</p>
              </div>
              <div>
                <p className="text-slate-500">{lang === 'ar' ? 'التاريخ والمكان' : 'Date & Venue'}</p>
                <p className="font-semibold mt-0.5">{form.eventDate} · {lang === 'ar' ? form.locationAr : form.locationEn}</p>
              </div>
              <div>
                <p className="text-slate-500">{lang === 'ar' ? 'المرفقات والتفاصيل' : 'Attached Content'}</p>
                <p className="font-semibold mt-0.5">
                  {form.speakers.length} {lang === 'ar' ? 'متحدث' : 'speakers'} · {form.sponsors.length}{' '}
                  {lang === 'ar' ? 'راعٍ' : 'sponsors'} · {form.gallery.length} {lang === 'ar' ? 'صور' : 'gallery'} ·{' '}
                  {form.attachments.length} PDF
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer"
          >
            {lang === 'ar' ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
            <span>{lang === 'ar' ? 'الخطوة السابقة' : 'Previous Step'}</span>
          </button>

          <div className="flex items-center gap-3">
            {step < 6 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(6, s + 1))}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg hover:bg-[#102C50] cursor-pointer"
              >
                <span>{lang === 'ar' ? 'الخطوة التالية' : 'Next Step'}</span>
                {lang === 'ar' ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handlePublish}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#D4AF37] text-[#071426] text-xs font-bold rounded-lg hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{saving ? '...' : lang === 'ar' ? 'حفظ ونشر الفعالية' : 'Save & Publish Event'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
