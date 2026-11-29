import React, { useState } from 'react';
import { Award, Plus, ShieldCheck, Trash2, Trophy } from 'lucide-react';
import {
  deleteCmsEsportsEntityApi,
  saveCmsEsportsEntityApi,
  saveCmsEsportsProfileApi,
} from '../../services/cmsApiService';
import type { EsportsEntityItem, EsportsEntityType, EsportsProfile, Language } from '../../types/nexus';

interface AdminEsportsManagerProps {
  lang: Language;
  staffToken: string | null;
  profile: EsportsProfile;
  entities: EsportsEntityItem[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

const ENTITY_TYPES: Array<{ value: EsportsEntityType; en: string; ar: string }> = [
  { value: 'board_member', en: 'Board of Directors Member', ar: 'عضو مجلس إدارة' },
  { value: 'tournament', en: 'Official Tournament', ar: 'بطولة رسمية' },
  { value: 'competition', en: 'Competition', ar: 'مسابقة' },
  { value: 'team', en: 'Team / Participant', ar: 'فريق / مشارك' },
  { value: 'participation', en: 'External Participation', ar: 'مشاركة خارجية' },
];

export function AdminEsportsManager({
  lang,
  staffToken,
  profile,
  entities,
  onRefresh,
  notify,
}: AdminEsportsManagerProps) {
  const [profileForm, setProfileForm] = useState<EsportsProfile>({ ...profile });
  const [savingProfile, setSavingProfile] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [entityType, setEntityType] = useState<EsportsEntityType>('tournament');
  const [titleEn, setTitleEn] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [subtitleEn, setSubtitleEn] = useState('');
  const [subtitleAr, setSubtitleAr] = useState('');
  const [period, setPeriod] = useState('');
  const [status, setStatus] = useState('Active');
  const [detailsEn, setDetailsEn] = useState('');
  const [detailsAr, setDetailsAr] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [savingEntity, setSavingEntity] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveCmsEsportsProfileApi(profileForm, staffToken);
      await onRefresh();
      notify(
        lang === 'ar'
          ? 'تم حفظ ملف أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية.'
          : 'MicroLand Academy & Club profile saved.',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save Academy & Club profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const resetEntityForm = () => {
    setEditingId(null);
    setEntityType('tournament');
    setTitleEn('');
    setTitleAr('');
    setSubtitleEn('');
    setSubtitleAr('');
    setPeriod('');
    setStatus('Active');
    setDetailsEn('');
    setDetailsAr('');
    setImageUrl('');
    setIsPublished(true);
  };

  const handleEditEntity = (item: EsportsEntityItem) => {
    setEditingId(item.id);
    setEntityType(item.entityType);
    setTitleEn(item.titleEn);
    setTitleAr(item.titleAr);
    setSubtitleEn(item.subtitleEn || '');
    setSubtitleAr(item.subtitleAr || '');
    setPeriod(item.period || '');
    setStatus(item.status || 'Active');
    setDetailsEn(item.detailsEn || '');
    setDetailsAr(item.detailsAr || '');
    setImageUrl(item.imageUrl || '');
    setIsPublished(item.isPublished !== false);
  };

  const handleSaveEntity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || !titleAr.trim()) {
      notify(lang === 'ar' ? 'العنوان بالعربية والإنجليزية مطلوب.' : 'Title in English and Arabic is required.');
      return;
    }
    setSavingEntity(true);
    try {
      await saveCmsEsportsEntityApi(
        {
          ...(editingId ? { id: editingId } : {}),
          entityType,
          titleEn: titleEn.trim(),
          titleAr: titleAr.trim(),
          subtitleEn: subtitleEn.trim(),
          subtitleAr: subtitleAr.trim(),
          period: period.trim(),
          status: status.trim() || 'Active',
          detailsEn: detailsEn.trim(),
          detailsAr: detailsAr.trim(),
          imageUrl: imageUrl.trim(),
          isPublished,
        },
        staffToken,
      );
      resetEntityForm();
      await onRefresh();
      notify(
        lang === 'ar'
          ? 'تم حفظ السجل في مسار أكاديمية ونادي مايكرولاند.'
          : 'Academy & Club record saved.',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save Academy & Club item.');
    } finally {
      setSavingEntity(false);
    }
  };

  const handleDeleteEntity = async (id: string) => {
    try {
      await deleteCmsEsportsEntityApi(id, staffToken);
      await onRefresh();
      notify(lang === 'ar' ? 'تم حذف السجل.' : 'Esports record deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete record.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-[#071426] text-white rounded-xl border border-[#D4AF37]/30 p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-bold text-[#D4AF37]">
            {lang === 'ar'
              ? 'إدارة مسار أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية — سياسة التوثيق الصارمة'
              : 'MicroLand Sports & Esports Academy & Club Governance — Strict Non-Fabrication Policy'}
          </p>
          <p className="text-slate-300">
            {lang === 'ar'
              ? 'يُرجى إدخال الأسماء الحقيقية المعتمدة فقط لرئيس وإدارة الأكاديمية والنادي ومجلس الإدارة والبطولات والفرق دون أي بيانات افتراضية.'
              : 'Publish only verified Academy & Club leadership details, Board members, tournaments, teams, and results.'}
          </p>
        </div>
      </div>

      {/* Academy & Club Profile Form */}
      <form onSubmit={handleSaveProfile} className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Award className="w-5 h-5 text-[#8A6A10]" />
          <h2 className="text-lg font-bold text-[#071426]">
            {lang === 'ar'
              ? 'ملف ورئاسة أكاديمية ونادي مايكرولاند للرياضة والرياضة الإلكترونية'
              : 'Academy & Club Leadership Profile'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Academy & Club Name (EN)</label>
            <input
              type="text"
              value={profileForm.federationNameEn}
              onChange={(e) => setProfileForm((p) => ({ ...p, federationNameEn: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">اسم الأكاديمية والنادي (عربي)</label>
            <input
              type="text"
              value={profileForm.federationNameAr}
              onChange={(e) => setProfileForm((p) => ({ ...p, federationNameAr: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Overview (EN)</label>
            <textarea
              rows={3}
              value={profileForm.overviewEn}
              onChange={(e) => setProfileForm((p) => ({ ...p, overviewEn: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">نبذة عن الأكاديمية والنادي (عربي)</label>
            <textarea
              rows={3}
              value={profileForm.overviewAr}
              onChange={(e) => setProfileForm((p) => ({ ...p, overviewAr: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">President / Director Name (EN)</label>
            <input
              type="text"
              value={profileForm.presidentNameEn}
              onChange={(e) => setProfileForm((p) => ({ ...p, presidentNameEn: e.target.value }))}
              placeholder="Leave blank if pending"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">اسم رئيس ومدير الأكاديمية والنادي (عربي)</label>
            <input
              type="text"
              value={profileForm.presidentNameAr}
              onChange={(e) => setProfileForm((p) => ({ ...p, presidentNameAr: e.target.value }))}
              placeholder="يُترك فارغاً إذا لم يُعتمد بعد"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Leadership Title (EN)</label>
            <input
              type="text"
              value={profileForm.presidentTitleEn}
              onChange={(e) => setProfileForm((p) => ({ ...p, presidentTitleEn: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">المسمى الوظيفي لرئيس الأكاديمية والنادي (عربي)</label>
            <input
              type="text"
              value={profileForm.presidentTitleAr}
              onChange={(e) => setProfileForm((p) => ({ ...p, presidentTitleAr: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Leadership Bio (EN)</label>
            <textarea
              rows={2}
              value={profileForm.presidentBioEn}
              onChange={(e) => setProfileForm((p) => ({ ...p, presidentBioEn: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">سيرة رئيس الأكاديمية والنادي (عربي)</label>
            <textarea
              rows={2}
              value={profileForm.presidentBioAr}
              onChange={(e) => setProfileForm((p) => ({ ...p, presidentBioAr: e.target.value }))}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="px-5 py-2.5 bg-[#D4AF37] text-[#071426] font-bold text-xs rounded-lg hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer"
        >
          {savingProfile
            ? lang === 'ar'
              ? 'جارٍ الحفظ...'
              : 'Saving...'
            : lang === 'ar'
              ? 'حفظ ملف الأكاديمية والنادي'
              : 'Save Academy & Club Profile'}
        </button>
      </form>

      {/* Entities CRUD (Board, Tournaments, Competitions, Teams, Participations) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSaveEntity} className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-base text-[#071426] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#8A6A10]" />
              <span>
                {editingId
                  ? lang === 'ar'
                    ? 'تعديل سجل الأكاديمية والنادي'
                    : 'Edit Academy & Club Record'
                  : lang === 'ar'
                    ? 'إضافة سجل جديد (مجلس إدارة / بطولة / مسابقة / فريق)'
                    : 'Add Academy & Club Record'}
              </span>
            </h3>
            {editingId && (
              <button type="button" onClick={resetEntityForm} className="text-xs text-slate-500 underline cursor-pointer">
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'التصنيف' : 'Entity Type'}</label>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value as EsportsEntityType)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              {ENTITY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {lang === 'ar' ? t.ar : t.en}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Title / Name (EN) *</label>
              <input
                type="text"
                required
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">الاسم / العنوان (عربي) *</label>
              <input
                type="text"
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Role / Subtitle (EN)</label>
              <input
                type="text"
                value={subtitleEn}
                onChange={(e) => setSubtitleEn(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">الدور / الوصف الفرعي (عربي)</label>
              <input
                type="text"
                value={subtitleAr}
                onChange={(e) => setSubtitleAr(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الفترة / السنة' : 'Period / Year'}</label>
              <input
                type="text"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                placeholder="2025"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{lang === 'ar' ? 'الحالة' : 'Status'}</label>
              <input
                type="text"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                placeholder="Upcoming / Active / Completed"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Details (EN)</label>
            <textarea
              rows={2}
              value={detailsEn}
              onChange={(e) => setDetailsEn(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">التفاصيل (عربي)</label>
            <textarea
              rows={2}
              value={detailsAr}
              onChange={(e) => setDetailsAr(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 accent-[#D4AF37]"
            />
            <span>{lang === 'ar' ? 'نشر في البوابة العامة (/academy)' : 'Published on /academy'}</span>
          </label>

          <button
            type="submit"
            disabled={savingEntity}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#071426] text-[#D4AF37] font-bold text-xs rounded-lg hover:bg-[#102C50] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {savingEntity
                ? lang === 'ar'
                  ? 'جارٍ الحفظ...'
                  : 'Saving...'
                : editingId
                  ? lang === 'ar'
                    ? 'تحديث السجل'
                    : 'Update Record'
                  : lang === 'ar'
                    ? 'إضافة السجل المعتمد'
                    : 'Add Verified Record'}
            </span>
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-bold text-base text-[#071426]">
            {lang === 'ar'
              ? `السجلات المسجلة (${entities.length})`
              : `Registered Academy & Club Records (${entities.length})`}
          </h3>
          {entities.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              {lang === 'ar'
                ? 'لا توجد سجلات مضافة بعد. استخدم النموذج لإضافة أعضاء مجلس إدارة أو بطولات أو فرق معتمدة.'
                : 'No records added yet. Use the form to add verified Board members, tournaments, teams, or participations.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {entities.map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[#071426] text-[#D4AF37] font-bold">
                        {item.entityType}
                      </span>
                      <span className="font-semibold text-[#8A6A10]">{item.status}</span>
                      {item.period && <span className="text-slate-400 font-mono-tabular">{item.period}</span>}
                    </div>
                    <p className="text-sm font-bold text-[#071426]">
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </p>
                    {(item.subtitleAr || item.subtitleEn) && (
                      <p className="text-xs text-slate-600">
                        {lang === 'ar' ? item.subtitleAr : item.subtitleEn}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditEntity(item)}
                      className="px-2.5 py-1 text-xs font-semibold border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      {lang === 'ar' ? 'تعديل' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteEntity(item.id)}
                      aria-label="Delete"
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
