// Supabase Edge Function: notify-audio-registration
// Sends an email notification to ALL active staff/supervisors whenever a new
// audio course registration is submitted.
//
// Deploy from the project root (requires Supabase CLI + login with VPN):
//   npx supabase functions deploy notify-audio-registration --project-ref tvxoexjjnksjsvcuukvx
//
// Required secrets (set in Supabase Dashboard -> Edge Functions -> Secrets):
//   RESEND_API_KEY   (preferred)  + optional RESEND_FROM
//   BREVO_API_KEY    (alternative) + MAIL_FROM_EMAIL / MAIL_FROM_NAME
// Supabase automatically provides SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
// Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.

import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface RegistrationRow {
  id: string;
  registration_code: string;
  full_name: string;
  email: string;
  phone: string;
  organization: string | null;
  city: string | null;
  course_id: string | null;
  course_interest: string;
  approval_status: string;
  created_at: string;
}

interface AdminRow {
  email: string;
  display_name: string | null;
  role_id: string;
}

interface RoleRow {
  id: string;
  name: string;
  status: string | null;
  deleted_at: string | null;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildMessage(registration: RegistrationRow) {
  const createdLabel = new Date(registration.created_at || Date.now()).toLocaleString('ar-SD', {
    timeZone: 'Africa/Khartoum',
  });
  const fullName = registration.full_name || '-';
  const email = registration.email || '-';
  const phone = registration.phone || '-';
  const city = registration.city || '-';
  const organization = registration.organization || '-';
  const course = registration.course_interest || registration.course_id || '-';
  const code = registration.registration_code || '-';
  const adminUrl = (Deno.env.get('ADMIN_APP_URL') || 'https://microland-nexus.com/admin').trim();

  const subject = `تسجيل جديد في الدورات المسموعة: ${fullName} — ${course}`;

  const rows: Array<[string, string]> = [
    ['الاسم الكامل', fullName],
    ['البريد الإلكتروني', email],
    ['رقم الهاتف', phone],
    ['المدينة', city],
    ['الجهة / المؤسسة', organization],
    ['الدورة المسجلة', course],
    ['رمز التسجيل', code],
    ['وقت التسجيل', createdLabel],
  ];

  const rowsHtml = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:700;color:#071426;width:38%;">${escapeHtml(label)}</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#071426;">${escapeHtml(value)}</td>
        </tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <body style="margin:0;padding:24px;background:#f1f5f9;font-family:Tahoma,Arial,sans-serif;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">
      <div style="background:#071426;color:#ffffff;padding:20px 24px;">
        <div style="font-size:12px;color:#D4AF37;font-weight:700;margin-bottom:6px;">MicroLand Nexus — الدورات المسموعة</div>
        <h1 style="margin:0;font-size:19px;line-height:1.5;">تسجيل جديد بانتظار موافقة المشرف</h1>
      </div>
      <div style="padding:20px 24px;color:#071426;font-size:14px;line-height:1.7;">
        <p style="margin:0 0 14px;">تم استلام طلب تسجيل جديد في الدورات المسموعة. يرجى مراجعة الطلب من لوحة التحكم ثم الموافقة عليه وتعيين كلمة مرور للمسجّل.</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">${rowsHtml}</table>
        <p style="margin:18px 0 0;">
          <a href="${escapeHtml(adminUrl)}" style="display:inline-block;background:#D4AF37;color:#071426;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:8px;">فتح لوحة تحكم المشرفين</a>
        </p>
      </div>
      <div style="padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;direction:ltr;text-align:left;">
        New audio course registration received: ${escapeHtml(fullName)} (${escapeHtml(email)}) — ${escapeHtml(course)} — ${escapeHtml(code)}.
      </div>
    </div>
  </body>
</html>`;

  const text = [
    'MicroLand Nexus - New Audio Course Registration',
    `Name: ${fullName}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `City: ${city}`,
    `Organization: ${organization}`,
    `Course: ${course}`,
    `Registration code: ${code}`,
    `Submitted at: ${createdLabel}`,
    `Review in dashboard: ${adminUrl}`,
  ].join('\n');

  return { subject, html, text };
}

async function sendViaResend(
  apiKey: string,
  from: string,
  to: string,
  message: { subject: string; html: string; text: string },
): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: message.subject,
      html: message.html,
      text: message.text,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Resend error ${res.status}: ${body.slice(0, 300)}`);
  }
}

async function sendViaBrevo(
  apiKey: string,
  senderName: string,
  senderEmail: string,
  to: string,
  message: { subject: string; html: string; text: string },
): Promise<void> {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to }],
      subject: message.subject,
      htmlContent: message.html,
      textContent: message.text,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Brevo error ${res.status}: ${body.slice(0, 300)}`);
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    }

    const registrationId = typeof body?.registrationId === 'string' ? body.registrationId.trim() : '';
    if (!registrationId || registrationId.length > 80) {
      return jsonResponse({ error: 'registrationId is required.' }, 400);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    let serviceRoleKey =
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
      Deno.env.get('SUPABASE_SECRET_KEY') ||
      Deno.env.get('SB_SECRET_KEY') ||
      '';
    if (!serviceRoleKey) {
      const secretKeysRaw = Deno.env.get('SUPABASE_SECRET_KEYS') || '';
      if (secretKeysRaw) {
        try {
          const parsed = JSON.parse(secretKeysRaw) as Record<string, unknown>;
          const candidate = parsed?.default ?? Object.values(parsed)[0];
          if (typeof candidate === 'string') serviceRoleKey = candidate;
        } catch {
          // Ignore malformed JSON; reported below as missing configuration.
        }
      }
    }
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Server is missing Supabase service configuration.' }, 500);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: registration, error: regError } = await admin
      .from('audio_course_registrations')
      .select(
        'id, registration_code, full_name, email, phone, organization, city, course_id, course_interest, approval_status, created_at',
      )
      .eq('id', registrationId)
      .is('deleted_at', null)
      .maybeSingle();
    if (regError) {
      return jsonResponse({ error: `Unable to load registration: ${regError.message}` }, 500);
    }
    if (!registration) {
      return jsonResponse({ error: 'Registration not found.' }, 404);
    }
    // Only notify for fresh pending requests so the endpoint cannot be replayed to spam supervisors.
    const regRecord = registration as RegistrationRow;
    const createdMs = Date.parse(regRecord.created_at || '');
    const isFresh = Number.isFinite(createdMs) && Date.now() - createdMs <= 48 * 60 * 60 * 1000;
    if (regRecord.approval_status !== 'Pending' || !isFresh) {
      return jsonResponse({
        ok: true,
        skipped: true,
        reason: 'ALREADY_REVIEWED_OR_EXPIRED',
        sent: 0,
        failed: 0,
      });
    }

    const [{ data: adminRows, error: adminError }, { data: roleRows, error: roleError }] = await Promise.all([
      admin
        .from('admin_users')
        .select('email, display_name, role_id')
        .is('deleted_at', null)
        .eq('is_active', true),
      admin.from('admin_roles').select('id, name, status, deleted_at'),
    ]);
    if (adminError) {
      return jsonResponse({ error: `Unable to load supervisors: ${adminError.message}` }, 500);
    }
    if (roleError) {
      return jsonResponse({ error: `Unable to load roles: ${roleError.message}` }, 500);
    }

    const activeRoleIds = new Set(
      ((roleRows || []) as RoleRow[])
        .filter((role) => role.status === 'Active' && !role.deleted_at)
        .map((role) => role.id),
    );
    const recipients = Array.from(
      new Set(
        ((adminRows || []) as AdminRow[])
          .filter((row) => activeRoleIds.has(row.role_id) && typeof row.email === 'string')
          .map((row) => row.email.trim().toLowerCase())
          .filter((email) => email.includes('@')),
      ),
    );

    if (recipients.length === 0) {
      return jsonResponse({ ok: false, skipped: true, reason: 'NO_ADMIN_RECIPIENTS', sent: 0, failed: 0 });
    }

    const resendKey = (Deno.env.get('RESEND_API_KEY') || '').trim();
    const brevoKey = (Deno.env.get('BREVO_API_KEY') || '').trim();
    if (!resendKey && !brevoKey) {
      console.warn('[notify-audio-registration] No email provider configured (RESEND_API_KEY / BREVO_API_KEY).');
      return jsonResponse({
        ok: false,
        skipped: true,
        reason: 'MAIL_NOT_CONFIGURED',
        recipients: recipients.length,
        sent: 0,
        failed: 0,
      });
    }

    const message = buildMessage(registration as RegistrationRow);
    const resendFrom =
      (Deno.env.get('RESEND_FROM') || '').trim() || 'MicroLand Nexus <onboarding@resend.dev>';
    const brevoFromEmail =
      (Deno.env.get('MAIL_FROM_EMAIL') || '').trim() || 'notifications@microland-nexus.com';
    const brevoFromName = (Deno.env.get('MAIL_FROM_NAME') || '').trim() || 'MicroLand Nexus';

    const results = await Promise.allSettled(
      recipients.map((email) =>
        resendKey
          ? sendViaResend(resendKey, resendFrom, email, message)
          : sendViaBrevo(brevoKey, brevoFromName, brevoFromEmail, email, message),
      ),
    );

    const failures = results
      .map((result, index) => ({ result, email: recipients[index] }))
      .filter((entry) => entry.result.status === 'rejected')
      .map((entry) => ({
        email: entry.email,
        error:
          entry.result.status === 'rejected' && entry.result.reason instanceof Error
            ? entry.result.reason.message
            : 'Send failed',
      }));

    if (failures.length > 0) {
      console.warn('[notify-audio-registration] Some emails failed:', failures);
    }

    return jsonResponse({
      ok: failures.length < recipients.length,
      provider: resendKey ? 'resend' : 'brevo',
      recipients: recipients.length,
      sent: recipients.length - failures.length,
      failed: failures.length,
      failures: failures.slice(0, 5),
    });
  } catch (err) {
    console.error('[notify-audio-registration] Unexpected error:', err);
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500,
    );
  }
});
