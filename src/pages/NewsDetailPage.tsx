import { useState } from 'react';
import { ArrowLeft, Check, Share2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  parseStructuredContent,
  translateAuthorName,
  translateDateLabel,
  translateNewsContentType,
  translateNewsTag,
} from '../utils/nexusLogic';
import { SafeImage } from '../components/SafeImage';
import { NewsVideoPlayer } from '../components/NewsVideoPlayer';
import { resolveNewsVideoPlayback } from '../utils/courseMedia';

export function NewsDetailPage({ slug, navigate }: { slug: string; navigate: (to: string) => void }) {
  const { lang, pick, news } = useApp();
  const [copied, setCopied] = useState(false);

  const article = news.find((n) => n.slug === slug && n.status === 'Published');

  if (!article) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#071426]">
          {lang === 'ar' ? 'الخبر غير موجود' : 'Article Not Found'}
        </h1>
        <button
          type="button"
          onClick={() => navigate('/news')}
          className="px-5 py-2.5 bg-[#071426] text-white text-sm font-semibold rounded-lg cursor-pointer"
        >
          {lang === 'ar' ? 'العودة إلى مركز الأخبار' : 'Back to Newsroom'}
        </button>
      </div>
    );
  }

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: pick(article.titleEn, article.titleAr), url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const bodyText = pick(article.contentEn, article.contentAr);
  const contentBlocks = parseStructuredContent(bodyText);
  const videoPlayback = resolveNewsVideoPlayback(article.videoUrl);
  const inlineVideo = videoPlayback && videoPlayback.mode !== 'link' ? videoPlayback : null;
  const externalVideo = videoPlayback && videoPlayback.mode === 'link' ? videoPlayback : null;

  return (
    <article className="bg-white text-[#071426] py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <button
          type="button"
          onClick={() => navigate('/news')}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C50] hover:text-[#8A6A10] cursor-pointer"
        >
          <ArrowLeft className={`w-4 h-4 ${lang === 'ar' ? 'rotate-180' : ''}`} aria-hidden="true" />
          <span>{lang === 'ar' ? 'العودة إلى مركز الأخبار' : 'Back to Newsroom'}</span>
        </button>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{translateNewsContentType(article.contentType, lang)}</span>
            <span aria-hidden="true">·</span>
            <span>{pick(article.categoryEn, article.categoryAr)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{translateDateLabel(article.publishedAt, lang)}</span>
            <span aria-hidden="true">·</span>
            <span>{translateAuthorName(article.authorName, lang)}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-bold leading-tight" style={{ textWrap: 'balance' }}>
            {pick(article.titleEn, article.titleAr)}
          </h1>

          <p className="text-lg text-slate-600 leading-relaxed">
            {pick(article.subtitleEn, article.subtitleAr)}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-[#F2F5F9] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>
                {copied
                  ? lang === 'ar'
                    ? 'تم نسخ الرابط'
                    : 'Link Copied'
                  : lang === 'ar'
                    ? 'مشاركة الخبر'
                    : 'Share Article'}
              </span>
            </button>
          </div>
        </header>

        {inlineVideo ? (
          <div className="space-y-2">
            <NewsVideoPlayer
              url={inlineVideo.src}
              poster={article.coverImage}
              title={pick(article.titleEn, article.titleAr)}
            />
            <p className="text-[11px] text-slate-500 text-center">
              {lang === 'ar'
                ? 'تشغيل مباشر داخل الخبر — يمكنك استخدام جميع أزرار التحكم (تشغيل، إيقاف، تقديم، صوت، سرعة العرض، ملء الشاشة).'
                : 'Plays inline within the article — use all controls (play, pause, seek, volume, speed, fullscreen).'}
            </p>
          </div>
        ) : (
          <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <SafeImage src={article.coverImage} alt={pick(article.titleEn, article.titleAr)} />
          </div>
        )}

        {externalVideo && (
          <NewsVideoPlayer
            url={externalVideo.src}
            poster={article.coverImage}
            title={pick(article.titleEn, article.titleAr)}
          />
        )}

        <div className="prose prose-slate max-w-none space-y-5 text-base leading-8 text-slate-800">
          {contentBlocks.map((block, i) =>
            block.type === 'list' ? (
              <ul key={i} className="list-disc ps-6 space-y-2">
                {block.items.map((segments, idx) => (
                  <li key={idx}>
                    {segments.map((seg, sIdx) =>
                      seg.bold ? (
                        <strong key={sIdx} className="font-semibold text-[#071426]">
                          {seg.text}
                        </strong>
                      ) : (
                        <span key={sIdx}>{seg.text}</span>
                      ),
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p key={i}>
                {block.segments.map((seg, sIdx) =>
                  seg.bold ? (
                    <strong key={sIdx} className="font-semibold text-[#071426]">
                      {seg.text}
                    </strong>
                  ) : (
                    <span key={sIdx}>{seg.text}</span>
                  ),
                )}
              </p>
            ),
          )}
        </div>

        {article.tags && article.tags.length > 0 && (
          <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-[#071426]">
              {lang === 'ar' ? 'الكلمات المفتاحية:' : 'Keywords:'}
            </span>
            <span>{article.tags.map((tag) => translateNewsTag(tag, lang)).join(' · ')}</span>
          </div>
        )}
      </div>
    </article>
  );
}
