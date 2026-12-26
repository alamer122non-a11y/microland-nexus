import React, { useState } from 'react';
import { Award, Newspaper, Pencil, Plus, Save, Trash2, UserCheck, Users, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { canAccessSection, normalizeRole } from '../../utils/nexusLogic';
import {
  deleteCmsAchievementApi,
  deleteCmsPressApi,
  deleteCmsTeamMemberApi,
  saveCmsAchievementApi,
  saveCmsLeadershipApi,
  saveCmsPressApi,
  saveCmsTeamMemberApi,
} from '../../services/cmsApiService';
import type {
  AchievementRecord,
  LeadershipBioSectionItem,
  LeadershipProfile,
  PressCoverageItem,
  TeamMember,
} from '../../types/nexus';

interface Props {
  profile: LeadershipProfile;
  achievements: AchievementRecord[];
  teamMembers: TeamMember[];
  pressCoverage: PressCoverageItem[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
  defaultSubTab?: 'profile' | 'achievements' | 'team' | 'press';
}

type BioListField = 'qualifications' | 'experiences' | 'initiatives' | 'conferences' | 'achievementsList' | 'mediaCoverage';

export function AdminLeadershipTeamManager({
  profile,
  achievements,
  teamMembers,
  pressCoverage,
  onRefresh,
  notify,
  defaultSubTab = 'profile',
}: Props) {
  const { lang, staffToken, activeActor } = useApp();
  const [subTab, setSubTab] = useState<'profile' | 'achievements' | 'team' | 'press'>(defaultSubTab);
  const [bioForm, setBioForm] = useState<LeadershipProfile>(profile);
  const [saving, setSaving] = useState(false);

  const [newBioTarget, setNewBioTarget] = useState<BioListField>('qualifications');
  const [newBioItem, setNewBioItem] = useState({ titleAr: '', titleEn: '', period: '', detailsAr: '', detailsEn: '' });
  const [editingBio, setEditingBio] = useState<{ target: BioListField; id: string } | null>(null);

  const [achForm, setAchForm] = useState({
    titleAr: '',
    titleEn: '',
    yearLabel: '2024',
    categoryAr: 'التدريب والتأهيل',
    categoryEn: 'Training & Capacity',
    metricValue: '',
    descriptionAr: '',
    descriptionEn: '',
    sourceNoteAr: '',
    sourceNoteEn: '',
  });
  const [editingAch, setEditingAch] = useState<AchievementRecord | null>(null);

  const [teamForm, setTeamForm] = useState({
    nameAr: '',
    nameEn: '',
    roleAr: '',
    roleEn: '',
    departmentAr: 'الإدارة التنفيذية والتدريب',
    departmentEn: 'Executive & Training',
    bioAr: '',
    bioEn: '',
  });
  const [editingTeam, setEditingTeam] = useState<TeamMember | null>(null);

  const [pressForm, setPressForm] = useState({
    titleAr: '',
    titleEn: '',
    outletAr: '',
    outletEn: '',
    publishedDate: new Date().toISOString().slice(0, 10),
    summaryAr: '',
    summaryEn: '',
    articleUrl: '',
  });
  const [editingPress, setEditingPress] = useState<PressCoverageItem | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCmsLeadershipApi(bioForm, staffToken);
      await onRefresh();
      notify(lang === 'ar' ? 'تم تحديث السيرة المهنية والملف القيادي' : 'Leadership profile updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const emptyBioItem = { titleAr: '', titleEn: '', period: '', detailsAr: '', detailsEn: '' };

  const handleSaveBioEntry = () => {
    if (!newBioItem.titleAr.trim() && !newBioItem.titleEn.trim()) return;
    const item: LeadershipBioSectionItem = {
      id: editingBio?.id || `bio-${Date.now()}`,
      titleAr: newBioItem.titleAr.trim() || newBioItem.titleEn.trim(),
      titleEn: newBioItem.titleEn.trim() || newBioItem.titleAr.trim(),
      period: newBioItem.period.trim(),
      detailsAr: newBioItem.detailsAr.trim(),
      detailsEn: newBioItem.detailsEn.trim(),
    };
    setBioForm((prev) => ({
      ...prev,
      [newBioTarget]: editingBio
        ? prev[newBioTarget].map((entry) => (entry.id === item.id ? item : entry))
        : [...prev[newBioTarget], item],
    }));
    setNewBioItem(emptyBioItem);
    setEditingBio(null);
  };

  const handleEditBioEntry = (target: BioListField, entry: LeadershipBioSectionItem) => {
    setNewBioTarget(target);
    setEditingBio({ target, id: entry.id });
    setNewBioItem({
      titleAr: entry.titleAr || '',
      titleEn: entry.titleEn || '',
      period: entry.period || '',
      detailsAr: entry.detailsAr || '',
      detailsEn: entry.detailsEn || '',
    });
  };

  const role = activeActor?.role;
  const canManageFullDirectory = canAccessSection(role, 'team');
  const canEditProfile =
    canManageFullDirectory ||
    canAccessSection(role, 'leadership') ||
    normalizeRole(role) === 'Editor';
  const tabs = [
    { id: 'profile' as const, en: 'Leadership & Bio (7 Sections)', ar: 'القيادة والسيرة المهنية (7 أقسام)', icon: UserCheck },
    { id: 'achievements' as const, en: 'Achievements', ar: 'الإنجازات الموثقة', icon: Award },
    { id: 'team' as const, en: 'Team Members', ar: 'أعضاء فريق مايكرولاند', icon: Users },
    { id: 'press' as const, en: 'Press Coverage', ar: 'التغطيات الصحفية', icon: Newspaper },
  ].filter((t) => (t.id === 'profile' ? canEditProfile : canManageFullDirectory));
  const effectiveSubTab = tabs.some((t) => t.id === subTab)
    ? subTab
    : (tabs[0]?.id ?? 'profile');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = effectiveSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                active ? 'bg-[#071426] text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{lang === 'ar' ? t.ar : t.en}</span>
            </button>
          );
        })}
      </div>

      {effectiveSubTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'إدارة صفحة القيادة والسيرة المهنية' : 'Leadership Profile & Bio Editor'}
              </h2>
              <p className="text-xs text-slate-500">
                {lang === 'ar' ? 'الالتزام الكامل بالحقائق الموثقة دون اختراع بيانات أو ألقاب غير مؤكدة' : 'Strict documented-facts governance for leadership biography'}
              </p>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? '...' : lang === 'ar' ? 'حفظ الملف القيادي' : 'Save Leadership Profile'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">الاسم الكامل (AR)</label>
              <input dir="rtl" value={bioForm.fullNameAr} onChange={(e) => setBioForm({ ...bioForm, fullNameAr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name (EN)</label>
              <input dir="ltr" value={bioForm.fullNameEn} onChange={(e) => setBioForm({ ...bioForm, fullNameEn: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">سنة تأسيس مركز مايكرولاند</label>
              <input value={bioForm.foundedYear} onChange={(e) => setBioForm({ ...bioForm, foundedYear: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">إحصائية الحوار الصحفي الموثقة (AR)</label>
              <input dir="rtl" value={bioForm.headlineStatAr} onChange={(e) => setBioForm({ ...bioForm, headlineStatAr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">النبذة التعريفية (AR)</label>
              <textarea dir="rtl" rows={4} value={bioForm.overviewAr} onChange={(e) => setBioForm({ ...bioForm, overviewAr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Overview Biography (EN)</label>
              <textarea dir="ltr" rows={4} value={bioForm.overviewEn} onChange={(e) => setBioForm({ ...bioForm, overviewEn: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
          </div>

          {/* Add Entry to Any of the 6 Sub-lists */}
          <div className="p-4 border border-slate-200 rounded-xl bg-[#F2F5F9]/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-bold text-[#102C50]">
                {editingBio
                  ? lang === 'ar'
                    ? 'تعديل عنصر في السيرة التفاعلية'
                    : 'Edit Interactive Biography Entry'
                  : lang === 'ar'
                    ? 'إضافة عنصر لأقسام السيرة التفاعلية'
                    : 'Append Interactive Biography Entry'}
              </p>
              <select
                value={newBioTarget}
                disabled={Boolean(editingBio)}
                onChange={(e) => setNewBioTarget(e.target.value as BioListField)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white disabled:opacity-60"
              >
                <option value="qualifications">{lang === 'ar' ? '2. المؤهلات العلمية' : '2. Qualifications'}</option>
                <option value="experiences">{lang === 'ar' ? '3. الخبرات المهنية' : '3. Experiences'}</option>
                <option value="initiatives">{lang === 'ar' ? '4. المبادرات والمشروعات' : '4. Initiatives'}</option>
                <option value="conferences">{lang === 'ar' ? '5. المؤتمرات والمشاركات' : '5. Conferences'}</option>
                <option value="achievementsList">{lang === 'ar' ? '6. الإنجازات' : '6. Achievements'}</option>
                <option value="mediaCoverage">{lang === 'ar' ? '7. الصور والتغطيات الإعلامية' : '7. Media Coverage'}</option>
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input dir="rtl" placeholder="العنوان (AR)" value={newBioItem.titleAr} onChange={(e) => setNewBioItem({ ...newBioItem, titleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white" />
              <input placeholder="Title (EN)" value={newBioItem.titleEn} onChange={(e) => setNewBioItem({ ...newBioItem, titleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white" />
              <input placeholder={lang === 'ar' ? 'السنة / الفترة (مثال: 2024)' : 'Year / Period'} value={newBioItem.period} onChange={(e) => setNewBioItem({ ...newBioItem, period: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white" />
              <input dir="rtl" placeholder="التفاصيل (AR)" value={newBioItem.detailsAr} onChange={(e) => setNewBioItem({ ...newBioItem, detailsAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white md:col-span-2" />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveBioEntry}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#102C50] text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  {editingBio ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>
                    {editingBio
                      ? lang === 'ar'
                        ? 'تحديث العنصر'
                        : 'Update Entry'
                      : lang === 'ar'
                        ? 'إدراج في القائمة'
                        : 'Append Entry'}
                  </span>
                </button>
                {editingBio && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBio(null);
                      setNewBioItem(emptyBioItem);
                    }}
                    className="px-3 py-2 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {bioForm[newBioTarget].length > 0 && (
              <div className="space-y-1.5 pt-2">
                {bioForm[newBioTarget].map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-slate-200 text-xs">
                    <span>
                      <strong>{lang === 'ar' ? entry.titleAr : entry.titleEn}</strong> {entry.period ? `(${entry.period})` : ''}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditBioEntry(newBioTarget, entry)}
                        aria-label={`Edit ${entry.titleEn}`}
                        className="text-slate-600 hover:text-[#102C50] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingBio?.id === entry.id) {
                            setEditingBio(null);
                            setNewBioItem(emptyBioItem);
                          }
                          setBioForm((prev) => ({
                            ...prev,
                            [newBioTarget]: prev[newBioTarget].filter((i) => i.id !== entry.id),
                          }));
                        }}
                        aria-label={`Delete ${entry.titleEn}`}
                        className="text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      )}

      {effectiveSubTab === 'achievements' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const payload = editingAch
                  ? { ...editingAch, ...achForm, status: editingAch.status }
                  : { ...achForm, status: 'Published' as const };
                await saveCmsAchievementApi(payload, staffToken);
                setEditingAch(null);
                setAchForm({ titleAr: '', titleEn: '', yearLabel: '2024', categoryAr: 'التدريب والتأهيل', categoryEn: 'Training & Capacity', metricValue: '', descriptionAr: '', descriptionEn: '', sourceNoteAr: '', sourceNoteEn: '' });
                await onRefresh();
                notify(
                  lang === 'ar'
                    ? editingAch
                      ? 'تم تحديث الإنجاز الموثق'
                      : 'تمت إضافة الإنجاز الموثق'
                    : editingAch
                      ? 'Achievement updated'
                      : 'Achievement saved',
                );
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Unable to save achievement');
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            {editingAch && (
              <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
                <span>{lang === 'ar' ? 'جارٍ تعديل إنجاز موجود' : 'Editing an existing achievement'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAch(null);
                    setAchForm({ titleAr: '', titleEn: '', yearLabel: '2024', categoryAr: 'التدريب والتأهيل', categoryEn: 'Training & Capacity', metricValue: '', descriptionAr: '', descriptionEn: '', sourceNoteAr: '', sourceNoteEn: '' });
                  }}
                  className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
                </button>
              </div>
            )}
            <h3 className="text-base font-bold text-[#071426]">
              {editingAch
                ? lang === 'ar'
                  ? 'تعديل إنجاز موثق'
                  : 'Edit Documented Achievement'
                : lang === 'ar'
                  ? 'إضافة إنجاز موثق'
                  : 'Add Documented Achievement'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input required dir="rtl" placeholder="عنوان الإنجاز (AR) *" value={achForm.titleAr} onChange={(e) => setAchForm({ ...achForm, titleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required placeholder="Title (EN) *" value={achForm.titleEn} onChange={(e) => setAchForm({ ...achForm, titleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input placeholder={lang === 'ar' ? 'السنة / الرقم الموثق' : 'Year / Metric'} value={achForm.metricValue} onChange={(e) => setAchForm({ ...achForm, metricValue: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <textarea required dir="rtl" rows={2} placeholder="الوصف الموثق (AR)" value={achForm.descriptionAr} onChange={(e) => setAchForm({ ...achForm, descriptionAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm md:col-span-2" />
              <input placeholder="Year (e.g. 2024)" value={achForm.yearLabel} onChange={(e) => setAchForm({ ...achForm, yearLabel: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
              {editingAch
                ? lang === 'ar'
                  ? 'حفظ التعديلات'
                  : 'Update Achievement'
                : lang === 'ar'
                  ? 'حفظ الإنجاز'
                  : 'Save Achievement'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {achievements.map((a) => (
              <div key={a.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold">{lang === 'ar' ? a.titleAr : a.titleEn} ({a.yearLabel})</p>
                  <p className="text-xs text-slate-500">{a.metricValue} · {lang === 'ar' ? a.descriptionAr : a.descriptionEn}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAch(a);
                      setAchForm({
                        titleAr: a.titleAr || '',
                        titleEn: a.titleEn || '',
                        yearLabel: a.yearLabel || '',
                        categoryAr: a.categoryAr || '',
                        categoryEn: a.categoryEn || '',
                        metricValue: a.metricValue || '',
                        descriptionAr: a.descriptionAr || '',
                        descriptionEn: a.descriptionEn || '',
                        sourceNoteAr: a.sourceNoteAr || '',
                        sourceNoteEn: a.sourceNoteEn || '',
                      });
                    }}
                    aria-label={`Edit ${a.titleEn}`}
                    className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteCmsAchievementApi(a.id, staffToken);
                        if (editingAch?.id === a.id) setEditingAch(null);
                        await onRefresh();
                        notify(lang === 'ar' ? 'تم حذف السجل' : 'Removed');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Delete failed');
                      }
                    }}
                    aria-label={`Delete ${a.titleEn}`}
                    className="p-2 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {effectiveSubTab === 'team' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const payload = editingTeam
                  ? { ...editingTeam, ...teamForm }
                  : { ...teamForm, displayOrder: teamMembers.length + 1, isActive: true };
                await saveCmsTeamMemberApi(payload, staffToken);
                setEditingTeam(null);
                setTeamForm({ nameAr: '', nameEn: '', roleAr: '', roleEn: '', departmentAr: 'الإدارة التنفيذية والتدريب', departmentEn: 'Executive & Training', bioAr: '', bioEn: '' });
                await onRefresh();
                notify(
                  lang === 'ar'
                    ? editingTeam
                      ? 'تم تحديث عضو الفريق'
                      : 'تمت إضافة عضو الفريق'
                    : editingTeam
                      ? 'Team member updated'
                      : 'Team member added',
                );
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Unable to add team member');
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            {editingTeam && (
              <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
                <span>{lang === 'ar' ? 'جارٍ تعديل عضو فريق موجود' : 'Editing an existing team member'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeam(null);
                    setTeamForm({ nameAr: '', nameEn: '', roleAr: '', roleEn: '', departmentAr: 'الإدارة التنفيذية والتدريب', departmentEn: 'Executive & Training', bioAr: '', bioEn: '' });
                  }}
                  className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
                </button>
              </div>
            )}
            <h3 className="text-base font-bold text-[#071426]">
              {editingTeam
                ? lang === 'ar'
                  ? 'تعديل عضو فريق مايكرولاند'
                  : 'Edit MicroLand Team Member'
                : lang === 'ar'
                  ? 'إضافة عضو إلى فريق مايكرولاند'
                  : 'Add MicroLand Team Member'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input required dir="rtl" placeholder="الاسم (AR) *" value={teamForm.nameAr} onChange={(e) => setTeamForm({ ...teamForm, nameAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required placeholder="Full Name (EN) *" value={teamForm.nameEn} onChange={(e) => setTeamForm({ ...teamForm, nameEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required dir="rtl" placeholder="المسمى الوظيفي (AR) *" value={teamForm.roleAr} onChange={(e) => setTeamForm({ ...teamForm, roleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required placeholder="Role / Title (EN) *" value={teamForm.roleEn} onChange={(e) => setTeamForm({ ...teamForm, roleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="rtl" placeholder="الإدارة / القسم (AR)" value={teamForm.departmentAr} onChange={(e) => setTeamForm({ ...teamForm, departmentAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input placeholder="Department (EN)" value={teamForm.departmentEn} onChange={(e) => setTeamForm({ ...teamForm, departmentEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="rtl" placeholder="النبذة المهنية (AR)" value={teamForm.bioAr} onChange={(e) => setTeamForm({ ...teamForm, bioAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm md:col-span-2" />
              <input placeholder="Short Bio (EN)" value={teamForm.bioEn} onChange={(e) => setTeamForm({ ...teamForm, bioEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm md:col-span-2" />
            </div>
            <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
              {editingTeam
                ? lang === 'ar'
                  ? 'حفظ التعديلات'
                  : 'Update Team Member'
                : lang === 'ar'
                  ? 'إضافة عضو الفريق'
                  : 'Add Team Member'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {teamMembers.map((m) => (
              <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold">{lang === 'ar' ? m.nameAr : m.nameEn}</p>
                  <p className="text-xs text-slate-500">{lang === 'ar' ? m.roleAr : m.roleEn} · {lang === 'ar' ? m.departmentAr : m.departmentEn}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTeam(m);
                      setTeamForm({
                        nameAr: m.nameAr || '',
                        nameEn: m.nameEn || '',
                        roleAr: m.roleAr || '',
                        roleEn: m.roleEn || '',
                        departmentAr: m.departmentAr || '',
                        departmentEn: m.departmentEn || '',
                        bioAr: m.bioAr || '',
                        bioEn: m.bioEn || '',
                      });
                    }}
                    aria-label={`Edit ${m.nameEn}`}
                    className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteCmsTeamMemberApi(m.id, staffToken);
                        if (editingTeam?.id === m.id) setEditingTeam(null);
                        await onRefresh();
                        notify(lang === 'ar' ? 'تمت إزالة عضو الفريق' : 'Team member removed');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to remove team member');
                      }
                    }}
                    aria-label={`Delete ${m.nameEn}`}
                    className="p-2 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {effectiveSubTab === 'press' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const payload = editingPress
                  ? { ...editingPress, ...pressForm }
                  : { ...pressForm, isPublished: true };
                await saveCmsPressApi(payload, staffToken);
                setEditingPress(null);
                setPressForm({ titleAr: '', titleEn: '', outletAr: '', outletEn: '', publishedDate: new Date().toISOString().slice(0, 10), summaryAr: '', summaryEn: '', articleUrl: '' });
                await onRefresh();
                notify(
                  lang === 'ar'
                    ? editingPress
                      ? 'تم تحديث التغطية الصحفية'
                      : 'تمت إضافة التغطية الصحفية'
                    : editingPress
                      ? 'Press coverage updated'
                      : 'Press coverage item saved',
                );
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Unable to save press coverage');
              }
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            {editingPress && (
              <div className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900">
                <span>{lang === 'ar' ? 'جارٍ تعديل تغطية صحفية' : 'Editing an existing press item'}</span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPress(null);
                    setPressForm({ titleAr: '', titleEn: '', outletAr: '', outletEn: '', publishedDate: new Date().toISOString().slice(0, 10), summaryAr: '', summaryEn: '', articleUrl: '' });
                  }}
                  className="inline-flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  {lang === 'ar' ? 'إلغاء التعديل' : 'Cancel edit'}
                </button>
              </div>
            )}
            <h3 className="text-base font-bold text-[#071426]">
              {editingPress
                ? lang === 'ar'
                  ? 'تعديل تغطية صحفية وإعلامية'
                  : 'Edit Press Coverage Item'
                : lang === 'ar'
                  ? 'إضافة تغطية صحفية وإعلامية'
                  : 'Add Press Coverage Item'}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input required dir="rtl" placeholder="عنوان الخبر أو الحوار (AR) *" value={pressForm.titleAr} onChange={(e) => setPressForm({ ...pressForm, titleAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required placeholder="Headline (EN) *" value={pressForm.titleEn} onChange={(e) => setPressForm({ ...pressForm, titleEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required dir="rtl" placeholder="الجهة الإعلامية / الصحيفة (AR) *" value={pressForm.outletAr} onChange={(e) => setPressForm({ ...pressForm, outletAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input required placeholder="Outlet / Publication (EN) *" value={pressForm.outletEn} onChange={(e) => setPressForm({ ...pressForm, outletEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input type="date" value={pressForm.publishedDate} onChange={(e) => setPressForm({ ...pressForm, publishedDate: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <input dir="ltr" placeholder="Article URL (https://...)" value={pressForm.articleUrl} onChange={(e) => setPressForm({ ...pressForm, articleUrl: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm" />
              <textarea dir="rtl" rows={2} placeholder="ملخص التغطية (AR)" value={pressForm.summaryAr} onChange={(e) => setPressForm({ ...pressForm, summaryAr: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm md:col-span-2" />
              <textarea rows={2} placeholder="Summary (EN)" value={pressForm.summaryEn} onChange={(e) => setPressForm({ ...pressForm, summaryEn: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-lg text-sm md:col-span-2" />
            </div>
            <button type="submit" className="px-5 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
              {editingPress
                ? lang === 'ar'
                  ? 'حفظ التعديلات'
                  : 'Update Press Coverage'
                : lang === 'ar'
                  ? 'نشر التغطية الصحفية'
                  : 'Publish Press Coverage'}
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {pressCoverage.map((pr) => (
              <div key={pr.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold">{lang === 'ar' ? pr.titleAr : pr.titleEn}</p>
                  <p className="text-xs text-slate-500">{lang === 'ar' ? pr.outletAr : pr.outletEn} · {pr.publishedDate}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPress(pr);
                      setPressForm({
                        titleAr: pr.titleAr || '',
                        titleEn: pr.titleEn || '',
                        outletAr: pr.outletAr || '',
                        outletEn: pr.outletEn || '',
                        publishedDate: pr.publishedDate || new Date().toISOString().slice(0, 10),
                        summaryAr: pr.summaryAr || '',
                        summaryEn: pr.summaryEn || '',
                        articleUrl: pr.articleUrl || '',
                      });
                    }}
                    aria-label={`Edit ${pr.titleEn}`}
                    className="p-2 text-slate-600 hover:text-[#102C50] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deleteCmsPressApi(pr.id, staffToken);
                        if (editingPress?.id === pr.id) setEditingPress(null);
                        await onRefresh();
                        notify(lang === 'ar' ? 'تم حذف التغطية' : 'Press item removed');
                      } catch (err) {
                        notify(err instanceof Error ? err.message : 'Unable to delete press item');
                      }
                    }}
                    aria-label={`Delete ${pr.titleEn}`}
                    className="p-2 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
