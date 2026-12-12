import type { APIRoute } from 'astro';
import { requireAdmin, updateAdminPassword } from '../../../lib/auth';
import { isDemoMode } from '../../../lib/db';

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = requireAdmin(cookies);
  if ('errorResponse' in auth) return auth.errorResponse;

  if (isDemoMode()) {
    return new Response(
      JSON.stringify({ error: 'Password changes are disabled in Live Demo mode.' }),
      {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = (await request.json()) as { currentPassword?: string; newPassword?: string };
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const res = updateAdminPassword(
    auth.session.adminId,
    body.currentPassword || '',
    body.newPassword || ''
  );
  if (!res.ok) {
    return new Response(JSON.stringify({ error: res.error }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
};
