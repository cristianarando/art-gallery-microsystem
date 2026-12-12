import type { APIRoute } from 'astro';
import { escapeXml, getSiteOrigin, toAbsoluteUrl, toIsoDate, truncateMeta } from '../lib/seo';
import { getSeoSitemapSnapshot } from '../lib/store';

interface SitemapEntry {
  loc: string;
  lastmod?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
  image?: {
    loc: string;
    title: string;
    caption: string;
  };
}

export const GET: APIRoute = ({ site }) => {
  const origin = getSiteOrigin(site);
  const { artworks, exhibitions, artists } = getSeoSitemapSnapshot();
  const entries: SitemapEntry[] = [];

  const latestMod = artworks
    .map((a) => a.updatedAt || a.createdAt || '')
    .filter(Boolean)
    .sort()
    .pop();

  entries.push({
    loc: `${origin}/`,
    lastmod: toIsoDate(latestMod),
    changefreq: 'daily',
    priority: '1.0'
  });

  entries.push({
    loc: `${origin}/exhibitions`,
    lastmod: toIsoDate(latestMod),
    changefreq: 'weekly',
    priority: '0.9'
  });

  entries.push({
    loc: `${origin}/artists`,
    lastmod: toIsoDate(latestMod),
    changefreq: 'weekly',
    priority: '0.9'
  });

  for (const ex of exhibitions) {
    entries.push({
      loc: `${origin}/exhibition/${ex.slug}`,
      lastmod: toIsoDate(ex.updatedAt || ex.createdAt),
      changefreq: 'weekly',
      priority: '0.9',
      image: ex.coverImage
        ? {
            loc: toAbsoluteUrl(ex.coverImage, origin),
            title: `${ex.title} — ${ex.season || 'Exhibition'}`,
            caption: truncateMeta(ex.description || `${ex.title} seasonal exhibition.`, 160)
          }
        : undefined
    });
  }

  for (const work of artworks) {
    entries.push({
      loc: `${origin}/artwork/${work.slug}`,
      lastmod: toIsoDate(work.updatedAt || work.createdAt),
      changefreq: 'weekly',
      priority: '0.85',
      image: work.imageUrl
        ? {
            loc: toAbsoluteUrl(work.imageUrl, origin),
            title: `${work.title} by ${work.artist} (${work.year})`,
            caption: truncateMeta(`${work.medium} — ${work.description}`, 180)
          }
        : undefined
    });
  }

  for (const artist of artists) {
    entries.push({
      loc: `${origin}/artist/${artist.slug}`,
      lastmod: toIsoDate(artist.latestUpdatedAt),
      changefreq: 'monthly',
      priority: '0.8',
      image: artist.coverImage
        ? {
            loc: toAbsoluteUrl(artist.coverImage, origin),
            title: artist.name,
            caption: truncateMeta(artist.bio, 160)
          }
        : undefined
    });
  }

  const xmlRows = entries
    .map((item) => {
      const parts = [
        '  <url>',
        `    <loc>${escapeXml(item.loc)}</loc>`,
        item.lastmod ? `    <lastmod>${escapeXml(item.lastmod)}</lastmod>` : '',
        `    <changefreq>${item.changefreq}</changefreq>`,
        `    <priority>${item.priority}</priority>`
      ];
      if (item.image) {
        parts.push('    <image:image>');
        parts.push(`      <image:loc>${escapeXml(item.image.loc)}</image:loc>`);
        parts.push(`      <image:title>${escapeXml(item.image.title)}</image:title>`);
        parts.push(`      <image:caption>${escapeXml(item.image.caption)}</image:caption>`);
        parts.push('    </image:image>');
      }
      parts.push('  </url>');
      return parts.filter(Boolean).join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${xmlRows}
</urlset>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600'
    }
  });
};
