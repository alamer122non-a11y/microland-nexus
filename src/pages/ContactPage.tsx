import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitPublicContactApi } from '../services/cmsApiService';
import { PORTAL_SECTIONS, contactFormSchema } from '../utils/nexusLogic';
import type { MessageType, PortalSection } from '../types/nexus';

const MESSAGE_TYPES: Array<{ value: MessageType; en: string; ar: string }> = [
  { value: 'General Inquiry', en: 'General Inquiry', ar: 'استفسار عام' },
  { value: 'Collaboration Request', en: 'Collaboration Request', ar: 'طلب تعاون' },
  { value: 'Strategic Partnership', en: 'Strategic Partnership', ar: 'شراكة استراتيجية' },
  { value: 'Service Request', en: 'Service Request', ar: 'طلب خدمات' },
  { value: 'Participation Invitation', en: 'Participation Invitation', ar: 'دعوة للمشاركة' },
  { value: 'Media Inquiry', en: 'Media Inquiry', ar: 'استفسار إعلامي' },
  { value: 'Feedback', en: 'Suggestion or Feedback', ar: 'مقترح أو ملاحظة' },
];

export function ContactPage() {
  const { lang, pick, settings } = useApp();

  const [section, setSection] = useState<PortalSection>('micro_land_group');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organization, setOrganization] = useState('');
  const [messageType, setMessageType] = useState<MessageType>('General Inquiry');
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [trackingCode, setTrackingCode] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsed = contactFormSchema.safeParse({
      section,
      fullName,
      email,
      phone,
      organization,
      messageType,
      subject,
      details,
    });

    if (!parsed.success) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى التأكد من ملء الاسم، البريد الإلكتروني الصحيح، الموضوع، وتفاصيل الرسالة (10 أحرف على الأقل).'
          : 'Please verify your name, valid email, subject, and message details (minimum 10 characters).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const saved = await submitPublicContactApi({
        section: parsed.data.section,
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        organization: parsed.data.organization,
        messageType: parsed.data.messageType,
        subject: parsed.data.subject,
        details: parsed.data.details,
      });
      setTrackingCode(saved.trackingCode);
      setFullName('');
      setEmail('');
      setPhone('');
      setOrganization('');
      setSubject('');
      setDetails('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذر حفظ الرسالة في الخادم. يرجى المحاولة مجدداً.'
            : 'Unable to submit your message right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white text-[#071426] min-h-[75vh]">
      <section className="bg-gradient-to-br from-[#071426] via-[#0B1D36] to-[#102C50] text-white py-14 border-b border-[#D4AF37]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
            {lang === 'ar' ? 'تواصل معنا' : 'Corporate Communications'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold">
            {lang === 'ar' ? 'بوابة التواصل والشراكات والاستفسارات' : 'Connect with MicroLand Nexus'}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-6">
            <div className="p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-5">
              <h2 className="text-lg font-bold text-[#071426]">
                {lang === 'ar' ? 'بيانات التواصل الرسمية' : 'Official Contact Channels'}
              </h2>
              <div className="space-y-4 text-sm text-slate-700">
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#8A6A10] mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</p>
                    <p className="text-slate-600">{settings.contactEmail}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#8A6A10] mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{lang === 'ar' ? 'الهاتف' : 'Phone'}</p>
                    <p className="text-slate-600 font-mono-tabular">{settings.contactPhone}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#8A6A10] mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{lang === 'ar' ? 'المقر الرئيسي' : 'Headquarters'}</p>
                    <p className="text-slate-600">{pick(settings.addressEn, settings.addressAr)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white space-y-6">
              {trackingCode ? (
                <div className="bg-[#F8FAFC] border border-emerald-200 rounded-xl p-6 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-700 font-bold text-base">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>
                      {lang === 'ar' ? 'تم استلام رسالتك وحفظها بنجاح' : 'Message Received & Logged'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600">
                    {lang === 'ar'
                      ? 'رقم المتابعة المرجعي الخاص بطلبك:'
                      : 'Your reference tracking code:'}
                  </p>
                  <p className="text-xl font-bold font-mono-tabular text-[#071426] bg-white px-4 py-2 rounded-lg w-fit border border-slate-200">
                    {trackingCode}
                  </p>
                  <button
                    type="button"
                    onClick={() => setTrackingCode(null)}
                    className="text-xs font-bold text-[#8A6A10] underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'إرسال رسالة جديدة' : 'Send Another Message'}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label htmlFor="c-section" className="block text-xs font-semibold mb-1.5">
                      {lang === 'ar' ? 'المسار المختص *' : 'Institutional Track *'}
                    </label>
                    <select
                      id="c-section"
                      value={section}
                      onChange={(e) => setSection(e.target.value as PortalSection)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      {PORTAL_SECTIONS.map((tr) => (
                        <option key={tr.id} value={tr.id}>
                          {lang === 'ar' ? `${tr.nameEn} — ${tr.nameAr}` : tr.nameEn}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="c-name" className="block text-xs font-semibold mb-1.5">
                        {lang === 'ar' ? 'الاسم الكامل *' : 'Full Name *'}
                      </label>
                      <input
                        id="c-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label htmlFor="c-email" className="block text-xs font-semibold mb-1.5">
                        {lang === 'ar' ? 'البريد الإلكتروني *' : 'Email Address *'}
                      </label>
                      <input
                        id="c-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label htmlFor="c-phone" className="block text-xs font-semibold mb-1.5">
                        {lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                      </label>
                      <input
                        id="c-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label htmlFor="c-org" className="block text-xs font-semibold mb-1.5">
                        {lang === 'ar' ? 'المؤسسة' : 'Organization'}
                      </label>
                      <input
                        id="c-org"
                        type="text"
                        value={organization}
                        onChange={(e) => setOrganization(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="c-type" className="block text-xs font-semibold mb-1.5">
                        {lang === 'ar' ? 'نوع الرسالة *' : 'Inquiry Type *'}
                      </label>
                      <select
                        id="c-type"
                        value={messageType}
                        onChange={(e) => setMessageType(e.target.value as MessageType)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#D4AF37]"
                      >
                        {MESSAGE_TYPES.map((mt) => (
                          <option key={mt.value} value={mt.value}>
                            {lang === 'ar' ? mt.ar : mt.en}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="c-subject" className="block text-xs font-semibold mb-1.5">
                        {lang === 'ar' ? 'الموضوع *' : 'Subject *'}
                      </label>
                      <input
                        id="c-subject"
                        type="text"
                        required
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="c-details" className="block text-xs font-semibold mb-1.5">
                      {lang === 'ar' ? 'تفاصيل الرسالة *' : 'Message Details *'}
                    </label>
                    <textarea
                      id="c-details"
                      rows={5}
                      required
                      value={details}
                      onChange={(e) => setDetails(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {errorMsg && <p className="text-xs text-rose-600 font-medium">{errorMsg}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-3 bg-[#D4AF37] text-[#071426] font-bold text-sm rounded-lg hover:bg-[#E5C158] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {submitting
                      ? lang === 'ar'
                        ? 'جارٍ الإرسال...'
                        : 'Sending...'
                      : lang === 'ar'
                        ? 'إرسال الرسالة'
                        : 'Submit Inquiry'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
