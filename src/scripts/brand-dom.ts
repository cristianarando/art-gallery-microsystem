import { getBrandInitial, guessImageMime, isValidBrandAssetUrl } from '../lib/brand';

const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string>
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, v);
  }
  return el;
}

/**
 * Replaces the child content of a brand-mark container with either the custom logo <img>
 * or the adaptive geometric / serif monogram <svg>.
 */
export function renderBrandMarkInto(
  container: HTMLElement | null,
  brand: string,
  logoUrl = ''
): void {
  if (!container) return;
  const cleanLogo = isValidBrandAssetUrl(logoUrl) ? logoUrl.trim() : '';

  if (cleanLogo) {
    const img = document.createElement('img');
    img.className = 'brand-logo-img';
    img.src = cleanLogo;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.decoding = 'async';
    container.replaceChildren(img);
    return;
  }

  const initial = getBrandInitial(brand);
  const svg = svgEl('svg', {
    class: 'brand-mark',
    viewBox: '0 0 64 64',
    'aria-hidden': 'true'
  });

  svg.appendChild(
    svgEl('rect', {
      class: 'brand-mark__bg',
      x: '0',
      y: '0',
      width: '64',
      height: '64',
      rx: '14',
      fill: '#171615'
    })
  );
  svg.appendChild(
    svgEl('rect', {
      x: '4.5',
      y: '4.5',
      width: '55',
      height: '55',
      rx: '10',
      fill: 'none',
      stroke: '#9A7B4F',
      'stroke-opacity': '0.72',
      'stroke-width': '1.5'
    })
  );

  if (initial === 'A') {
    svg.appendChild(
      svgEl('path', {
        class: 'brand-mark__glyph',
        d: 'M17.5 48.5L32 14.5L46.5 48.5',
        fill: 'none',
        stroke: '#F9F8F5',
        'stroke-width': '4.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      })
    );
    svg.appendChild(
      svgEl('path', {
        d: 'M22.5 37.5H41.5',
        fill: 'none',
        stroke: '#9A7B4F',
        'stroke-width': '3.2',
        'stroke-linecap': 'round'
      })
    );
    svg.appendChild(
      svgEl('path', {
        class: 'brand-mark__glyph',
        d: 'M14 48.5H21.5M42.5 48.5H50',
        fill: 'none',
        stroke: '#F9F8F5',
        'stroke-width': '2.6',
        'stroke-linecap': 'round'
      })
    );
  } else {
    const text = svgEl('text', {
      class: 'brand-mark__text',
      x: '32',
      y: '42',
      'text-anchor': 'middle',
      fill: '#F9F8F5',
      'font-family': 'Cormorant Garamond, Georgia, Times New Roman, serif',
      'font-weight': '600',
      'font-size': '36'
    });
    text.textContent = initial;
    svg.appendChild(text);
    svg.appendChild(
      svgEl('path', {
        d: 'M20 49.5H44',
        fill: 'none',
        stroke: '#9A7B4F',
        'stroke-width': '2.4',
        'stroke-linecap': 'round'
      })
    );
  }

  container.replaceChildren(svg);
}

/**
 * Synchronizes <link rel="icon"> tags in document.head when settings update live.
 */
export function syncDocumentFavicon(brand: string, faviconUrl = ''): void {
  const head = document.head;
  if (!head) return;

  head
    .querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')
    .forEach((node) => node.remove());

  const cleanFavicon = isValidBrandAssetUrl(faviconUrl) ? faviconUrl.trim() : '';
  const initial = getBrandInitial(brand);

  const addLink = (attrs: Record<string, string>) => {
    const link = document.createElement('link');
    for (const [k, v] of Object.entries(attrs)) {
      if (v) link.setAttribute(k, v);
    }
    head.appendChild(link);
  };

  if (cleanFavicon) {
    const mime = guessImageMime(cleanFavicon);
    addLink({
      rel: 'icon',
      href: cleanFavicon,
      ...(mime ? { type: mime } : {})
    });
    addLink({ rel: 'apple-touch-icon', href: cleanFavicon });
  } else if (initial === 'A') {
    addLink({ rel: 'icon', href: '/favicon.ico', sizes: '32x32' });
    addLink({ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' });
    addLink({ rel: 'icon', type: 'image/png', sizes: '48x48', href: '/favicon-48x48.png' });
    addLink({ rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' });
  } else {
    addLink({
      rel: 'icon',
      href: `/favicon.svg?b=${encodeURIComponent(initial)}`,
      type: 'image/svg+xml'
    });
  }
}
