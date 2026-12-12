import type { APIRoute } from 'astro';
import { formatBrandDisplayName } from '../lib/brand';
import { calculateArtworkPrice, formatMoney } from '../lib/pricing';
import { getSiteOrigin } from '../lib/seo';
import { getSeoSitemapSnapshot } from '../lib/store';

export const GET: APIRoute = ({ site }) => {
  const origin = getSiteOrigin(site);
  const { settings, artworks, exhibitions, artists } = getSeoSitemapSnapshot();

  const lines: string[] = [
    `# ${formatBrandDisplayName(settings.brand)}`,
    '',
    `> ${settings.description}`,
    '',
    `- Interactive 3D Chelsea White-Cube Viewing Room: ${origin}/`,
    `- All Exhibitions Directory: ${origin}/exhibitions`,
    `- Represented Artists Directory: ${origin}/artists`,
    `- Sitemap (XML + Google Images): ${origin}/sitemap.xml`,
    `- Concierge Desk: ${settings.contactEmail}`,
    `- Currency & Shipping: Single USD pricing; complimentary insured shipping over ${formatMoney(settings.freeShippingThresholdUsd)} (rolled archival shipping ${formatMoney(settings.rolledShippingFeeUsd)}, framed shipping ${formatMoney(settings.framedShippingFeeUsd)}).`,
    '',
    '## Exhibitions',
    ...exhibitions.map(
      (ex) =>
        `- [${ex.title}](${origin}/exhibition/${ex.slug}) (${ex.season || ex.status}): ${ex.description}`
    ),
    '',
    '## Represented Artists',
    ...artists.map(
      (artist) =>
        `- [${artist.name}](${origin}/artist/${artist.slug}) (${artist.artworkCount} works, ${artist.availableCount} available): ${artist.bio}`
    ),
    '',
    '## Curated Works',
    ...artworks.map((work) => {
      const priced = calculateArtworkPrice(work, {});
      const isSoldOut = work.status === 'sold_out' || work.editionStock < 1;
      const editionType = work.artworkType === 'original' ? 'Original 1/1' : 'Archival Print';
      const statusLabel = isSoldOut ? 'Collected (Private Archive)' : `Available — ${formatMoney(priced.unitPriceUsd)}`;
      const dims = work.originalDimensions ? ` | Size: ${work.originalDimensions}` : '';
      return `- [${work.title}](${origin}/artwork/${work.slug}) by ${work.artist} (${work.year}) — ${editionType}, ${work.medium}${dims} — ${statusLabel}. Walk in 3D: ${origin}/?focus=${work.slug}`;
    }),
    ''
  ];

  return new Response(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600'
    }
  });
};
