import { useState } from 'react';
import { Play, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { SafeImage } from '../components/SafeImage';
import { translateMediaCategory } from '../utils/nexusLogic';
import type { MediaAsset } from '../types/nexus';

export function MediaPage() {
  const { lang, pick, albums, media } = useApp();
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [lightboxItem, setLightboxItem] = useState<MediaAsset | null>(null);

  const categories = ['All', ...Array.from(new Set(media.map((m) => m.category)))];
  const visibleMedia = media.filter(
    (m) => selectedCategory === 'All' || m.category === selectedCategory,
  );

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-[#071426] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
          <p className="text-xs font-semibold text-[#D4AF37]">
            {lang === 'ar' ? 'معرض الوسائط' : 'Digital Media Archive'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'الألبومات والصور والتغطيات المرئية' : 'Albums, Photography & Video Coverage'}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
        {albums.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">{lang === 'ar' ? 'الألبومات المميزة' : 'Featured Albums'}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {albums.map((alb) => (
                <div
                  key={alb.id}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-[#F2F5F9]/60 grid grid-cols-1 sm:grid-cols-5"
                >
                  <div className="sm:col-span-2 aspect-[4/3] sm:aspect-auto">
                    <SafeImage src={alb.coverImage} alt={pick(alb.titleEn, alb.titleAr)} />
                  </div>
                  <div className="sm:col-span-3 p-5 flex flex-col justify-center space-y-2">
                    <span className="text-xs text-[#8A6A10] font-semibold">
                      {translateMediaCategory(alb.category, lang)}
                    </span>
                    <h3 className="text-base font-bold">{pick(alb.titleEn, alb.titleAr)}</h3>
                    <p className="text-xs text-slate-600">{pick(alb.descriptionEn, alb.descriptionAr)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <h2 className="text-xl font-bold">{lang === 'ar' ? 'مكتبة الوسائط' : 'Media Library'}</h2>
            <div className="flex flex-wrap items-center gap-1.5 bg-[#F2F5F9] p-1.5 rounded-lg">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    selectedCategory === cat ? 'bg-[#071426] text-white' : 'text-slate-600 hover:text-[#071426]'
                  }`}
                >
                  {translateMediaCategory(cat, lang)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleMedia.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="group text-start border border-slate-200 rounded-xl overflow-hidden bg-white cursor-pointer"
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                  <SafeImage
                    src={item.url}
                    alt={pick(item.titleEn, item.titleAr)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {item.mediaType === 'video' && (
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                      <Play className="w-10 h-10 text-white" aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-1">
                  <span className="text-xs text-slate-500">
                    {translateMediaCategory(item.category, lang)}
                  </span>
                  <h3 className="text-sm font-bold text-[#071426]">{pick(item.titleEn, item.titleAr)}</h3>
                  <p className="text-xs text-slate-600 line-clamp-1">{pick(item.captionEn, item.captionAr)}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pick(lightboxItem.titleEn, lightboxItem.titleAr)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="max-w-4xl w-full bg-[#071426] border border-white/15 rounded-xl overflow-hidden text-white">
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
              <div>
                <p className="text-sm font-bold">{pick(lightboxItem.titleEn, lightboxItem.titleAr)}</p>
                <p className="text-xs text-slate-400">
                  {translateMediaCategory(lightboxItem.category, lang)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              {lightboxItem.mediaType === 'video' ? (
                <video src={lightboxItem.url} controls className="w-full h-full" />
              ) : (
                <SafeImage
                  src={lightboxItem.url}
                  alt={pick(lightboxItem.titleEn, lightboxItem.titleAr)}
                  className="w-full h-full object-contain"
                />
              )}
            </div>
            <div className="px-5 py-3 text-xs text-slate-300">
              {pick(lightboxItem.captionEn, lightboxItem.captionAr)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
