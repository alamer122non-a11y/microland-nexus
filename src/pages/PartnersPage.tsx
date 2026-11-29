import { ExternalLink } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { sanitizeExternalUrl } from '../utils/nexusLogic';

export function PartnersPage({ navigate }: { navigate: (to: string) => void }) {
  const { lang, pick, partners } = useApp();

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-[#071426] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
          <p className="text-xs font-semibold text-[#D4AF37]">
            {lang === 'ar' ? 'شركاؤنا' : 'Strategic Partners'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'المؤسسات والجهات المتعاونة مع MicroLand' : 'Institutional & Technology Ecosystem'}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {partners.map((p) => {
            const safeUrl = sanitizeExternalUrl(p.websiteUrl);
            return (
              <div
                key={p.id}
                className="p-6 rounded-xl border border-slate-200 bg-[#F2F5F9]/60 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm font-bold font-mono-tabular text-[#102C50]">{p.logoText}</span>
                    <span className="text-xs text-slate-500">
                      {pick(p.partnershipTypeEn, p.partnershipTypeAr)}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[#071426]">{pick(p.nameEn, p.nameAr)}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {pick(p.descriptionEn, p.descriptionAr)}
                  </p>
                </div>
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C50] hover:text-[#8A6A10]"
                  >
                    <span>{lang === 'ar' ? 'الموقع الرسمي' : 'Partner Website'}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            );
          })}
        </div>

        <div className="border border-slate-200 rounded-xl p-8 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-lg font-bold">
              {lang === 'ar' ? 'انضم إلى منظومة شركاء MicroLand' : 'Interested in a Strategic Partnership?'}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {lang === 'ar'
                ? 'أرسل طلب شراكة استراتيجية عبر بوابة التواصل المؤسسي.'
                : 'Submit a partnership inquiry directly to our alliances desk.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="px-5 py-2.5 bg-[#071426] text-white text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'ar' ? 'تقديم طلب شراكة' : 'Submit Partnership Request'}
          </button>
        </div>
      </section>
    </div>
  );
}
