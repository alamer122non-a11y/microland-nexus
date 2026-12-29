import { Plus, CalendarDays, Newspaper, Users, Award, Gamepad2, Headphones, Video } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../../contexts/AppContext';
import { canAccessSection, type AdminSection } from '../../utils/nexusLogic';
import type {
  AuditLog,
  ContactMessage,
  CorporateEvent,
  CorporateProject,
  EventRegistration,
  NewsArticle,
} from '../../types/nexus';

interface AdminOverviewProps {
  news: NewsArticle[];
  events: CorporateEvent[];
  projects: CorporateProject[];
  registrations: EventRegistration[];
  messages: ContactMessage[];
  auditLogs: AuditLog[];
  audioPendingCount?: number;
  onNavigateSection: (sec: AdminSection) => void;
}

export function AdminOverview({
  news,
  events,
  projects,
  registrations,
  messages,
  auditLogs,
  audioPendingCount = 0,
  onNavigateSection,
}: AdminOverviewProps) {
  const { lang, adminRole } = useApp();

  const upcomingCount = events.filter((e) => e.status === 'Upcoming' || e.status === 'Ongoing').length;
  const completedCount = events.filter((e) => e.status === 'Completed').length;
  const publishedNewsCount = news.filter((n) => n.status === 'Published' && !n.isHidden).length;
  const openMessages = messages.filter((m) => m.status === 'New' || m.status === 'In Progress').length;

  const kpis = [
    { labelEn: 'Upcoming Events', labelAr: 'الفعاليات القادمة', value: upcomingCount },
    { labelEn: 'Completed Archive', labelAr: 'الفعاليات المنتهية', value: completedCount },
    { labelEn: 'Published News', labelAr: 'الأخبار المنشورة', value: publishedNewsCount },
    { labelEn: 'Total Events', labelAr: 'إجمالي الفعاليات', value: events.length },
    { labelEn: 'Registrations', labelAr: 'طلبات التسجيل', value: registrations.length },
    { labelEn: 'Open Inquiries', labelAr: 'رسائل الزوار', value: openMessages },
    {
      labelEn: 'Pending Audio Requests',
      labelAr: 'طلبات الدورات المسموعة المعلقة',
      value: audioPendingCount,
    },
  ];

  const chartData = [
    { name: lang === 'ar' ? 'الأخبار' : 'News', count: news.length },
    { name: lang === 'ar' ? 'الفعاليات' : 'Events', count: events.length },
    { name: lang === 'ar' ? 'المشروعات' : 'Projects', count: projects.length },
    { name: lang === 'ar' ? 'التسجيلات' : 'Registrations', count: registrations.length },
    { name: lang === 'ar' ? 'الرسائل' : 'Messages', count: messages.length },
  ];

  const allQuickActions: Array<{ section: AdminSection; labelAr: string; labelEn: string; icon: any; primary?: boolean }> = [
    { section: 'event_wizard', labelAr: 'إضافة فعالية جديدة (6 خطوات)', labelEn: 'Add New Event (Wizard)', icon: Plus, primary: true },
    { section: 'esports', labelAr: 'إدارة أكاديمية ونادي مايكرولاند', labelEn: 'Manage Academy & Club', icon: Gamepad2 },
    { section: 'add_news', labelAr: 'إضافة خبر جديد', labelEn: 'Add New News', icon: Newspaper },
    { section: 'conferences', labelAr: 'إدارة المؤتمرات', labelEn: 'Manage Conferences', icon: CalendarDays },
    { section: 'online_courses', labelAr: 'الدورات الأونلاين (Meet & Zoom)', labelEn: 'Online Courses (Meet & Zoom)', icon: Video },
    { section: 'audio_courses', labelAr: 'الدورات المسموعة ووسائطها', labelEn: 'Audio Courses & Media', icon: Headphones },
    { section: 'audio_registrations', labelAr: 'المسجلون في الدورات المسموعة', labelEn: 'Audio Course Registrants', icon: Headphones },
    { section: 'leadership', labelAr: 'تحديث القيادة والإنجازات', labelEn: 'Leadership & Achievements', icon: Award },
    { section: 'users', labelAr: 'إدارة المشرفين', labelEn: 'Manage Admin Accounts', icon: Users },
  ];
  const quickActions = allQuickActions.filter((a) => canAccessSection(adminRole, a.section));

  return (
    <div className="space-y-8">
      {/* Quick Add / Management Bar */}
      <div className="flex flex-wrap items-center gap-3">
        {quickActions.map((act) => {
          const Icon = act.icon;
          return (
            <button
              key={act.section}
              type="button"
              onClick={() => onNavigateSection(act.section)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                act.primary
                  ? 'bg-[#071426] text-[#D4AF37] hover:bg-[#102C50]'
                  : 'bg-white border border-slate-200 text-[#071426] hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{lang === 'ar' ? act.labelAr : act.labelEn}</span>
            </button>
          );
        })}
      </div>

      {audioPendingCount > 0 && canAccessSection(adminRole, 'audio_registrations') && (
        <button
          type="button"
          onClick={() => onNavigateSection('audio_registrations')}
          className="w-full flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-start hover:bg-amber-100 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5 text-xs font-bold text-[#071426]">
            <Headphones className="w-4 h-4 text-[#8A6A10]" aria-hidden="true" />
            {lang === 'ar'
              ? `لديك ${audioPendingCount} طلب تسجيل في الدورات المسموعة بانتظار الموافقة.`
              : `You have ${audioPendingCount} audio course registration request(s) awaiting approval.`}
          </span>
          <span className="text-xs font-bold text-[#8A6A10]">
            {lang === 'ar' ? 'مراجعة الطلبات الآن' : 'Review requests now'}
          </span>
        </button>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-7 gap-4">
        {kpis.map((k) => (
          <div key={k.labelEn} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <p className="text-xs text-slate-500">{lang === 'ar' ? k.labelAr : k.labelEn}</p>
            <p className="text-2xl font-bold font-mono-tabular text-[#071426]">{k.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#071426]">
            {lang === 'ar' ? 'توزيع المحتوى والتفاعل على المنصة' : 'Platform Content & Engagement Distribution'}
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#102C50" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#071426]">
              {lang === 'ar' ? 'آخر أنشطة المشرفين' : 'Recent Admin Activity Logs'}
            </h2>
            {canAccessSection(adminRole, 'audit') && (
              <button
                type="button"
                onClick={() => onNavigateSection('audit')}
                className="text-xs font-semibold text-[#8A6A10] hover:underline cursor-pointer"
              >
                {lang === 'ar' ? 'عرض السجل الكامل' : 'View All'}
              </button>
            )}
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-sm text-slate-500">
              {lang === 'ar' ? 'لا توجد عمليات مسجلة بعد.' : 'No administrative actions logged yet.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {auditLogs.slice(0, 8).map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#102C50]">{log.action}</span>
                    <span className="text-slate-400 truncate max-w-[140px]">{log.actorEmail}</span>
                  </div>
                  <p className="text-slate-600 line-clamp-1">{log.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
