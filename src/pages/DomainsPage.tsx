import { useApp } from '../contexts/AppContext';
import { DomainIcon } from '../components/DomainIcon';

export function DomainsPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, domains } = useApp();

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-[#071426] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
          <p className="text-xs font-semibold text-[#D4AF37]">
            {lang === 'ar' ? 'مجالات العمل والابتكار' : 'Our Work Domains'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'القطاعات التقنية والتخصصات التنفيذية' : 'Specialized Capabilities & Practice Areas'}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {domains.map((dom, index) => (
            <div
              key={dom.id}
              className="p-7 rounded-xl border border-slate-200 bg-[#F2F5F9]/60 flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <span className="text-xs font-mono-tabular font-semibold text-[#8A6A10]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h2 className="text-xl font-bold text-[#071426]">{pick(dom.titleEn, dom.titleAr)}</h2>
                </div>
                <div className="p-3 rounded-lg bg-[#071426] text-[#D4AF37] shrink-0">
                  <DomainIcon name={dom.iconName} className="w-6 h-6" />
                </div>
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">
                {pick(dom.descriptionEn, dom.descriptionAr)}
              </p>
            </div>
          ))}
        </div>

        <div className="bg-[#071426] text-white rounded-xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold">
              {lang === 'ar' ? 'تعاون معنا في أحد هذه المجالات' : 'Looking to Partner in One of These Domains?'}
            </h2>
            <p className="text-sm text-slate-300 mt-1">
              {lang === 'ar'
                ? 'اطلب استشارة تقنية أو عرض شراكة عبر مكتب التواصل المؤسسي.'
                : 'Reach out to our domain leads for enterprise proposals and joint initiatives.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="px-5 py-2.5 bg-[#D4AF37] text-[#071426] text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 hover:bg-[#E5C158] cursor-pointer"
          >
            {lang === 'ar' ? 'تواصل الآن' : 'Contact Domain Desk'}
          </button>
        </div>
      </section>
    </div>
  );
}
