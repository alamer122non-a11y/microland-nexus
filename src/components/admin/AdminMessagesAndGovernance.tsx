import React, { useState } from 'react';
import { History, KeyRound, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import {
  changeStaffPasswordApi,
  createStaffUserApi,
  deleteCmsMessageApi,
  deleteStaffUserApi,
  saveCmsBlobApi,
  updateCmsMessageStatusApi,
  updateStaffUserApi,
} from '../../services/cmsApiService';
import type {
  AdminRole,
  AdminRoleRecord,
  AuditLog,
  ContactMessage,
  MessageStatus,
  SiteSettings,
} from '../../types/nexus';

const UNIFIED_RBAC_ROLES: AdminRole[] = [
  'Platform Super Admin',
  'Micro Land Group Manager',
  'Sudan Esports Manager',
  'Conferences & Events Manager',
  'Content Editor',
];

export function AdminMessagesManager({
  messages,
  onRefresh,
  notify,
}: {
  messages: ContactMessage[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken } = useApp();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold text-[#071426]">
        {lang === 'ar' ? 'صندوق رسائل الزوار والاستفسارات' : 'Visitor Inquiries & Messages'}
      </h2>

      <div className="space-y-4">
        {messages.map((msg) => (
          <div key={msg.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-mono-tabular text-[#8A6A10] font-semibold">
                  {msg.trackingCode} · {msg.messageType} {msg.section ? `· ${msg.section}` : ''}
                </p>
                <h3 className="text-base font-bold text-[#071426] mt-0.5">{msg.subject}</h3>
                <p className="text-xs text-slate-500">
                  {msg.fullName} ({msg.email}) {msg.organization ? `· ${msg.organization}` : ''}
                </p>
              </div>
              <select
                value={msg.status}
                onChange={async (e) => {
                  try {
                    await updateCmsMessageStatusApi(
                      msg.id,
                      e.target.value as MessageStatus,
                      replyDrafts[msg.id] ?? msg.adminReply ?? '',
                      staffToken,
                    );
                    await onRefresh();
                    notify(lang === 'ar' ? 'تم تحديث حالة الرسالة' : 'Message status updated');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Unable to update message status');
                  }
                }}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-[#F2F5F9]"
              >
                {['New', 'In Progress', 'Replied', 'Closed'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{msg.details}</p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <input
                value={replyDrafts[msg.id] ?? msg.adminReply ?? ''}
                onChange={(e) => setReplyDrafts({ ...replyDrafts, [msg.id]: e.target.value })}
                placeholder={lang === 'ar' ? 'أضف ملاحظة أو رد إداري...' : 'Internal response or resolution note...'}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await updateCmsMessageStatusApi(msg.id, 'Replied', replyDrafts[msg.id] ?? msg.adminReply ?? '', staffToken);
                    await onRefresh();
                    notify(lang === 'ar' ? 'تم حفظ الرد' : 'Reply saved');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Unable to save reply');
                  }
                }}
                className="px-4 py-2 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {lang === 'ar' ? 'حفظ الرد' : 'Save Reply'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await deleteCmsMessageApi(msg.id, staffToken);
                    setReplyDrafts((prev) => {
                      const next = { ...prev };
                      delete next[msg.id];
                      return next;
                    });
                    await onRefresh();
                    notify(lang === 'ar' ? 'تم حذف الرسالة' : 'Message deleted');
                  } catch (err) {
                    notify(err instanceof Error ? err.message : 'Unable to delete message');
                  }
                }}
                aria-label={lang === 'ar' ? 'حذف الرسالة' : 'Delete message'}
                className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {messages.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
            {lang === 'ar' ? 'لا توجد رسائل واردة حالياً.' : 'No visitor inquiries received yet.'}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminUsersManager({
  admins,
  onRefresh,
  notify,
}: {
  admins: AdminRoleRecord[];
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken, activeActor } = useApp();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('Micro Land Group Manager');
  const [saving, setSaving] = useState(false);

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createStaffUserApi(
        {
          email: email.trim(),
          displayName: displayName.trim(),
          password,
          role,
        },
        staffToken,
      );
      setEmail('');
      setDisplayName('');
      setPassword('');
      await onRefresh();
      notify(
        isSupabaseConfigured
          ? lang === 'ar'
            ? 'تم إنشاء حساب المشرف وتفعيل الدخول بنجاح. يمكنه تسجيل الدخول الآن بنفس البريد وكلمة المرور.'
            : 'Staff account created and login activated. They can sign in now with the selected email and password.'
          : lang === 'ar'
            ? 'تم إنشاء حساب المشرف وتشفير كلمة المرور بنجاح'
            : 'Staff account created securely',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to create account');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await changeStaffPasswordApi(pwForm.currentPassword, pwForm.newPassword, staffToken);
      setPwForm({ currentPassword: '', newPassword: '' });
      notify(lang === 'ar' ? 'تم تغيير كلمة المرور بنجاح' : 'Password changed successfully');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update password');
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-[#8A6A10]" />
          <h2 className="text-lg font-bold text-[#071426]">
            {lang === 'ar'
              ? 'إدارة حسابات المشرفين والصلاحيات (5 أدوار مؤسسية RBAC)'
              : 'Admin Accounts & 5-Role Institutional RBAC'}
          </h2>
        </div>

        <form onSubmit={handleCreateAdmin} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <p className="text-xs font-bold text-[#102C50]">
            {isSupabaseConfigured
              ? lang === 'ar'
                ? 'إنشاء حساب مشرف جديد وتفعيل الدخول فوراً (ينشئ حساب Supabase Auth مؤكداً ويربطه بالصلاحية دون مغادرة المنصة)'
                : 'Create & Activate Staff Account (creates a confirmed Supabase Auth user and binds the RBAC role instantly without leaving the platform)'
              : lang === 'ar'
                ? 'إضافة حساب مشرف جديد (كلمة مرور قوية لا تقل عن 10 خانات مع أحرف كبيرة وصغيرة وأرقام)'
                : 'Add Staff Account (Min 10 chars, Upper/Lowercase + Digit)'}
          </p>
          <div className={`grid grid-cols-1 ${isSupabaseConfigured ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-4'} gap-4`}>
            <input
              required
              type="email"
              placeholder={lang === 'ar' ? 'البريد الإلكتروني الرسمي' : 'Staff Email'}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
            <input
              required
              placeholder={lang === 'ar' ? 'الاسم الكامل' : 'Display Name'}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
            <input
              required
              type="password"
              minLength={10}
              autoComplete="new-password"
              placeholder={
                lang === 'ar'
                  ? 'كلمة المرور (10+ خانات، أحرف كبيرة وصغيرة ورقم)'
                  : 'Password (10+ chars, upper/lower/digit)'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              {UNIFIED_RBAC_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {saving
                ? '...'
                : isSupabaseConfigured
                  ? lang === 'ar'
                    ? 'إنشاء حساب المشرف'
                    : 'Create Staff Account'
                  : lang === 'ar'
                    ? 'إنشاء حساب المشرف'
                    : 'Create Admin Account'}
            </span>
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {admins.map((a) => (
            <div key={a.uid} className="p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-bold">
                  {a.displayName} {!a.isActive && <span className="text-xs text-rose-600">({lang === 'ar' ? 'معطل' : 'Disabled'})</span>}
                </p>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {a.email} · {a.authSource || 'local'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={a.role}
                  disabled={a.uid === activeActor?.uid}
                  onChange={async (e) => {
                    try {
                      await updateStaffUserApi(
                        a.uid,
                        { role: e.target.value as AdminRole },
                        staffToken,
                      );
                      await onRefresh();
                      notify(lang === 'ar' ? 'تم تحديث الصلاحية' : 'Role updated');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to update role');
                    }
                  }}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-white"
                >
                  {UNIFIED_RBAC_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                  {!UNIFIED_RBAC_ROLES.includes(a.role) && <option value={a.role}>{a.role}</option>}
                </select>
                <button
                  type="button"
                  disabled={a.uid === activeActor?.uid}
                  onClick={async () => {
                    try {
                      await updateStaffUserApi(a.uid, { isActive: !a.isActive }, staffToken);
                      await onRefresh();
                      notify(lang === 'ar' ? 'تم تحديث حالة الحساب' : 'Account status updated');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to update account status');
                    }
                  }}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  {a.isActive ? (lang === 'ar' ? 'تعطيل' : 'Disable') : lang === 'ar' ? 'تفعيل' : 'Activate'}
                </button>
                <button
                  type="button"
                  disabled={a.uid === activeActor?.uid}
                  onClick={async () => {
                    try {
                      await deleteStaffUserApi(a.uid, staffToken);
                      await onRefresh();
                      notify(lang === 'ar' ? 'تم حذف حساب المشرف' : 'Admin deleted');
                    } catch (err) {
                      notify(err instanceof Error ? err.message : 'Unable to delete admin account');
                    }
                  }}
                  className="p-2 text-rose-600 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Change Own Password for Local Staff */}
      {activeActor?.authSource === 'local' && (
        <form onSubmit={handleChangePassword} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#102C50]" />
            <h3 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'تغيير كلمة مرور حسابي الحالي' : 'Change Current Account Password'}
            </h3>
          </div>
          <div className={`grid grid-cols-1 ${isSupabaseConfigured ? 'md:grid-cols-1' : 'md:grid-cols-2'} gap-4`}>
            {!isSupabaseConfigured && (
              <input
                required
                type="password"
                placeholder={lang === 'ar' ? 'كلمة المرور الحالية' : 'Current Password'}
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            )}
            <input
              required
              minLength={10}
              type="password"
              placeholder={lang === 'ar' ? 'كلمة المرور الجديدة (10+ خانات)' : 'New Strong Password (10+ chars)'}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <button type="submit" className="px-5 py-2 bg-[#102C50] text-white text-xs font-semibold rounded-lg cursor-pointer">
            {lang === 'ar' ? 'تحديث كلمة المرور' : 'Update Password'}
          </button>
        </form>
      )}
    </div>
  );
}

export function AdminActivityLogsView({ auditLogs }: { auditLogs: AuditLog[] }) {
  const { lang } = useApp();
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <History className="w-5 h-5 text-[#8A6A10]" />
        <h2 className="text-lg font-bold text-[#071426]">
          {lang === 'ar' ? 'سجل أنشطة المشرفين والتدقيق الأمني (admin_activity_logs)' : 'Admin Activity & Security Audit Logs'}
        </h2>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-[#F2F5F9] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الإجراء' : 'Action'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'المشرف' : 'Actor'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'الجدول / الكيان' : 'Entity'}</th>
                <th className="py-3 px-4 text-start">{lang === 'ar' ? 'التفاصيل' : 'Summary'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-3 px-4 font-bold text-[#102C50]">{log.action}</td>
                  <td className="py-3 px-4 text-slate-600">{log.actorEmail}</td>
                  <td className="py-3 px-4 font-mono-tabular text-slate-500">{log.entityType}</td>
                  <td className="py-3 px-4 text-slate-700">{log.summary}</td>
                </tr>
              ))}
              {auditLogs.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    {lang === 'ar' ? 'لا توجد سجلات نشاط مسجلة حتى الآن.' : 'No activity logs recorded yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminSettingsManager({
  initialSettings,
  onRefresh,
  notify,
}: {
  initialSettings: SiteSettings;
  onRefresh: () => Promise<void>;
  notify: (m: string) => void;
}) {
  const { lang, staffToken } = useApp();
  const [form, setForm] = useState<SiteSettings>(initialSettings);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveCmsBlobApi('site_settings', form, staffToken);
      await onRefresh();
      notify(lang === 'ar' ? 'تم حفظ إعدادات المنصة' : 'Site settings updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save settings');
    }
  };

  return (
    <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <h2 className="text-lg font-bold text-[#071426]">
        {lang === 'ar' ? 'إعدادات الموقع والهوية' : 'Global Site & Brand Settings'}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold mb-1">اسم الموقع (AR)</label>
          <input dir="rtl" value={form.siteNameAr} onChange={(e) => setForm({ ...form, siteNameAr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Site Name (EN)</label>
          <input value={form.siteNameEn} onChange={(e) => setForm({ ...form, siteNameEn: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">عنوان البداية (AR)</label>
          <input dir="rtl" value={form.heroTitleAr} onChange={(e) => setForm({ ...form, heroTitleAr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Hero Headline (EN)</label>
          <input value={form.heroTitleEn} onChange={(e) => setForm({ ...form, heroTitleEn: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Contact Email</label>
          <input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Contact Phone</label>
          <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
        </div>
      </div>

      <button type="submit" className="px-6 py-2.5 bg-[#071426] text-white text-xs font-semibold rounded-lg cursor-pointer">
        {lang === 'ar' ? 'حفظ الإعدادات' : 'Save Settings'}
      </button>
    </form>
  );
}
