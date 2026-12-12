import type { APIRoute } from 'astro';
import { getAdminSession, isUsingDefaultCredentials } from '../../../lib/auth';

export const GET: APIRoute = async ({ cookies }) => {
  const session = getAdminSession(cookies);
  return new Response(
    JSON.stringify({
      authenticated: Boolean(session),
      email: session?.email ?? null,
      isDefaultCredentials: session ? isUsingDefaultCredentials() : false
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    }
  );
};
