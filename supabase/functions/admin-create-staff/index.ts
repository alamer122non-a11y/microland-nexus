// Supabase Edge Function: admin-create-staff
// Creates a confirmed Supabase Auth user and links it to public.admin_users in one step.
//
// Deploy from the project root (requires Supabase CLI + login with VPN):
//   npx supabase functions deploy admin-create-staff --project-ref tvxoexjjnksjsvcuukvx
//
// Required secrets (automatically provided by Supabase Edge Functions):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Never expose SUPABASE_SERVICE_ROLE_KEY to the browser.

import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const ALLOWED_ROLES = [
  'Platform Super Admin',
  'Micro Land Group Manager',
  'Sudan Esports Manager',
  'Conferences & Events Manager',
  'Content Editor',
];

const SUPER_ADMIN_ROLES = new Set(['Platform Super Admin', 'Super Admin']);

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function normalizeEmail(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password: string): string | null {
  if (password.length < 10) {
    return 'Password must be at least 10 characters long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase and lowercase letters and at least one digit.';
  }
  return null;
}

// Supabase JS admin API does not provide a direct getUserByEmail helper.
// The project has a small staff list, so paginate through Auth users when needed.
async function findAuthUserByEmail(
  admin: ReturnType<typeof createClient>,
  email: string,
): Promise<{ id: string; email?: string; user_metadata?: Record<string, unknown> } | null> {
  const perPage = 1000;
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw new Error(`Unable to inspect existing Auth users: ${error.message}`);
    const users = data?.users ?? [];
    const match = users.find((u: { email?: string | null }) => (u.email || '').toLowerCase() === email);
    if (match) {
      return {
        id: match.id,
        email: match.email || undefined,
        user_metadata: (match.user_metadata || {}) as Record<string, unknown>,
      };
    }
    if (users.length < perPage) break;
  }
  return null;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const authorization = req.headers.get('Authorization') || req.headers.get('authorization') || '';
    const token = authorization.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return jsonResponse({ error: 'Missing authorization token.' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey =
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
      Deno.env.get('SUPABASE_SECRET_KEY') ||
      Deno.env.get('SB_SECRET_KEY') ||
      '';
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Server is missing Supabase service configuration.' }, 500);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // 1. Validate the caller's JWT and confirm an active Super Admin role.
    const { data: userData, error: userError } = await admin.auth.getUser(token);
    const authUser = userData?.user;
    if (userError || !authUser) {
      return jsonResponse({ error: 'Invalid or expired session. Please sign in again.' }, 401);
    }

    const { data: actorRow, error: actorError } = await admin
      .from('admin_users')
      .select('id, email, role_id, is_active, deleted_at')
      .eq('auth_uid', authUser.id)
      .maybeSingle();
    if (actorError) {
      return jsonResponse({ error: `Unable to verify staff account: ${actorError.message}` }, 500);
    }
    if (!actorRow || actorRow.deleted_at || !actorRow.is_active) {
      return jsonResponse({ error: 'Only an active administrator can create staff accounts.' }, 403);
    }

    const { data: actorRole, error: actorRoleError } = await admin
      .from('admin_roles')
      .select('name, status, deleted_at')
      .eq('id', actorRow.role_id)
      .maybeSingle();
    if (actorRoleError) {
      return jsonResponse({ error: `Unable to verify administrator role: ${actorRoleError.message}` }, 500);
    }
    if (
      !actorRole ||
      actorRole.status !== 'Active' ||
      actorRole.deleted_at ||
      !SUPER_ADMIN_ROLES.has(actorRole.name)
    ) {
      return jsonResponse({ error: 'Only a Platform Super Admin can create staff accounts.' }, 403);
    }

    // 2. Validate request payload on the server.
    let rawBody: Record<string, unknown>;
    try {
      rawBody = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Invalid JSON body.' }, 400);
    }
    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return jsonResponse({ error: 'Invalid request body.' }, 400);
    }

    const email = normalizeEmail(rawBody.email);
    const displayName = typeof rawBody.displayName === 'string' ? rawBody.displayName.trim() : '';
    const role = typeof rawBody.role === 'string' ? rawBody.role.trim() : '';
    const password = typeof rawBody.password === 'string' ? rawBody.password : '';

    if (!isValidEmail(email)) {
      return jsonResponse({ error: 'Please provide a valid staff email address.' }, 400);
    }
    if (displayName.length < 2 || displayName.length > 100) {
      return jsonResponse({ error: 'Display name must be between 2 and 100 characters.' }, 400);
    }
    if (!ALLOWED_ROLES.includes(role)) {
      return jsonResponse({ error: `Unsupported staff role: ${role || '(empty)'}` }, 400);
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      return jsonResponse({ error: passwordError }, 400);
    }

    const { data: roleRow, error: roleError } = await admin
      .from('admin_roles')
      .select('id, name, status, deleted_at')
      .eq('name', role)
      .maybeSingle();
    if (roleError) {
      return jsonResponse({ error: `Unable to resolve role: ${roleError.message}` }, 500);
    }
    if (!roleRow || roleRow.status !== 'Active' || roleRow.deleted_at) {
      return jsonResponse({ error: `Role is not active or does not exist: ${role}` }, 400);
    }

    // 3. Check public.admin_users for duplicate / pre-authorized / soft-deleted rows.
    const { data: existingStaff, error: existingError } = await admin
      .from('admin_users')
      .select('id, email, auth_uid, deleted_at, created_by')
      .ilike('email', email)
      .maybeSingle();
    if (existingError) {
      return jsonResponse({ error: `Unable to check existing staff: ${existingError.message}` }, 500);
    }
    if (existingStaff && !existingStaff.deleted_at && existingStaff.auth_uid) {
      return jsonResponse({ error: 'A staff account with this email already exists.' }, 409);
    }

    // 4. Create the Auth user (confirmed immediately) or reuse an unlinked Auth user
    //    only when a matching pre-authorized/soft-deleted staff row exists.
    let authUserId: string;
    let createdNewAuthUser = false;

    const { data: createdAuth, error: createAuthError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName, role },
    });

    if (createAuthError || !createdAuth.user) {
      const message = createAuthError?.message || 'Unable to create the authentication user.';
      const alreadyExists = /already|exists|registered/i.test(message);

      if (alreadyExists && existingStaff) {
        const existingAuth = await findAuthUserByEmail(admin, email);
        if (!existingAuth) {
          return jsonResponse(
            { error: 'A Supabase Auth user already exists for this email, but could not be located.' },
            409,
          );
        }

        // Ensure this Auth user is not linked to another active staff record.
        const { data: linkedStaff, error: linkedError } = await admin
          .from('admin_users')
          .select('id, email, deleted_at')
          .eq('auth_uid', existingAuth.id)
          .maybeSingle();
        if (linkedError) {
          return jsonResponse({ error: `Unable to inspect linked staff: ${linkedError.message}` }, 500);
        }
        if (linkedStaff && linkedStaff.id !== existingStaff.id && !linkedStaff.deleted_at) {
          return jsonResponse(
            { error: 'This email Auth user is already linked to another active staff account.' },
            409,
          );
        }

        const { data: updatedAuth, error: updateAuthError } = await admin.auth.admin.updateUserById(
          existingAuth.id,
          {
            password,
            email_confirm: true,
            user_metadata: {
              ...(existingAuth.user_metadata || {}),
              display_name: displayName,
              role,
            },
          },
        );
        if (updateAuthError || !updatedAuth.user) {
          return jsonResponse(
            {
              error:
                updateAuthError?.message ||
                'Unable to update the existing authentication user for this email.',
            },
            409,
          );
        }
        authUserId = updatedAuth.user.id;
      } else {
        return jsonResponse({ error: message }, alreadyExists ? 409 : 400);
      }
    } else {
      authUserId = createdAuth.user.id;
      createdNewAuthUser = true;
    }

    // 5. Insert or reactivate the staff record bound to the Auth user.
    const actorEmail = actorRow.email || authUser.email || 'platform-super-admin';
    const staffPatch = {
      auth_uid: authUserId,
      email,
      display_name: displayName,
      role_id: roleRow.id,
      auth_source: 'local',
      is_active: true,
      status: 'Active',
      deleted_at: null,
      updated_by: actorEmail,
    };

    let savedStaff: {
      id: string;
      email: string;
      display_name: string;
      role_id: string;
      is_active: boolean;
      created_at: string;
    } | null = null;

    if (existingStaff) {
      const { data: updatedStaff, error: updateStaffError } = await admin
        .from('admin_users')
        .update(staffPatch)
        .eq('id', existingStaff.id)
        .select('id, email, display_name, role_id, is_active, created_at')
        .single();
      if (updateStaffError) {
        if (createdNewAuthUser) {
          await admin.auth.admin.deleteUser(authUserId).catch(() => null);
        }
        return jsonResponse(
          { error: `Unable to activate staff record: ${updateStaffError.message}` },
          500,
        );
      }
      savedStaff = updatedStaff;
    } else {
      const staffId = `adm-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
      const { data: insertedStaff, error: insertStaffError } = await admin
        .from('admin_users')
        .insert({
          id: staffId,
          ...staffPatch,
          created_by: actorEmail,
        })
        .select('id, email, display_name, role_id, is_active, created_at')
        .single();
      if (insertStaffError) {
        if (createdNewAuthUser) {
          await admin.auth.admin.deleteUser(authUserId).catch(() => null);
        }
        return jsonResponse(
          { error: `Unable to save staff record: ${insertStaffError.message}` },
          500,
        );
      }
      savedStaff = insertedStaff;
    }

    if (!savedStaff) {
      if (createdNewAuthUser) {
        await admin.auth.admin.deleteUser(authUserId).catch(() => null);
      }
      return jsonResponse({ error: 'Unable to save staff record.' }, 500);
    }

    // 6. Audit log (best-effort; account creation already succeeded).
    const { error: auditError } = await admin.from('admin_activity_logs').insert({
      id: `log-${crypto.randomUUID().slice(0, 12)}`,
      actor_id: actorRow.id,
      actor_email: actorEmail,
      action: 'CREATE_STAFF',
      entity_type: 'admin_users',
      entity_id: savedStaff.id,
      summary: `Created and activated staff account ${email} as ${roleRow.name}`,
    });
    if (auditError) {
      console.warn(`[admin-create-staff] Audit log failed: ${auditError.message}`);
    }

    return jsonResponse(
      {
        user: {
          uid: savedStaff.id,
          email: savedStaff.email,
          displayName: savedStaff.display_name,
          role: roleRow.name,
          isActive: Boolean(savedStaff.is_active),
          authSource: 'local',
          createdAt: savedStaff.created_at,
        },
      },
      201,
    );
  } catch (err) {
    console.error('[admin-create-staff] Unexpected error:', err);
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Unexpected server error.' },
      500,
    );
  }
});
