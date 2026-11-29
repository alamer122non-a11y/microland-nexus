import React, { useState } from 'react';
import { FileText, Mic, Plus, Trash2, Upload } from 'lucide-react';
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
  canAccessTrack,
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
  const availableTracks = PORTAL_SECTIONS.filter((s) => allowedTracks.length === 0 || allowedTracks.includes(s.id));
  const [section, setSection] = useState<PortalSection>(() => getDefaultTrackForRole(activeActor?.role));
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [category, setCategory] = useState('Conferences');
  const [eventId, setEventId] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'pdf'>('image');
  const [url, setUrl] = useState('');
  const scopedMedia = isSuperAdminRole(activeActor?.role)
    ? media
    : media.filter((m) => canAccessTrack(activeActor?.role, m.section || 'micro_land_group'));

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
          eventId: eventId || undefined,
          section,
          titleEn: titleEn.trim(),
          titleAr: titleAr.trim(),
          captionEn: titleEn.trim(),
          captionAr: titleAr.trim(),
          mediaType,
          category,
          url: url.trim(),
          isPrimary: false,
        },
        staffToken,
      );
      setTitleEn('');
      setTitleAr('');
      setUrl('');
      await onRefresh();
      notify(lang === 'ar' ? 'تم حفظ العنصر في مكتبة الوسائط' : 'Media asset saved');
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
              {events.map((ev) => (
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
        </div>
        <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
          {lang === 'ar' ? 'حفظ في المكتبة' : 'Add to Media Gallery'}
        </button>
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
            <button
              type="button"
              onClick={async () => {
                try {
                  await deleteCmsMediaApi(m.id, staffToken);
                  await onRefresh();
                  notify(lang === 'ar' ? 'تم حذف الملف' : 'Media deleted');
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Delete error');
                }
              }}
              aria-label={`Delete ${m.titleEn}`}
              className="p-2 text-rose-600 cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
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
  const { lang, staffToken } = useApp();
  const [form, setForm] = useState({
    eventId: events[0]?.id || '',
    nameAr: '',
    nameEn: '',
    roleAr: '',
    roleEn: '',
    organizationAr: '',
    organizationEn: '',
    topicAr: '',
    topicEn: '',
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.eventId) {
      notify(lang === 'ar' ? 'اختر فعالية مرتبطة بالمتحدث' : 'Select a parent event');
      return;
    }
    try {
      await saveCmsSpeakerApi(form, staffToken);
      setForm((p) => ({ ...p, nameAr: '', nameEn: '', roleAr: '', roleEn: '', organizationAr: '', organizationEn: '', topicAr: '', topicEn: '' }));
      await onRefresh();
      notify(lang === 'ar' ? 'تم حفظ المتحدث' : 'Speaker added');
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
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select value={form.eventId} onChange={(e) => setForm({ ...form, eventId: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {lang === 'ar' ? ev.titleAr : ev.titleEn}
              </option>
            ))}
          </select>
          <input required dir="rtl" placeholder="اسم المتحدث (AR) *" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required placeholder="Speaker Name (EN) *" value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required dir="rtl" placeholder="الصفة المهنية (AR) *" value={form.roleAr} onChange={(e) => setForm({ ...form, roleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required placeholder="Role / Title (EN) *" value={form.roleEn} onChange={(e) => setForm({ ...form, roleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input dir="rtl" placeholder="عنوان الورقة / الكلمة (AR)" value={form.topicAr} onChange={(e) => setForm({ ...form, topicAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <button type="submit" className="inline-flex items-center gap-2 px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
          <Mic className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إضافة متحدث' : 'Save Speaker'}</span>
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {speakers.length === 0 ? (
          <p className="p-6 text-sm text-slate-500">{lang === 'ar' ? 'لا يوجد متحدثون مسجلون حالياً.' : 'No speakers recorded yet.'}</p>
        ) : (
          speakers.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold">{lang === 'ar' ? s.nameAr : s.nameEn}</p>
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? s.roleAr : s.roleEn} {s.topicAr || s.topicEn ? `· ${lang === 'ar' ? s.topicAr : s.topicEn}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (s.id) {
                    try {
                      await deleteCmsSpeakerApi(s.id, staffToken);
                      await onRefresh();
                      notify(lang === 'ar' ? 'تم حذف المتحدث' : 'Speaker deleted');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to delete speaker');
                    }
                  }
                }}
                className="p-2 text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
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
}: {
  sponsors: EventSponsor[];
  partners: PartnerOrg[];
  events: CorporateEvent[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken } = useApp();
  const [spForm, setSpForm] = useState({ eventId: events[0]?.id || '', nameAr: '', nameEn: '', tierAr: 'شريك استراتيجي', tierEn: 'Strategic Partner', websiteUrl: '' });
  const [orgForm, setOrgForm] = useState({ nameAr: '', nameEn: '', partnershipTypeAr: 'شريك تقني', partnershipTypeEn: 'Strategic Technology Partner', logoText: '' });

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h2 className="text-lg font-bold text-[#071426]">{lang === 'ar' ? 'إدارة الرعاة المرتبطين بالفعاليات' : 'Event Sponsors & Exhibitors'}</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!spForm.eventId) return;
            try {
              await saveCmsSponsorApi(spForm, staffToken);
              setSpForm((p) => ({ ...p, nameAr: '', nameEn: '', websiteUrl: '' }));
              await onRefresh();
              notify(lang === 'ar' ? 'تم إضافة الراعي' : 'Sponsor added');
            } catch (err) {
              notify(err instanceof Error ? err.message : 'Unable to save sponsor');
            }
          }}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <select value={spForm.eventId} onChange={(e) => setSpForm({ ...spForm, eventId: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{lang === 'ar' ? ev.titleAr : ev.titleEn}</option>
              ))}
            </select>
            <input required dir="rtl" placeholder="اسم الراعي (AR) *" value={spForm.nameAr} onChange={(e) => setSpForm({ ...spForm, nameAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input required placeholder="Sponsor Name (EN) *" value={spForm.nameEn} onChange={(e) => setSpForm({ ...spForm, nameEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input dir="rtl" placeholder="فئة الرعاية (AR)" value={spForm.tierAr} onChange={(e) => setSpForm({ ...spForm, tierAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </div>
          <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
            {lang === 'ar' ? 'إضافة راعٍ للفعالية' : 'Add Event Sponsor'}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {sponsors.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">{lang === 'ar' ? 'لا يوجد رعاة مسجلون حالياً.' : 'No sponsors added yet.'}</p>
          ) : (
            sponsors.map((sp) => (
              <div key={sp.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold">{lang === 'ar' ? sp.nameAr : sp.nameEn}</p>
                  <p className="text-xs text-slate-500">{lang === 'ar' ? sp.tierAr : sp.tierEn}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (sp.id) {
                      try {
                        await deleteCmsSponsorApi(sp.id, staffToken);
                        await onRefresh();
                        notify(lang === 'ar' ? 'تم حذف الراعي' : 'Sponsor deleted');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to delete sponsor');
                      }
                    }
                  }}
                  className="p-2 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Strategic Partners Directory */}
      <div className="space-y-4">
        <h3 className="text-base font-bold text-[#071426]">{lang === 'ar' ? 'سجل الشركاء المؤسسيين العام' : 'Corporate Partners Directory'}</h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const nextPartners: PartnerOrg[] = [
                ...partners,
                {
                  id: `prt-${Date.now()}`,
                  nameEn: orgForm.nameEn,
                  nameAr: orgForm.nameAr,
                  descriptionEn: orgForm.partnershipTypeEn,
                  descriptionAr: orgForm.partnershipTypeAr,
                  partnershipTypeEn: orgForm.partnershipTypeEn,
                  partnershipTypeAr: orgForm.partnershipTypeAr,
                  logoText: orgForm.logoText || orgForm.nameEn.toUpperCase().slice(0, 14),
                  isActive: true,
                  displayOrder: partners.length + 1,
                },
              ];
              await saveCmsBlobApi('partners', nextPartners, staffToken);
              setOrgForm({ nameAr: '', nameEn: '', partnershipTypeAr: 'شريك تقني', partnershipTypeEn: 'Strategic Technology Partner', logoText: '' });
              await onRefresh();
              notify(lang === 'ar' ? 'تمت إضافة الشريك المؤسسي' : 'Partner added');
            } catch (err) {
              notify(err instanceof Error ? err.message : 'Unable to save partner');
            }
          }}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input required dir="rtl" placeholder="اسم الشريك (AR)" value={orgForm.nameAr} onChange={(e) => setOrgForm({ ...orgForm, nameAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input required placeholder="Partner Name (EN)" value={orgForm.nameEn} onChange={(e) => setOrgForm({ ...orgForm, nameEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input placeholder="Wordmark Code" value={orgForm.logoText} onChange={(e) => setOrgForm({ ...orgForm, logoText: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </div>
          <button type="submit" className="px-5 py-2 bg-[#102C50] text-white text-xs font-semibold rounded-lg cursor-pointer">
            {lang === 'ar' ? 'حفظ الشريك' : 'Save Partner'}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {partners.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold">{lang === 'ar' ? p.nameAr : p.nameEn}</p>
                <p className="text-xs text-slate-500">{lang === 'ar' ? p.partnershipTypeAr : p.partnershipTypeEn}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const filtered = partners.filter((x) => x.id !== p.id);
                    await saveCmsBlobApi('partners', filtered, staffToken);
                    await onRefresh();
                    notify('Partner removed');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Unable to remove partner');
                  }
                }}
                className="p-2 text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const nextProjects: CorporateProject[] = [
        {
          id: `prj-${Date.now()}`,
          slug: createSlug(form.titleEn, 'project'),
          ...form,
        },
        ...projects,
      ];
      await saveCmsBlobApi('projects', nextProjects, staffToken);
      await onRefresh();
      setShowForm(false);
      notify(lang === 'ar' ? 'تمت إضافة المشروع' : 'Project added');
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
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'ar' ? 'مشروع جديد' : 'Add Project'}</span>
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input required placeholder="Project Title (EN)" value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <input required dir="rtl" placeholder="اسم المشروع (AR)" value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <textarea required rows={3} placeholder="Description (EN)" value={form.descriptionEn} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            <textarea required dir="rtl" rows={3} placeholder="الوصف (AR)" value={form.descriptionAr} onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          </div>
          <div className="flex items-center gap-4">
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              <option value="Active">Active</option>
              <option value="Completed">Completed</option>
              <option value="Planned">Planned</option>
            </select>
            <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
              {lang === 'ar' ? 'حفظ المشروع' : 'Save Project'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {projects.map((p) => (
          <div key={p.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold">{lang === 'ar' ? p.titleAr : p.titleEn}</p>
              <p className="text-xs text-slate-500">
                {p.status} · {lang === 'ar' ? p.domainAr : p.domainEn}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await saveCmsBlobApi('projects', projects.filter((x) => x.id !== p.id), staffToken);
                  await onRefresh();
                  notify('Project removed');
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
        ))}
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
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const next: DomainItem[] = [
        ...domains,
        {
          id: `dom-${Date.now()}`,
          slug: createSlug(titleEn, 'domain'),
          titleEn,
          titleAr,
          descriptionEn,
          descriptionAr,
          iconName: 'Cpu',
          displayOrder: domains.length + 1,
          isActive: true,
        },
      ];
      await saveCmsBlobApi('domains', next, staffToken);
      setTitleEn('');
      setTitleAr('');
      setDescriptionEn('');
      setDescriptionAr('');
      await onRefresh();
      notify(lang === 'ar' ? 'تمت إضافة مجال العمل' : 'Domain added');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save domain');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold">{lang === 'ar' ? 'إدارة مجالات العمل' : 'Work Domains Management'}</h2>
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input required placeholder="Domain Title (EN)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required dir="rtl" placeholder="اسم المجال (AR)" value={titleAr} onChange={(e) => setTitleAr(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required placeholder="Description (EN)" value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
          <input required dir="rtl" placeholder="الوصف (AR)" value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
          {lang === 'ar' ? 'إضافة مجال عمل' : 'Add Domain'}
        </button>
      </form>
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {domains.map((d) => (
          <div key={d.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold">{lang === 'ar' ? d.titleAr : d.titleEn}</p>
              <p className="text-xs text-slate-500 line-clamp-1">{lang === 'ar' ? d.descriptionAr : d.descriptionEn}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                try {
                  await saveCmsBlobApi('domains', domains.filter((x) => x.id !== d.id), staffToken);
                  await onRefresh();
                  notify('Domain removed');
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
        ))}
      </div>
    </div>
  );
}
