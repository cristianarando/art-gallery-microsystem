import { defineMiddleware } from 'astro:middleware';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function isPublicSeoPagePath(pathname: string): boolean {
  return (
    pathname === '/exhibitions' ||
    pathname === '/artists' ||
    pathname.startsWith('/artwork/') ||
    pathname.startsWith('/exhibition/') ||
    pathname.startsWith('/artist/')
  );
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { request, url } = context;
  const method = request.method.toUpperCase();

  if (!SAFE_METHODS.has(method)) {
    const secFetchSite = request.headers.get('sec-fetch-site');
    if (secFetchSite === 'cross-site') {
      return new Response(JSON.stringify({ error: 'Cross-site request forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const originHeader = request.headers.get('origin');
    if (originHeader) {
      const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
      const hostHeader = forwardedHost || request.headers.get('host');
      const allowedExtra = process.env.ALLOWED_ORIGIN?.trim();

      try {
        const originUrl = new URL(originHeader);
        const matchesHost = Boolean(hostHeader && originUrl.host === hostHeader);
        const matchesExtra = Boolean(allowedExtra && originUrl.origin === allowedExtra);
        if (!matchesHost && !matchesExtra) {
          return new Response(JSON.stringify({ error: 'Cross-origin request forbidden' }), {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
          });
        }
      } catch {
        return new Response(JSON.stringify({ error: 'Invalid Origin header' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }
  }

  const response = await next();
  const headers = new Headers(response.headers);

  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'SAMEORIGIN');

  const pathname = url.pathname;
  const isApi = pathname.startsWith('/api/');
  const isUploads = pathname.startsWith('/api/uploads/');
  const isVercelPreview = process.env.VERCEL_ENV === 'preview';

  if (isVercelPreview || pathname.startsWith('/admin') || (isApi && !isUploads)) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  } else if (method === 'GET' && response.status === 200 && isPublicSeoPagePath(pathname)) {
    if (!headers.has('Cache-Control')) {
      headers.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
});
