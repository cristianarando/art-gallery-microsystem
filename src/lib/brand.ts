export interface ResolvedBrandOgImage {
  url: string;
  width?: number;
  height?: number;
  type?: string;
}

const BRAND_KIND_REGEX =
  /\b(gallery|galer[ií]a|museum|museo|atelier|studio|foundation|fundaci[oó]n|collection|colecci[oó]n|house|kunsthalle|space)\b/i;

function escapeXmlChar(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Formats a gallery brand name without duplicating "Gallery" when the brand
 * already includes an institutional noun (e.g. "Museo Solís", "Aurelia" -> "Aurelia Gallery").
 */
export function formatBrandDisplayName(brand: string): string {
  const trimmed = String(brand || '').trim();
  if (!trimmed) return 'Gallery';
  return BRAND_KIND_REGEX.test(trimmed) ? trimmed : `${trimmed} Gallery`;
}

/**
 * Extracts the uppercase initial character for generated monograms and /favicon.svg.
 */
export function getBrandInitial(brand: string): string {
  const trimmed = String(brand || '').trim();
  if (!trimmed) return 'G';
  const match = trimmed.normalize('NFC').match(/[\p{L}\p{N}]/u);
  return match ? match[0].toLocaleUpperCase() : 'G';
}

/**
 * Produces a 3-letter ASCII SKU prefix from the gallery brand name.
 */
export function getBrandSkuPrefix(brand: string): string {
  const clean = String(brand || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  return clean.slice(0, 3) || 'ART';
}

/**
 * Validates custom brand asset URLs (logo, favicon, default OG card).
 * Empty string clears any custom asset and reverts to automatic monogram / default artwork.
 */
export function isValidBrandAssetUrl(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  if (/[\s\u0000-\u001f"'<>]/.test(trimmed)) return false;

  if (trimmed.startsWith('/api/uploads/')) {
    return /^\/api\/uploads\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//') && !trimmed.includes('..') && /^\/[a-zA-Z0-9._/-]+$/.test(trimmed);
  }
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    try {
      const parsed = new URL(trimmed);
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Guesses MIME type from a URL pathname extension (ignoring query strings or hashes).
 */
export function guessImageMime(url: string): string | undefined {
  const clean = String(url || '').trim().split('#')[0].split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  if (clean.endsWith('.svg')) return 'image/svg+xml';
  if (clean.endsWith('.ico')) return 'image/x-icon';
  return undefined;
}

/**
 * Generates an adaptive SVG favicon matching the gallery's obsidian & warm brass palette.
 */
export function buildDynamicFaviconSvg(brand: string): string {
  const initial = getBrandInitial(brand);
  if (initial === 'A') {
    return [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
      '  <rect x="0" y="0" width="64" height="64" rx="14" fill="#171615" />',
      '  <rect x="4.5" y="4.5" width="55" height="55" rx="10" fill="none" stroke="#9A7B4F" stroke-opacity="0.72" stroke-width="1.5" />',
      '  <path d="M17.5 48.5L32 14.5L46.5 48.5" fill="none" stroke="#F9F8F5" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" />',
      '  <path d="M22.5 37.5H41.5" fill="none" stroke="#9A7B4F" stroke-width="3.2" stroke-linecap="round" />',
      '  <path d="M14 48.5H21.5M42.5 48.5H50" fill="none" stroke="#F9F8F5" stroke-width="2.6" stroke-linecap="round" />',
      '</svg>'
    ].join('\n');
  }

  const escaped = escapeXmlChar(initial);
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">',
    '  <rect x="0" y="0" width="64" height="64" rx="14" fill="#171615" />',
    '  <rect x="4.5" y="4.5" width="55" height="55" rx="10" fill="none" stroke="#9A7B4F" stroke-opacity="0.72" stroke-width="1.5" />',
    `  <text x="32" y="42" text-anchor="middle" fill="#F9F8F5" font-family="Georgia, 'Palatino Linotype', 'Times New Roman', serif" font-weight="600" font-size="35">${escaped}</text>`,
    '  <path d="M20 49.5H44" fill="none" stroke="#9A7B4F" stroke-width="2.4" stroke-linecap="round" />',
    '</svg>'
  ].join('\n');
}

/**
 * Resolves the OpenGraph image URL & optional metadata for home/directory pages.
 * Rebranded galleries without a custom OG card automatically fall back to the active exhibition cover.
 */
export function resolveBrandOgImage(
  settings: { brand: string; ogImageUrl?: string },
  fallbackCover?: string
): ResolvedBrandOgImage {
  const customOg = String(settings.ogImageUrl || '').trim();
  if (customOg) {
    return {
      url: customOg,
      type: guessImageMime(customOg)
    };
  }
  if (String(settings.brand || '').trim().toLowerCase() === 'aurelia') {
    return {
      url: '/og-default.png',
      width: 1200,
      height: 630,
      type: 'image/png'
    };
  }
  const cover = String(fallbackCover || '').trim();
  if (cover) {
    return {
      url: cover,
      type: guessImageMime(cover)
    };
  }
  return {
    url: '/og-default.png',
    width: 1200,
    height: 630,
    type: 'image/png'
  };
}
