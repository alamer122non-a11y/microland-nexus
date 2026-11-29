import { useApp } from '../contexts/AppContext';

export function ErrorStatusPage({
  code,
  navigate,
}: {
  code: 403 | 404 | 500;
  navigate: (to: string) => void;
}) {
  const { lang } = useApp();

  const copy = {
    403: {
      titleEn: 'Access Restricted',
      titleAr: 'صلاحية الوصول مقيدة',
      descEn: 'Your account does not hold the required administrative role to access this section.',
      descAr: 'حسابك لا يمتلك الصلاحية الإدارية المطلوبة للوصول إلى هذه الصفحة.',
    },
    404: {
      titleEn: 'Page Not Found',
      titleAr: 'الصفحة غير موجودة',
      descEn: 'The requested MicroLand Nexus resource could not be located or has moved.',
      descAr: 'المسار المطلوب غير متاح أو تم نقله ضمن منصة MicroLand Nexus.',
    },
    500: {
      titleEn: 'Service Interruption',
      titleAr: 'انقطاع مؤقت في الخدمة',
      descEn: 'An internal server condition prevented completing this request. Please try again.',
      descAr: 'حدث خلل تقني مؤقت أثناء معالجة الطلب. يرجى المحاولة مرة أخرى.',
    },
  }[code];

  return (
    <div className="min-h-[70vh] bg-[#F2F5F9] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <p className="text-3xl font-bold font-mono-tabular text-[#8A6A10]">{code}</p>
        <h1 className="text-xl font-bold text-[#071426]">
          {lang === 'ar' ? copy.titleAr : copy.titleEn}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {lang === 'ar' ? copy.descAr : copy.descEn}
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 bg-[#071426] text-white text-sm font-semibold rounded-lg hover:bg-[#102C50] transition-colors cursor-pointer"
        >
          {lang === 'ar' ? 'العودة إلى الرئيسية' : 'Return to Home'}
        </button>
      </div>
    </div>
  );
}
