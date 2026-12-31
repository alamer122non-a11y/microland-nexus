import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { saveCmsBlobApi } from '../../services/cmsApiService';
import type {
  MicroLandGroupEntity,
  TrainingCenterDepartment,
  TrainingCenterSubsection,
} from '../../types/nexus';
import { TRAINING_CENTER_DEPARTMENTS } from '../../utils/nexusLogic';

const TRAINING_CENTER_ENTITY_ID = 'entity-microland-training-center';

function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function cloneDefaults(): TrainingCenterDepartment[] {
  return TRAINING_CENTER_DEPARTMENTS.map((dept) => ({
    ...dept,
    isActive: dept.isActive !== false,
    subsections: dept.subsections?.map((sub) => ({ ...sub, isActive: sub.isActive !== false })),
  }));
}

function readManagedDepartments(entities: MicroLandGroupEntity[]): TrainingCenterDepartment[] {
  const trainingCenter = entities.find((e) => e.id === TRAINING_CENTER_ENTITY_ID);
  const managed = trainingCenter?.trainingDepartments;
  if (!Array.isArray(managed)) return cloneDefaults();
  return managed.map((dept) => ({
    ...dept,
    isActive: dept.isActive !== false,
    subsections: Array.isArray(dept.subsections)
      ? dept.subsections.map((sub) => ({ ...sub, isActive: sub.isActive !== false }))
      : undefined,
  }));
}

interface AdminTrainingDepartmentsManagerProps {
  groupEntities: MicroLandGroupEntity[];
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

export function AdminTrainingDepartmentsManager({
  groupEntities,
  onRefresh,
  notify,
}: AdminTrainingDepartmentsManagerProps) {
  const { lang, staffToken } = useApp();
  const [departments, setDepartments] = useState<TrainingCenterDepartment[]>(() =>
    readManagedDepartments(groupEntities),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDepartments(readManagedDepartments(groupEntities));
  }, [groupEntities]);

  const updateDepartment = (id: string, patch: Partial<TrainingCenterDepartment>) => {
    setDepartments((prev) => prev.map((dept) => (dept.id === id ? { ...dept, ...patch } : dept)));
  };

  const updateSubsection = (
    deptId: string,
    subId: string,
    patch: Partial<TrainingCenterSubsection>,
  ) => {
    setDepartments((prev) =>
      prev.map((dept) =>
        dept.id === deptId
          ? {
              ...dept,
              subsections: (dept.subsections || []).map((sub) =>
                sub.id === subId ? { ...sub, ...patch } : sub,
              ),
            }
          : dept,
      ),
    );
  };

  const addDepartment = () => {
    setDepartments((prev) => [
      ...prev,
      {
        id: newId('dept'),
        titleAr: '',
        titleEn: '',
        descAr: '',
        descEn: '',
        isActive: true,
        subsections: [],
      },
    ]);
  };

  const deleteDepartment = (id: string) => {
    setDepartments((prev) => prev.filter((dept) => dept.id !== id));
  };

  const moveDepartment = (index: number, direction: -1 | 1) => {
    setDepartments((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const addSubsection = (deptId: string) => {
    setDepartments((prev) =>
      prev.map((dept) =>
        dept.id === deptId
          ? {
              ...dept,
              subsections: [
                ...(dept.subsections || []),
                {
                  id: newId('sub'),
                  titleAr: '',
                  titleEn: '',
                  descAr: '',
                  descEn: '',
                  isActive: true,
                },
              ],
            }
          : dept,
      ),
    );
  };

  const deleteSubsection = (deptId: string, subId: string) => {
    setDepartments((prev) =>
      prev.map((dept) =>
        dept.id === deptId
          ? { ...dept, subsections: (dept.subsections || []).filter((sub) => sub.id !== subId) }
          : dept,
      ),
    );
  };

  const handleResetDefaults = () => {
    setDepartments(cloneDefaults());
    notify(
      lang === 'ar'
        ? 'تم استعادة الأقسام الافتراضية محلياً. اضغط «حفظ التعديلات» لتطبيقها على الموقع.'
        : 'Default departments restored locally. Click "Save Changes" to publish them.',
    );
  };

  const handleSave = async () => {
    if (!groupEntities.some((e) => e.id === TRAINING_CENTER_ENTITY_ID)) {
      notify(
        lang === 'ar'
          ? 'تعذر العثور على كيان مركز مايكرولاند للتدريب في بيانات المجموعة.'
          : 'MicroLand Training Center entity was not found in group data.',
      );
      return;
    }

    const cleaned: TrainingCenterDepartment[] = [];
    for (const dept of departments) {
      const titleAr = dept.titleAr.trim();
      const titleEn = dept.titleEn.trim();
      if (!titleAr && !titleEn) {
        notify(
          lang === 'ar'
            ? 'يرجى إدخال عنوان عربي أو إنجليزي لكل قسم قبل الحفظ.'
            : 'Please enter an Arabic or English title for every department before saving.',
        );
        return;
      }
      const subsections: TrainingCenterSubsection[] = [];
      for (const sub of dept.subsections || []) {
        const subTitleAr = sub.titleAr.trim();
        const subTitleEn = sub.titleEn.trim();
        if (!subTitleAr && !subTitleEn) {
          notify(
            lang === 'ar'
              ? 'يرجى إدخال عنوان لكل قسم فرعي أو حذفه قبل الحفظ.'
              : 'Please enter a title for every sub-department or remove it before saving.',
          );
          return;
        }
        subsections.push({
          id: sub.id || newId('sub'),
          titleAr: subTitleAr,
          titleEn: subTitleEn,
          descAr: sub.descAr.trim(),
          descEn: sub.descEn.trim(),
          isActive: sub.isActive !== false,
        });
      }
      cleaned.push({
        id: dept.id || newId('dept'),
        titleAr,
        titleEn,
        descAr: dept.descAr.trim(),
        descEn: dept.descEn.trim(),
        isActive: dept.isActive !== false,
        subsections,
      });
    }

    const nextEntities = groupEntities.map((entity) =>
      entity.id === TRAINING_CENTER_ENTITY_ID
        ? { ...entity, trainingDepartments: cleaned }
        : entity,
    );

    setSaving(true);
    try {
      await saveCmsBlobApi('group_entities', nextEntities, staffToken);
      notify(
        lang === 'ar'
          ? 'تم حفظ أقسام مركز التدريب وتحديث الموقع بنجاح.'
          : 'Training center departments saved and published successfully.',
      );
      await onRefresh();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to save training center departments.';
      const isPermission = /row-level security|permission denied|policy/i.test(raw);
      notify(
        isPermission
          ? lang === 'ar'
            ? 'ليس لحساب المشرف الحالي صلاحية تعديل أقسام مركز التدريب. طبّق ملف supabase/fixes/20261231_training_departments_admin_write.sql في Supabase SQL Editor.'
            : 'Current admin role cannot update training center departments. Apply supabase/fixes/20261231_training_departments_admin_write.sql in Supabase SQL Editor.'
          : raw,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#071426] text-white rounded-xl border border-[#D4AF37]/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <GraduationCap className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs space-y-1">
            <p className="font-bold text-[#D4AF37]">
              {lang === 'ar' ? 'إدارة أقسام مركز مايكرولاند للتدريب' : 'MicroLand Training Center Departments'}
            </p>
            <p className="text-slate-300">
              {lang === 'ar'
                ? 'إضافة وتعديل وحذف وترتيب الأقسام والأقسام الفرعية، والتحكم في إظهارها أو إخفائها عن الموقع العام.'
                : 'Add, edit, delete, reorder, show, or hide departments and sub-departments on the public site.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/20 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
          </button>
          <button
            type="button"
            onClick={addDepartment}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4AF37]/60 text-xs font-bold text-[#D4AF37] hover:bg-white/10 disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'إضافة قسم جديد' : 'Add New Department'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071426] text-xs font-bold hover:bg-[#E5C158] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {saving
                ? lang === 'ar'
                  ? 'جارٍ الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                  ? 'حفظ التعديلات'
                  : 'Save Changes'}
            </span>
          </button>
        </div>
      </div>

      {departments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <Layers className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#071426]">
            {lang === 'ar' ? 'لا توجد أقسام حالياً.' : 'No departments yet.'}
          </p>
          <p className="text-xs text-slate-500">
            {lang === 'ar'
              ? 'اضغط «إضافة قسم جديد» لإنشاء أول قسم تدريبي، ثم احفظ التعديلات.'
              : 'Click "Add New Department" to create the first training department, then save.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {departments.map((dept, index) => {
            const active = dept.isActive !== false;
            const subsections = dept.subsections || [];
            return (
              <article
                key={dept.id}
                className={`bg-white border rounded-xl p-5 space-y-4 ${
                  active ? 'border-slate-200' : 'border-slate-200 opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#071426]">
                    <span className="font-mono-tabular text-[#8A6A10]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span>
                      {dept.titleAr || dept.titleEn || (lang === 'ar' ? 'قسم جديد' : 'New Department')}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateDepartment(dept.id, { isActive: !active })}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      {active ? (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {active
                          ? lang === 'ar'
                            ? 'ظاهر للموقع'
                            : 'Visible'
                          : lang === 'ar'
                            ? 'مخفي'
                            : 'Hidden'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDepartment(index, -1)}
                      disabled={index === 0}
                      title={lang === 'ar' ? 'تحريك لأعلى' : 'Move up'}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDepartment(index, 1)}
                      disabled={index === departments.length - 1}
                      title={lang === 'ar' ? 'تحريك لأسفل' : 'Move down'}
                      className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDepartment(dept.id)}
                      title={lang === 'ar' ? 'حذف القسم' : 'Delete department'}
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'العنوان (عربي) *' : 'Title (Arabic) *'}
                    </label>
                    <input
                      dir="rtl"
                      value={dept.titleAr}
                      onChange={(e) => updateDepartment(dept.id, { titleAr: e.target.value })}
                      placeholder="اسم القسم بالعربية"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'العنوان (إنجليزي) *' : 'Title (English) *'}
                    </label>
                    <input
                      dir="ltr"
                      value={dept.titleEn}
                      onChange={(e) => updateDepartment(dept.id, { titleEn: e.target.value })}
                      placeholder="Department title in English"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'الوصف (عربي)' : 'Description (Arabic)'}
                    </label>
                    <textarea
                      dir="rtl"
                      rows={3}
                      value={dept.descAr}
                      onChange={(e) => updateDepartment(dept.id, { descAr: e.target.value })}
                      placeholder="وصف مختصر للقسم"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      {lang === 'ar' ? 'الوصف (إنجليزي)' : 'Description (English)'}
                    </label>
                    <textarea
                      dir="ltr"
                      rows={3}
                      value={dept.descEn}
                      onChange={(e) => updateDepartment(dept.id, { descEn: e.target.value })}
                      placeholder="Short department description"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-[#D4AF37]/35 bg-[#FFF9E8] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#8A6A10]">
                      {lang === 'ar'
                        ? `الأقسام الفرعية (${subsections.length})`
                        : `Sub-departments (${subsections.length})`}
                    </p>
                    <button
                      type="button"
                      onClick={() => addSubsection(dept.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#D4AF37]/50 text-[11px] font-bold text-[#8A6A10] hover:bg-[#FFF3CC] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'إضافة قسم فرعي' : 'Add Sub-department'}</span>
                    </button>
                  </div>

                  {subsections.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      {lang === 'ar'
                        ? 'لا توجد أقسام فرعية لهذا القسم.'
                        : 'No sub-departments under this department.'}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {subsections.map((sub) => {
                        const subActive = sub.isActive !== false;
                        return (
                          <div
                            key={sub.id}
                            className="rounded-lg border border-[#D4AF37]/30 bg-white p-3.5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-[#071426]">
                                {sub.titleAr ||
                                  sub.titleEn ||
                                  (lang === 'ar' ? 'قسم فرعي جديد' : 'New Sub-department')}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSubsection(dept.id, sub.id, { isActive: !subActive })
                                  }
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[10px] font-bold cursor-pointer ${
                                    subActive
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                      : 'border-slate-200 bg-slate-50 text-slate-500'
                                  }`}
                                >
                                  {subActive ? (
                                    <Eye className="w-3 h-3" aria-hidden="true" />
                                  ) : (
                                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                                  )}
                                  <span>
                                    {subActive
                                      ? lang === 'ar'
                                        ? 'ظاهر'
                                        : 'Visible'
                                      : lang === 'ar'
                                        ? 'مخفي'
                                        : 'Hidden'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteSubsection(dept.id, sub.id)}
                                  title={lang === 'ar' ? 'حذف القسم الفرعي' : 'Delete sub-department'}
                                  className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              <input
                                dir="rtl"
                                value={sub.titleAr}
                                onChange={(e) =>
                                  updateSubsection(dept.id, sub.id, { titleAr: e.target.value })
                                }
                                placeholder={lang === 'ar' ? 'عنوان القسم الفرعي (عربي) *' : 'Sub-department title (Arabic) *'}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                              />
                              <input
                                dir="ltr"
                                value={sub.titleEn}
                                onChange={(e) =>
                                  updateSubsection(dept.id, sub.id, { titleEn: e.target.value })
                                }
                                placeholder={lang === 'ar' ? 'عنوان القسم الفرعي (إنجليزي) *' : 'Sub-department title (English) *'}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                              />
                              <textarea
                                dir="rtl"
                                rows={2}
                                value={sub.descAr}
                                onChange={(e) =>
                                  updateSubsection(dept.id, sub.id, { descAr: e.target.value })
                                }
                                placeholder={lang === 'ar' ? 'وصف القسم الفرعي (عربي)' : 'Sub-department description (Arabic)'}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                              />
                              <textarea
                                dir="ltr"
                                rows={2}
                                value={sub.descEn}
                                onChange={(e) =>
                                  updateSubsection(dept.id, sub.id, { descEn: e.target.value })
                                }
                                placeholder={lang === 'ar' ? 'وصف القسم الفرعي (إنجليزي)' : 'Sub-department description (English)'}
                                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
