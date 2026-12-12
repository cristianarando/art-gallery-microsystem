import { defineMiddleware } from 'astro:middleware';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const onRequest = defineMiddleware(async (context, next) => {
  const { request } = context;

  if (!SAFE_METHODS.has(request.method.toUpperCase())) {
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

  return next();
});
