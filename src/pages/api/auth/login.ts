import type { APIRoute } from 'astro';
import {
  authenticateAdmin,
  checkLoginRateLimit,
  clearLoginRateLimit,
  createSessionToken,
  recordLoginFailure,
  setSessionCookie
} from '../../../lib/auth';

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export const POST: APIRoute = async ({ request, cookies, clientAddress }) => {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || clientAddress || 'local';
  const rate = checkLoginRateLimit(ip);
  if (!rate.allowed) {
    return json(
      { error: `Too many login attempts. Try again in ${rate.retryAfterSec ?? 60} seconds.` },
      429
    );
  }

  let body: { email?: string; password?: string; rememberMe?: boolean };
  try {
    body = (await request.json()) as { email?: string; password?: string; rememberMe?: boolean };
  } catch {
    return json({ error: 'Invalid JSON request body.' }, 400);
  }

  const email = (body.email || '').trim();
  const password = body.password || '';
  const rememberMe = body.rememberMe !== false;
  if (!email || !password) {
    return json({ error: 'Email and password are required.' }, 400);
  }

  const admin = authenticateAdmin(email, password);
  if (!admin) {
    recordLoginFailure(ip);
    return json({ error: 'Invalid email or password.' }, 401);
  }

  clearLoginRateLimit(ip);
  const token = createSessionToken(admin.id, admin.email, rememberMe);
  setSessionCookie(cookies, request, token, rememberMe);

  return json({ ok: true, email: admin.email, rememberMe });
};
