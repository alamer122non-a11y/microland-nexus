import React, { useEffect, useMemo, useState } from 'react';
import { FileText, Mic, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  deleteCmsMediaApi,
  deleteCmsSpeakerApi,
  deleteCmsSponsorApi,
  saveCmsBlobApi,
  saveCmsMediaApi,
  saveCmsSpeakerApi,
  saveCmsSponsorApi,
  uploadProtectedFileApi,
} from '../../services/cmsApiService';
import {
  PORTAL_SECTIONS,
  createSlug,
  getDefaultTrackForRole,
  getRoleAllowedTracks,
  isSuperAdminRole,
} from '../../utils/nexusLogic';
import type {
  CorporateEvent,
  CorporateProject,
  DomainItem,
  EventSpeaker,
  EventSponsor,
  MediaAsset,
  PartnerOrg,
  PortalSection,
  ProjectStatus,
} from '../../types/nexus';

function isTrackAllowed(
  role: string | null | undefined,
  section: PortalSection | undefined | null,
): boolean {
  if (isSuperAdminRole(role)) return true;
  const allowed = getRoleAllowedTracks(role);
  if (allowed.length === 0) return false;
  return allowed.includes(section || 'micro_land_group');
}

export function AdminMediaManager({
  media,
  events,
  onRefresh,
  notify,
}: {
  media: MediaAsset[];
  events: CorporateEvent[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken, activeActor } = useApp();
  const allowedTracks = getRoleAllowedTracks(activeActor?.role);
  const availableTracks = PORTAL_SECTIONS.filter(
    (s) => allowedTracks.length === 0 || allowedTracks.includes(s.id),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [section, setSection] = useState<PortalSection>(() => getDefaultTrackForRole(activeActor?.role));
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [captionEn, setCaptionEn] = useState('');
  const [captionAr, setCaptionAr] = useState('');
  const [category, setCategory] = useState('Conferences');
  const [eventId, setEventId] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'pdf'>('image');
  const [url, setUrl] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const scopedMedia = media.filter((m) => isTrackAllowed(activeActor?.role, m.section));
  const scopedEvents = useMemo(
    () =>
      events.filter((ev) => isTrackAllowed(activeActor?.role, ev.section || 'micro_land_conferences')),
    [events, activeActor?.role],
  );

  const resetForm = () => {
    setEditingId(null);
    setTitleEn('');
    setTitleAr('');
    setCaptionEn('');
    setCaptionAr('');
    setCategory('Conferences');
    setEventId('');
    setMediaType('image');
    setUrl('');
    setIsPrimary(false);
  };

  const openEdit = (m: MediaAsset) => {
    setEditingId(m.id);
    setSection(m.section || getDefaultTrackForRole(activeActor?.role));
    setTitleEn(m.titleEn);
    setTitleAr(m.titleAr);
    setCaptionEn(m.captionEn || '');
    setCaptionAr(m.captionAr || '');
    setCategory(m.category || 'Conferences');
    setEventId(m.eventId || '');
    setMediaType(m.mediaType || 'image');
    setUrl(m.url || '');
    setIsPrimary(Boolean(m.isPrimary));
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const json = await uploadProtectedFileApi(file, staffToken);
      setUrl(json.url);
      if (json.mimeType?.startsWith('video/')) setMediaType('video');
      else if (json.mimeType === 'application/pdf') setMediaType('pdf');
      else setMediaType('image');
      notify(lang === 'ar' ? 'تم رفع الملف إلى الخادم' : 'Media uploaded to server');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveCmsMediaApi(
        {
          id: editingId || undefined,
          eventId: eventId || '',
          section,
          titleEn: titleEn.trim(),
          titleAr: titleAr.trim(),
          captionEn: captionEn.trim() || titleEn.trim(),
          captionAr: captionAr.trim() || titleAr.trim(),
          mediaType,
          category,
          url: url.trim(),
          isPrimary,
        },
        staffToken,
      );
      resetForm();
      await onRefresh();
      notify(
        lang === 'ar'
          ? editingId
            ? 'تم تحديث العنصر في مكتبة الوسائط'
            : 'تم حفظ العنصر في مكتبة الوسائط'
          : editingId
            ? 'Media asset updated'
            : 'Media asset saved',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save error');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-[#071426]">
        {lang === 'ar' ? 'إدارة الصور والفيديوهات وملفات PDF' : 'Photos, Videos & PDF Library'}
      </h2>
      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {editingId && (
          <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
            <span>{lang === 'ar' ? 'جارٍ تعديل عنصر موجود' : 'Editing an existing media item'}</span>
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
              <X className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input required dir="rtl" placeholder="عنوان الصورة أو الفيديو أو ملف PDF (AR) *" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required placeholder="Asset Title (EN) *" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required dir="ltr" placeholder="File URL or /uploads/..." value={url} onChange={(e) => setUrl(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <div className="flex flex-wrap items-center gap-2">
            <select value={mediaType} onChange={(e) => setMediaType(e.target.value as 'image' | 'video' | 'pdf')} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              <option value="image">{lang === 'ar' ? 'صورة' : 'Image'}</option>
              <option value="video">{lang === 'ar' ? 'فيديو' : 'Video'}</option>
              <option value="pdf">PDF</option>
            </select>
            <select value={section} onChange={(e) => setSection(e.target.value as PortalSection)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              {availableTracks.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {lang === 'ar' ? tr.nameAr : tr.nameEn}
                </option>
              ))}
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              <option value="Conferences">Conferences</option>
              <option value="Esports">Esports</option>
              <option value="Training">Training</option>
              <option value="Civil Drones">Civil Drones</option>
              <option value="Operations">Operations</option>
            </select>
            <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white max-w-[180px]">
              <option value="">{lang === 'ar' ? 'ربط بفعالية (اختياري)' : 'Link Event (Optional)'}</option>
              {scopedEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {lang === 'ar' ? ev.titleAr : ev.titleEn}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold cursor-pointer hover:bg-[#F2F5F9]">
              <Upload className="w-4 h-4" />
              <span>{lang === 'ar' ? 'رفع ملف' : 'Upload File'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf" className="hidden" onChange={handleUpload} />
            </label>
          </div>
          <input dir="rtl" placeholder={lang === 'ar' ? 'التعليق (AR) — اختياري' : 'Caption (AR) - optional'} value={captionAr} onChange={(e) => setCaptionAr(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input placeholder={lang === 'ar' ? 'Caption (EN) — اختياري' : 'Caption (EN) - optional'} value={captionEn} onChange={(e) => setCaptionEn(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
            <input type="checkbox" checked={isPrimary} onChange={(e) => setIsPrimary(e.target.checked)} />
            {lang === 'ar' ? 'عنصر رئيسي' : 'Primary media'}
          </label>
          <button type="submit" className="inline-flex items-center gap-2 px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>
              {editingId
                ? lang === 'ar'
                  ? 'حفظ التعديلات'
                  : 'Update Media'
                : lang === 'ar'
                  ? 'حفظ في المكتبة'
                  : 'Add to Media Gallery'}
            </span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {scopedMedia.map((m) => (
          <div key={m.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 flex items-center gap-3">
              {m.mediaType === 'pdf' && <FileText className="w-5 h-5 text-rose-600 shrink-0" />}
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{lang === 'ar' ? m.titleAr : m.titleEn}</p>
                <p className="text-xs text-slate-500">
                  {m.section || 'micro_land_group'} · {m.category} · {m.mediaType.toUpperCase()}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => openEdit(m)}
                aria-label={`Edit ${m.titleEn}`}
                className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteCmsMediaApi(m.id, staffToken);
                    if (editingId === m.id) resetForm();
                    await onRefresh();
                    notify(lang === 'ar' ? 'تم حذف الملف' : 'Media deleted');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Delete error');
                  }
                }}
                aria-label={`Delete ${m.titleEn}`}
                className="p-2 text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSpeakersManager({
  speakers,
  events,
  onRefresh,
  notify,
}: {
  speakers: EventSpeaker[];
  events: CorporateEvent[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken, activeActor } = useApp();
  const scopedEvents = useMemo(
    () =>
      events.filter((ev) => isTrackAllowed(activeActor?.role, ev.section || 'micro_land_conferences')),
    [events, activeActor?.role],
  );
  const allowedEventIds = useMemo(() => new Set(scopedEvents.map((e) => e.id)), [scopedEvents]);
  const scopedSpeakers = speakers.filter((s) => allowedEventIds.has(s.eventId || ''));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    eventId: scopedEvents[0]?.id || '',
    nameAr: '',
    nameEn: '',
    roleAr: '',
    roleEn: '',
    organizationAr: '',
    organizationEn: '',
    topicAr: '',
    topicEn: '',
    bioAr: '',
    bioEn: '',
    photoUrl: '',
  });

  useEffect(() => {
    setForm((prev) => {
      const ids = scopedEvents.map((e) => e.id);
      if (ids.length === 0) return prev.eventId ? { ...prev, eventId: '' } : prev;
      return ids.includes(prev.eventId) ? prev : { ...prev, eventId: ids[0] };
    });
  }, [scopedEvents]);

  const resetForm = (eventIdOverride?: string) => {
    setEditingId(null);
    setForm((prev) => ({
      eventId: eventIdOverride ?? prev.eventId ?? scopedEvents[0]?.id ?? '',
      nameAr: '',
      nameEn: '',
      roleAr: '',
      roleEn: '',
      organizationAr: '',
      organizationEn: '',
      topicAr: '',
      topicEn: '',
      bioAr: '',
      bioEn: '',
      photoUrl: '',
    }));
  };

  const openEdit = (s: EventSpeaker) => {
    setEditingId(s.id || null);
    setForm({
      eventId: s.eventId || scopedEvents[0]?.id || '',
      nameAr: s.nameAr || '',
      nameEn: s.nameEn || '',
      roleAr: s.roleAr || '',
      roleEn: s.roleEn || '',
      organizationAr: s.organizationAr || '',
      organizationEn: s.organizationEn || '',
      topicAr: s.topicAr || '',
      topicEn: s.topicEn || '',
      bioAr: s.bioAr || '',
      bioEn: s.bioEn || '',
      photoUrl: s.photoUrl || '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.eventId) {
      notify(lang === 'ar' ? 'اختر فعالية مرتبطة بالمتحدث' : 'Select a parent event');
      return;
    }
    try {
      await saveCmsSpeakerApi({ ...form, id: editingId || undefined }, staffToken);
      const keepEvent = form.eventId;
      resetForm(keepEvent);
      await onRefresh();
      notify(
        lang === 'ar'
          ? editingId
            ? 'تم تحديث المتحدث'
            : 'تم حفظ المتحدث'
          : editingId
            ? 'Speaker updated'
            : 'Speaker added',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save speaker');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-[#071426]">
        {lang === 'ar' ? 'إدارة المتحدثين في الفعاليات والمؤتمرات' : 'Event & Conference Speakers'}
      </h2>

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {editingId && (
          <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
            <span>{lang === 'ar' ? 'جارٍ تعديل متحدث موجود' : 'Editing an existing speaker'}</span>
            <button type="button" onClick={() => resetForm()} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
              <X className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select value={form.eventId} onChange={(e) => setForm({ ...form, eventId: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
            {scopedEvents.length === 0 && (
              <option value="">{lang === 'ar' ? 'لا توجد فعاليات متاحة' : 'No events available'}</option>
            )}
            {scopedEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {lang === 'ar' ? ev.titleAr : ev.titleEn}
              </option>
            ))}
          </select>
          <input required dir="rtl" placeholder="اسم المتحدث (AR) *" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required placeholder="Speaker Name (EN) *" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required dir="rtl" placeholder="الصفة المهنية (AR) *" value={form.roleAr} onChange={(e) => setForm({ ...form, roleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required placeholder="Role / Title (EN) *" value={form.roleEn} onChange={(e) => setForm({ ...form, roleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input dir="rtl" placeholder="الجهة / المؤسسة (AR)" value={form.organizationAr} onChange={(e) => setForm({ ...form, organizationAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input placeholder="Organization (EN)" value={form.organizationEn} onChange={(e) => setForm({ ...form, organizationEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input dir="rtl" placeholder="عنوان الورقة / الكلمة (AR)" value={form.topicAr} onChange={(e) => setForm({ ...form, topicAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input placeholder="Topic / Paper (EN)" value={form.topicEn} onChange={(e) => setForm({ ...form, topicEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input dir="ltr" placeholder="Photo URL" value={form.photoUrl} onChange={(e) => setForm({ ...form, photoUrl: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input dir="rtl" placeholder="نبذة (AR)" value={form.bioAr} onChange={(e) => setForm({ ...form, bioAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input placeholder="Bio (EN)" value={form.bioEn} onChange={(e) => setForm({ ...form, bioEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <button type="submit" className="inline-flex items-center gap-2 px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
          <Mic className="w-4 h-4" />
          <span>
            {editingId
              ? lang === 'ar'
                ? 'حفظ التعديلات'
                : 'Update Speaker'
              : lang === 'ar'
                ? 'إضافة متحدث'
                : 'Save Speaker'}
          </span>
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {scopedSpeakers.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{lang === 'ar' ? 'لا يوجد متحدثون مسجلون حالياً.' : 'No speakers recorded yet.'}</p>
        ) : (
          scopedSpeakers.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold">{lang === 'ar' ? s.nameAr : s.nameEn}</p>
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? s.roleAr : s.roleEn} {s.topicAr || s.topicEn ? `· ${lang === 'ar' ? s.topicAr : s.topicEn}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(s)}
                  aria-label={`Edit ${s.nameEn}`}
                  className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (s.id) {
                      try {
                        await deleteCmsSpeakerApi(s.id, staffToken);
                        if (editingId === s.id) resetForm();
                        await onRefresh();
                        notify(lang === 'ar' ? 'تم حذف المتحدث' : 'Speaker deleted');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to delete speaker');
                      }
                    }
                  }}
                  aria-label={`Delete ${s.nameEn}`}
                  className="p-2 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminSponsorsManager({
  sponsors,
  partners,
  events,
  onRefresh,
  notify,
  mode = 'both',
}: {
  sponsors: EventSponsor[];
  partners: PartnerOrg[];
  events: CorporateEvent[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
  mode?: 'both' | 'sponsors' | 'partners';
}) {
  const { lang, staffToken, activeActor } = useApp();
  const scopedEvents = useMemo(
    () =>
      events.filter((ev) => isTrackAllowed(activeActor?.role, ev.section || 'micro_land_conferences')),
    [events, activeActor?.role],
  );
  const allowedEventIds = useMemo(() => new Set(scopedEvents.map((e) => e.id)), [scopedEvents]);
  const scopedSponsors = sponsors.filter((s) => allowedEventIds.has(s.eventId || ''));
  const showSponsors = mode !== 'partners';
  const showPartners = mode !== 'sponsors';
  const [editingSpId, setEditingSpId] = useState<string | null>(null);
  const [spForm, setSpForm] = useState({
    eventId: scopedEvents[0]?.id || '',
    nameAr: '',
    nameEn: '',
    tierAr: 'شريك استراتيجي',
    tierEn: 'Strategic Partner',
    websiteUrl: '',
    logoUrl: '',
  });
  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [orgForm, setOrgForm] = useState({
    nameAr: '',
    nameEn: '',
    partnershipTypeAr: 'شريك تقني',
    partnershipTypeEn: 'Strategic Technology Partner',
    descriptionAr: '',
    descriptionEn: '',
    logoText: '',
    websiteUrl: '',
    isActive: true,
  });

  useEffect(() => {
    setSpForm((prev) => {
      const ids = scopedEvents.map((e) => e.id);
      if (ids.length === 0) return prev.eventId ? { ...prev, eventId: '' } : prev;
      return ids.includes(prev.eventId) ? prev : { ...prev, eventId: ids[0] };
    });
  }, [scopedEvents]);

  const resetSponsorForm = (eventIdOverride?: string) => {
    setEditingSpId(null);
    setSpForm((prev) => ({
      eventId: eventIdOverride ?? prev.eventId ?? scopedEvents[0]?.id ?? '',
      nameAr: '',
      nameEn: '',
      tierAr: 'شريك استراتيجي',
      tierEn: 'Strategic Partner',
      websiteUrl: '',
      logoUrl: '',
    }));
  };

  const openEditSponsor = (sp: EventSponsor) => {
    setEditingSpId(sp.id || null);
    setSpForm({
      eventId: sp.eventId || scopedEvents[0]?.id || '',
      nameAr: sp.nameAr || '',
      nameEn: sp.nameEn || '',
      tierAr: sp.tierAr || '',
      tierEn: sp.tierEn || '',
      websiteUrl: sp.websiteUrl || '',
      logoUrl: sp.logoUrl || '',
    });
  };

  const resetPartnerForm = () => {
    setEditingPartnerId(null);
    setOrgForm({
      nameAr: '',
      nameEn: '',
      partnershipTypeAr: 'شريك تقني',
      partnershipTypeEn: 'Strategic Technology Partner',
      descriptionAr: '',
      descriptionEn: '',
      logoText: '',
      websiteUrl: '',
      isActive: true,
    });
  };

  const openEditPartner = (p: PartnerOrg) => {
    setEditingPartnerId(p.id);
    setOrgForm({
      nameAr: p.nameAr || '',
      nameEn: p.nameEn || '',
      partnershipTypeAr: p.partnershipTypeAr || '',
      partnershipTypeEn: p.partnershipTypeEn || '',
      descriptionAr: p.descriptionAr || '',
      descriptionEn: p.descriptionEn || '',
      logoText: p.logoText || '',
      websiteUrl: p.websiteUrl || '',
      isActive: p.isActive ?? true,
    });
  };

  return (
    <div className="space-y-8">
      {showSponsors && (
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-[#071426]">{lang === 'ar' ? 'إدارة الرعاة المرتبطين بالفعاليات' : 'Event Sponsors & Exhibitors'}</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!spForm.eventId) {
                notify(
                  lang === 'ar'
                    ? 'أضف فعالية أولاً في مسارك قبل إضافة الرعاة.'
                    : 'Add an event in your track before adding sponsors.',
                );
                return;
              }
              try {
                await saveCmsSponsorApi({ ...spForm, id: editingSpId || undefined }, staffToken);
                const keepEvent = spForm.eventId;
                resetSponsorForm(keepEvent);
                await onRefresh();
                notify(
                  lang === 'ar'
                    ? editingSpId
                      ? 'تم تحديث الراعي'
                      : 'تم إضافة الراعي'
                    : editingSpId
                      ? 'Sponsor updated'
                      : 'Sponsor added',
                );
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Unable to save sponsor');
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            {editingSpId && (
              <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
                <span>{lang === 'ar' ? 'جارٍ تعديل راعٍ موجود' : 'Editing an existing sponsor'}</span>
                <button type="button" onClick={() => resetSponsorForm()} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <select value={spForm.eventId} onChange={(e) => setSpForm({ ...spForm, eventId: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                {scopedEvents.length === 0 && (
                  <option value="">{lang === 'ar' ? 'لا توجد فعاليات متاحة' : 'No events available'}</option>
                )}
                {scopedEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>{lang === 'ar' ? ev.titleAr : ev.titleEn}</option>
                ))}
              </select>
              <input required dir="rtl" placeholder="اسم الراعي (AR) *" value={spForm.nameAr} onChange={(e) => setSpForm({ ...spForm, nameAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required placeholder="Sponsor Name (EN) *" value={spForm.nameEn} onChange={(e) => setSpForm({ ...spForm, nameEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="rtl" placeholder="فئة الرعاية (AR)" value={spForm.tierAr} onChange={(e) => setSpForm({ ...spForm, tierAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input placeholder="Sponsor Tier (EN)" value={spForm.tierEn} onChange={(e) => setSpForm({ ...spForm, tierEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="ltr" placeholder="Website URL" value={spForm.websiteUrl} onChange={(e) => setSpForm({ ...spForm, websiteUrl: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="ltr" placeholder="Logo URL" value={spForm.logoUrl} onChange={(e) => setSpForm({ ...spForm, logoUrl: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
              {editingSpId
                ? lang === 'ar'
                  ? 'حفظ التعديلات'
                  : 'Update Event Sponsor'
                : lang === 'ar'
                  ? 'إضافة راعٍ للفعالية'
                  : 'Add Event Sponsor'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {scopedSponsors.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">{lang === 'ar' ? 'لا يوجد رعاة مسجلون حالياً.' : 'No sponsors added yet.'}</p>
            ) : (
              scopedSponsors.map((sp) => (
                <div key={sp.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold">{lang === 'ar' ? sp.nameAr : sp.nameEn}</p>
                    <p className="text-xs text-slate-500">{lang === 'ar' ? sp.tierAr : sp.tierEn}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSponsor(sp)}
                      aria-label={`Edit ${sp.nameEn}`}
                      className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (sp.id) {
                          try {
                            await deleteCmsSponsorApi(sp.id, staffToken);
                            if (editingSpId === sp.id) resetSponsorForm();
                            await onRefresh();
                            notify(lang === 'ar' ? 'تم حذف الراعي' : 'Sponsor deleted');
                          } catch (err) {
                            notify(err instanceof Error ? err.message : 'Unable to delete sponsor');
                          }
                        }
                      }}
                      aria-label={`Delete ${sp.nameEn}`}
                      className="p-2 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Strategic Partners Directory */}
      {showPartners && (
        <div className="space-y-4">
          <h3 className="text-base font-bold text-[#071426]">{lang === 'ar' ? 'سجل الشركاء المؤسسيين العام' : 'Corporate Partners Directory'}</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const base = editingPartnerId
                  ? partners.find((p) => p.id === editingPartnerId) || null
                  : null;
                const entry: PartnerOrg = {
                  ...(base || {}),
                  id: base?.id || `prt-${Date.now()}`,
                  nameEn: orgForm.nameEn.trim(),
                  nameAr: orgForm.nameAr.trim(),
                  descriptionEn: orgForm.descriptionEn.trim() || orgForm.partnershipTypeEn.trim(),
                  descriptionAr: orgForm.descriptionAr.trim() || orgForm.partnershipTypeAr.trim(),
                  partnershipTypeEn: orgForm.partnershipTypeEn.trim(),
                  partnershipTypeAr: orgForm.partnershipTypeAr.trim(),
                  websiteUrl: orgForm.websiteUrl.trim() || undefined,
                  logoText: orgForm.logoText.trim() || orgForm.nameEn.trim().toUpperCase().slice(0, 14),
                  isActive: orgForm.isActive,
                  displayOrder: base?.displayOrder ?? partners.length + 1,
                };
                const nextPartners: PartnerOrg[] = base
                  ? partners.map((p) => (p.id === entry.id ? entry : p))
                  : [...partners, entry];
                await saveCmsBlobApi('partners', nextPartners, staffToken);
                resetPartnerForm();
                await onRefresh();
                notify(
                  lang === 'ar'
                    ? editingPartnerId
                      ? 'تم تحديث الشريك المؤسسي'
                      : 'تمت إضافة الشريك المؤسسي'
                    : editingPartnerId
                      ? 'Partner updated'
                      : 'Partner added',
                );
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Unable to save partner');
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            {editingPartnerId && (
              <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
                <span>{lang === 'ar' ? 'جارٍ تعديل شريك مؤسسي' : 'Editing an existing partner'}</span>
                <button type="button" onClick={resetPartnerForm} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input required dir="rtl" placeholder="اسم الشريك (AR)" value={orgForm.nameAr} onChange={(e) => setOrgForm({ ...orgForm, nameAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required placeholder="Partner Name (EN)" value={orgForm.nameEn} onChange={(e) => setOrgForm({ ...orgForm, nameEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input placeholder="Wordmark Code" value={orgForm.logoText} onChange={(e) => setOrgForm({ ...orgForm, logoText: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="rtl" placeholder="نوع الشراكة (AR)" value={orgForm.partnershipTypeAr} onChange={(e) => setOrgForm({ ...orgForm, partnershipTypeAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input placeholder="Partnership Type (EN)" value={orgForm.partnershipTypeEn} onChange={(e) => setOrgForm({ ...orgForm, partnershipTypeEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="ltr" placeholder="Website URL" value={orgForm.websiteUrl} onChange={(e) => setOrgForm({ ...orgForm, websiteUrl: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="rtl" placeholder="وصف الشريك (AR)" value={orgForm.descriptionAr} onChange={(e) => setOrgForm({ ...orgForm, descriptionAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm md:col-span-2" />
              <input placeholder="Partner Description (EN)" value={orgForm.descriptionEn} onChange={(e) => setOrgForm({ ...orgForm, descriptionEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
                <input type="checkbox" checked={orgForm.isActive} onChange={(e) => setOrgForm({ ...orgForm, isActive: e.target.checked })} />
                {lang === 'ar' ? 'شريك نشط' : 'Active partner'}
              </label>
              <button type="submit" className="px-5 py-2 bg-[#102C50] text-white text-xs font-semibold rounded-lg cursor-pointer">
                {editingPartnerId
                  ? lang === 'ar'
                    ? 'حفظ التعديلات'
                    : 'Update Partner'
                  : lang === 'ar'
                    ? 'حفظ الشريك'
                    : 'Save Partner'}
              </button>
            </div>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {partners.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">{lang === 'ar' ? 'لا يوجد شركاء مؤسسيون مسجلون حالياً.' : 'No corporate partners added yet.'}</p>
            ) : (
              partners.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold">{lang === 'ar' ? p.nameAr : p.nameEn}</p>
                    <p className="text-xs text-slate-500">{lang === 'ar' ? p.partnershipTypeAr : p.partnershipTypeEn}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditPartner(p)}
                      aria-label={`Edit ${p.nameEn}`}
                      className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const filtered = partners.filter((x) => x.id !== p.id);
                          await saveCmsBlobApi('partners', filtered, staffToken);
                          if (editingPartnerId === p.id) resetPartnerForm();
                          await onRefresh();
                          notify(lang === 'ar' ? 'تم حذف الشريك' : 'Partner removed');
                        } catch (err) {
                          notify(err instanceof Error ? err.message : 'Unable to remove partner');
                        }
                      }}
                      aria-label={`Delete ${p.nameEn}`}
                      className="p-2 text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminProjectsManager({
  projects,
  onRefresh,
  notify,
}: {
  projects: CorporateProject[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken } = useApp();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    titleEn: '',
    titleAr: '',
    descriptionEn: '',
    descriptionAr: '',
    domainEn: 'Training & Capacity Building',
    domainAr: 'التدريب وبناء القدرات',
    coverImage: '/media/official/training_launch_koorasudan.jpg',
    startDate: '2026-01-15',
    status: 'Active' as ProjectStatus,
    outcomesEn: '',
    outcomesAr: '',
    featured: true,
  });

  const resetForm = () => {
    setEditingId(null);
    setForm({
      titleEn: '',
      titleAr: '',
      descriptionEn: '',
      descriptionAr: '',
      domainEn: 'Training & Capacity Building',
      domainAr: 'التدريب وبناء القدرات',
      coverImage: '/media/official/training_launch_koorasudan.jpg',
      startDate: '2026-01-15',
      status: 'Active',
      outcomesEn: '',
      outcomesAr: '',
      featured: true,
    });
  };

  const openEdit = (p: CorporateProject) => {
    setEditingId(p.id);
    setForm({
      titleEn: p.titleEn || '',
      titleAr: p.titleAr || '',
      descriptionEn: p.descriptionEn || '',
      descriptionAr: p.descriptionAr || '',
      domainEn: p.domainEn || '',
      domainAr: p.domainAr || '',
      coverImage: p.coverImage || '',
      startDate: p.startDate || '2026-01-15',
      status: p.status || 'Active',
      outcomesEn: p.outcomesEn || '',
      outcomesAr: p.outcomesAr || '',
      featured: Boolean(p.featured),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const base = editingId ? projects.find((p) => p.id === editingId) || null : null;
      const project: CorporateProject = {
        ...(base || {}),
        id: base?.id || `prj-${Date.now()}`,
        slug: base?.slug || createSlug(form.titleEn, 'project'),
        titleEn: form.titleEn.trim(),
        titleAr: form.titleAr.trim(),
        descriptionEn: form.descriptionEn.trim(),
        descriptionAr: form.descriptionAr.trim(),
        domainEn: form.domainEn.trim(),
        domainAr: form.domainAr.trim(),
        coverImage: form.coverImage.trim(),
        startDate: form.startDate,
        status: form.status,
        outcomesEn: form.outcomesEn.trim(),
        outcomesAr: form.outcomesAr.trim(),
        featured: form.featured,
      };
      const nextProjects: CorporateProject[] = base
        ? projects.map((p) => (p.id === project.id ? project : p))
        : [project, ...projects];
      await saveCmsBlobApi('projects', nextProjects, staffToken);
      resetForm();
      setShowForm(false);
      await onRefresh();
      notify(
        lang === 'ar'
          ? editingId
            ? 'تم تحديث المشروع'
            : 'تمت إضافة المشروع'
          : editingId
            ? 'Project updated'
            : 'Project added',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save project');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{lang === 'ar' ? 'إدارة المشروعات والمبادرات' : 'Projects Management'}</h2>
        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm();
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'ar' ? 'مشروع جديد' : 'Add Project'}</span>
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          {editingId && (
            <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
              <span>{lang === 'ar' ? 'جارٍ تعديل مشروع موجود' : 'Editing an existing project'}</span>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(false);
                }}
                className="inline-flex items-center gap-1 font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input required placeholder="Project Title (EN)" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input required dir="rtl" placeholder="اسم المشروع (AR)" value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <textarea required rows={3} placeholder="Description (EN)" value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <textarea required dir="rtl" rows={3} placeholder="الوصف (AR)" value={form.descriptionAr} onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input placeholder="Domain (EN)" value={form.domainEn} onChange={(e) => setForm({ ...form, domainEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input dir="rtl" placeholder="المجال (AR)" value={form.domainAr} onChange={(e) => setForm({ ...form, domainAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input dir="ltr" placeholder="Cover Image URL" value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <textarea rows={2} placeholder="Outcomes (EN)" value={form.outcomesEn} onChange={(e) => setForm({ ...form, outcomesEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <textarea rows={2} dir="rtl" placeholder="المخرجات (AR)" value={form.outcomesAr} onChange={(e) => setForm({ ...form, outcomesAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              <option value="Active">Active</option>
              <option value="Completed">Completed</option>
              <option value="Planned">Planned</option>
            </select>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
              <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
              {lang === 'ar' ? 'مشروع مميز' : 'Featured project'}
            </label>
            <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
              {editingId
                ? lang === 'ar'
                  ? 'حفظ التعديلات'
                  : 'Update Project'
                : lang === 'ar'
                  ? 'حفظ المشروع'
                  : 'Save Project'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {projects.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{lang === 'ar' ? 'لا توجد مشروعات مسجلة حالياً.' : 'No projects yet.'}</p>
        ) : (
          projects.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold">{lang === 'ar' ? p.titleAr : p.titleEn}</p>
                <p className="text-xs text-slate-500">
                  {p.status} · {lang === 'ar' ? p.domainAr : p.domainEn}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  aria-label={`Edit ${p.titleEn}`}
                  className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await saveCmsBlobApi('projects', projects.filter((x) => x.id !== p.id), staffToken);
                      if (editingId === p.id) {
                        resetForm();
                        setShowForm(false);
                      }
                      await onRefresh();
                      notify(lang === 'ar' ? 'تم حذف المشروع' : 'Project removed');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to remove project');
                    }
                  }}
                  aria-label={`Delete ${p.titleEn}`}
                  className="p-2 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminDomainsManager({
  domains,
  onRefresh,
  notify,
}: {
  domains: DomainItem[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken } = useApp();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');

  const reset = () => {
    setEditingId(null);
    setTitleEn('');
    setTitleAr('');
    setDescriptionEn('');
    setDescriptionAr('');
  };

  const openEdit = (d: DomainItem) => {
    setEditingId(d.id);
    setTitleEn(d.titleEn);
    setTitleAr(d.titleAr);
    setDescriptionEn(d.descriptionEn);
    setDescriptionAr(d.descriptionAr);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const base = editingId ? domains.find((d) => d.id === editingId) || null : null;
      const item: DomainItem = {
        ...(base || {}),
        id: base?.id || `dom-${Date.now()}`,
        slug: base?.slug || createSlug(titleEn, 'domain'),
        titleEn: titleEn.trim(),
        titleAr: titleAr.trim(),
        descriptionEn: descriptionEn.trim(),
        descriptionAr: descriptionAr.trim(),
        iconName: base?.iconName || 'Cpu',
        displayOrder: base?.displayOrder ?? domains.length + 1,
        isActive: base?.isActive ?? true,
      };
      const next: DomainItem[] = base
        ? domains.map((d) => (d.id === item.id ? item : d))
        : [...domains, item];
      await saveCmsBlobApi('domains', next, staffToken);
      reset();
      await onRefresh();
      notify(
        lang === 'ar'
          ? editingId
            ? 'تم تحديث مجال العمل'
            : 'تمت إضافة مجال العمل'
          : editingId
            ? 'Domain updated'
            : 'Domain added',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save domain');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold">{lang === 'ar' ? 'إدارة مجالات العمل' : 'Work Domains Management'}</h2>
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        {editingId && (
          <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
            <span>{lang === 'ar' ? 'جارٍ تعديل مجال عمل' : 'Editing an existing domain'}</span>
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 font-semibold cursor-pointer">
              <X className="w-3.5 h-3.5" />
              {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
            </button>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input required placeholder="Domain Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required dir="rtl" placeholder="اسم المجال (AR)" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required placeholder="Description (EN)" value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required dir="rtl" placeholder="الوصف (AR)" value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
          {editingId
            ? lang === 'ar'
              ? 'حفظ التعديلات'
              : 'Update Domain'
            : lang === 'ar'
              ? 'إضافة مجال عمل'
              : 'Add Domain'}
        </button>
      </form>
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {domains.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{lang === 'ar' ? 'لا توجد مجالات عمل مسجلة حالياً.' : 'No domains yet.'}</p>
        ) : (
          domains.map((d) => (
            <div key={d.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold">{lang === 'ar' ? d.titleAr : d.titleEn}</p>
                <p className="text-xs text-slate-500 line-clamp-1">{lang === 'ar' ? d.descriptionAr : d.descriptionEn}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(d)}
                  aria-label={`Edit ${d.titleEn}`}
                  className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await saveCmsBlobApi('domains', domains.filter((x) => x.id !== d.id), staffToken);
                      if (editingId === d.id) reset();
                      await onRefresh();
                      notify(lang === 'ar' ? 'تم حذف مجال العمل' : 'Domain removed');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to remove domain');
                    }
                  }}
                  aria-label={`Delete ${d.titleEn}`}
                  className="p-2 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
