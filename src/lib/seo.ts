import {
  formatBrandDisplayName,
  getBrandInitial,
  getBrandSkuPrefix,
  resolveBrandOgImage
} from './brand';
import { calculateArtworkPrice } from './pricing';
import type {
  ArtistProfile,
  Artwork,
  Exhibition,
  ExhibitionSettings
} from '../types/gallery';

const FALLBACK_SITE_ORIGIN = 'https://aureliagallery.art';

export function slugifyText(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'item'
  );
}

export function getSiteOrigin(site?: URL | string): string {
  const envOrigin =
    typeof process !== 'undefined' && process.env?.SITE_URL ? process.env.SITE_URL.trim() : '';
  if (envOrigin) {
    return envOrigin.replace(/\/+$/, '');
  }

  const vercelHost =
    typeof process !== 'undefined'
      ? (process.env?.VERCEL_PROJECT_PRODUCTION_URL || process.env?.VERCEL_URL || '').trim()
      : '';
  if (vercelHost) {
    const normalized = vercelHost.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return `https://${normalized}`;
  }

  const raw = site ? String(site) : FALLBACK_SITE_ORIGIN;
  return raw.replace(/\/+$/, '');
}

export function toAbsoluteUrl(pathOrUrl: string, origin: string): string {
  const clean = (pathOrUrl || '').trim();
  if (!clean) return `${origin}/`;
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.startsWith('//')) return `https:${clean}`;
  return `${origin}${clean.startsWith('/') ? clean : `/${clean}`}`;
}

export function truncateMeta(text: string, maxLen = 158): string {
  const normalized = (text || '').replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  const slice = normalized.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > Math.floor(maxLen * 0.6) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:\s]+$/, '')}…`;
}

export function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function toIsoDate(sqliteTimestamp?: string): string {
  if (!sqliteTimestamp) return new Date().toISOString();
  const normalized = sqliteTimestamp.trim().replace(' ', 'T');
  const candidate = normalized.endsWith('Z') ? normalized : `${normalized}Z`;
  const parsed = Date.parse(candidate);
  return Number.isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
}

export function buildOrganizationNode(
  origin: string,
  settings: ExhibitionSettings,
  fallbackOgImage?: string
): Record<string, unknown> {
  const brandName = formatBrandDisplayName(settings.brand);
  const initial = getBrandInitial(settings.brand);
  const customLogo = (settings.logoUrl || '').trim();
  const customFavicon = (settings.faviconUrl || '').trim();
  const resolvedOg = resolveBrandOgImage(settings, fallbackOgImage);

  const logoNode = customLogo
    ? {
        '@type': 'ImageObject',
        url: toAbsoluteUrl(customLogo, origin)
      }
    : customFavicon
      ? {
          '@type': 'ImageObject',
          url: toAbsoluteUrl(customFavicon, origin)
        }
      : initial === 'A'
        ? {
            '@type': 'ImageObject',
            url: `${origin}/icon-512.png`,
            width: 512,
            height: 512
          }
        : {
            '@type': 'ImageObject',
            url: `${origin}/favicon.svg?b=${encodeURIComponent(initial)}`
          };

  return {
    '@type': ['ArtGallery', 'Organization'],
    '@id': `${origin}/#organization`,
    name: brandName,
    url: origin,
    logo: logoNode,
    image: toAbsoluteUrl(resolvedOg.url, origin),
    description: settings.description,
    priceRange: '$50 - $5,000',
    email: settings.contactEmail || undefined,
    telephone: settings.whatsappNumber ? `+${settings.whatsappNumber.replace(/[^\d]/g, '')}` : undefined
  };
}

export function buildWebsiteNode(
  origin: string,
  settings: ExhibitionSettings
): Record<string, unknown> {
  return {
    '@type': 'WebSite',
    '@id': `${origin}/#website`,
    url: origin,
    name: formatBrandDisplayName(settings.brand),
    publisher: { '@id': `${origin}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${origin}/?view=list&q={search_term_string}`
      },
      'query-input': 'required name=search_term_string'
    }
  };
}

export function buildBreadcrumbNode(
  origin: string,
  crumbs: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.name,
      item: toAbsoluteUrl(crumb.path, origin)
    }))
  };
}

function buildArtworkProductOffer(
  origin: string,
  settings: ExhibitionSettings,
  artwork: Artwork
): Record<string, unknown> {
  const priced = calculateArtworkPrice(artwork, {});
  const isAvailable = artwork.status !== 'sold_out' && artwork.editionStock > 0;
  const qualifiesFreeShipping = priced.unitPriceUsd >= settings.freeShippingThresholdUsd;
  const shippingCost = qualifiesFreeShipping ? 0 : settings.rolledShippingFeeUsd;

  return {
    '@type': 'Offer',
    url: `${origin}/artwork/${artwork.slug}`,
    priceCurrency: 'USD',
    price: priced.unitPriceUsd.toFixed(2),
    availability: isAvailable
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock',
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@id': `${origin}/#organization` },
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingDestination: {
        '@type': 'DefinedRegion',
        addressCountry: 'US'
      },
      shippingRate: {
        '@type': 'MonetaryAmount',
        value: shippingCost.toFixed(2),
        currency: 'USD'
      },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: {
          '@type': 'QuantitativeValue',
          minValue: 2,
          maxValue: 5,
          unitCode: 'DAY'
        },
        transitTime: {
          '@type': 'QuantitativeValue',
          minValue: 3,
          maxValue: 10,
          unitCode: 'DAY'
        }
      }
    },
    hasMerchantReturnPolicy:
      artwork.artworkType === 'original'
        ? {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'US',
            returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted'
          }
        : {
            '@type': 'MerchantReturnPolicy',
            applicableCountry: 'US',
            returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
            merchantReturnDays: 30,
            returnMethod: 'https://schema.org/ReturnByMail',
            returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility'
          }
  };
}

function deriveExhibitionDates(exhibition: Exhibition): { startDate: string; endDate: string } {
  const season = exhibition.season || '';
  const yearMatch = season.match(/\b(20\d{2})\b/);
  const createdIso = toIsoDate(exhibition.createdAt);
  const year = yearMatch ? Number(yearMatch[1]) : Number(createdIso.slice(0, 4)) || new Date().getUTCFullYear();

  if (/spring|primavera/i.test(season)) {
    return { startDate: `${year}-03-20`, endDate: `${year}-06-20` };
  }
  if (/summer|verano/i.test(season)) {
    return { startDate: `${year}-06-21`, endDate: `${year}-09-21` };
  }
  if (/autumn|fall|otoño|otono/i.test(season)) {
    return { startDate: `${year}-09-22`, endDate: `${year}-12-20` };
  }
  if (/winter|invierno/i.test(season)) {
    return { startDate: `${year}-01-01`, endDate: `${year}-03-20` };
  }

  const startMs = Date.parse(createdIso);
  const safeStart = Number.isNaN(startMs) ? new Date() : new Date(startMs);
  const endDateObj = new Date(safeStart.getTime() + 90 * 24 * 60 * 60 * 1000);
  return {
    startDate: safeStart.toISOString().slice(0, 10),
    endDate: endDateObj.toISOString().slice(0, 10)
  };
}

function buildExhibitionEventNode(
  origin: string,
  settings: ExhibitionSettings,
  exhibition: Exhibition,
  fallbackImage?: string
): Record<string, unknown> {
  const url = `${origin}/exhibition/${exhibition.slug}`;
  const { startDate, endDate } = deriveExhibitionDates(exhibition);
  return {
    '@type': 'ExhibitionEvent',
    '@id': `${url}#event`,
    name: exhibition.title,
    description: exhibition.description || settings.description,
    url,
    image: toAbsoluteUrl(exhibition.coverImage || fallbackImage || '', origin),
    startDate,
    endDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    location: {
      '@type': 'VirtualLocation',
      url
    },
    organizer: { '@id': `${origin}/#organization` }
  };
}

export function getArtworkFaqs(
  settings: ExhibitionSettings,
  artwork: Artwork
): Array<{ question: string; answer: string }> {
  const isOriginal = artwork.artworkType === 'original';
  return [
    {
      question: `Is "${artwork.title}" authenticated and signed?`,
      answer: isOriginal
        ? `Yes. "${artwork.title}" is a unique 1/1 original artwork by ${artwork.artist}, accompanied by an embossed Certificate of Authenticity and full provenance documentation.`
        : `Yes. This museum archival edition of "${artwork.title}" by ${artwork.artist} is printed on cotton rag or smooth matte paper and ships with gallery certification. Signed & numbered editions can be selected prior to acquisition.`
    },
    {
      question: 'How is this work packaged and shipped?',
      answer: isOriginal
        ? `Unique canvases and framed editions ship flat in custom-crated protective museum packaging within 7–10 working days. Complimentary insured shipping applies on orders over $${settings.freeShippingThresholdUsd.toFixed(0)} USD.`
        : `Unframed archival prints are made to order and ship rolled in reinforced tubes within 3–5 working days ($${settings.rolledShippingFeeUsd.toFixed(0)} USD flat or free over $${settings.freeShippingThresholdUsd.toFixed(0)} USD). Framed pieces ship flat within 7–10 working days ($${settings.framedShippingFeeUsd.toFixed(0)} USD).`
    },
    {
      question: 'What is the collector return policy?',
      answer: isOriginal
        ? 'Original 1/1 canvases and signed limited editions are final sale; private virtual viewing appointments and in-room scale mockups are available before reservation.'
        : 'Unframed unsigned archival prints may be returned within 30 days in their original protective tube.'
    }
  ];
}

export function buildGalleryHomeGraph(
  origin: string,
  settings: ExhibitionSettings,
  activeExhibition: Exhibition,
  exhibitions: Exhibition[],
  artworks: Artwork[]
): Record<string, unknown> {
  const brandName = formatBrandDisplayName(settings.brand);
  const fallbackCover = activeExhibition.coverImage || artworks[0]?.imageUrl;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(origin, settings, fallbackCover),
      buildWebsiteNode(origin, settings),
      buildExhibitionEventNode(origin, settings, activeExhibition, artworks[0]?.imageUrl),
      {
        '@type': 'ItemList',
        name: `${brandName} Curated Artworks`,
        numberOfItems: artworks.length,
        itemListElement: artworks.map((work, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${origin}/artwork/${work.slug}`,
          item: {
            '@type': ['VisualArtwork', 'Product'],
            name: work.title,
            url: `${origin}/artwork/${work.slug}`,
            creator: {
              '@type': 'Person',
              name: work.artist,
              url: `${origin}/artist/${slugifyText(work.artist)}`
            },
            artMedium: work.medium,
            dateCreated: String(work.year),
            image: toAbsoluteUrl(work.imageUrl, origin),
            description: truncateMeta(work.description, 220),
            offers: buildArtworkProductOffer(origin, settings, work)
          }
        }))
      },
      {
        '@type': 'CollectionPage',
        name: `${brandName} Seasonal Exhibitions`,
        url: `${origin}/exhibitions`,
        hasPart: exhibitions.map((ex) => ({
          '@type': 'CollectionPage',
          name: ex.title,
          url: `${origin}/exhibition/${ex.slug}`
        }))
      }
    ]
  };
}

export function buildArtworkJsonLd(
  origin: string,
  settings: ExhibitionSettings,
  artwork: Artwork,
  exhibition: Exhibition | null,
  artistSlug: string
): Record<string, unknown> {
  const artworkUrl = `${origin}/artwork/${artwork.slug}`;
  const absImg = toAbsoluteUrl(artwork.imageUrl, origin);
  const faqs = getArtworkFaqs(settings, artwork);

  const crumbs = [{ name: 'Gallery', path: '/' }];
  if (exhibition) {
    crumbs.push({ name: 'Exhibitions', path: '/exhibitions' });
    crumbs.push({ name: exhibition.title, path: `/exhibition/${exhibition.slug}` });
  }
  crumbs.push({ name: artwork.title, path: `/artwork/${artwork.slug}` });

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(origin, settings),
      buildWebsiteNode(origin, settings),
      buildBreadcrumbNode(origin, crumbs),
      {
        '@type': ['VisualArtwork', 'Product'],
        '@id': `${artworkUrl}#artwork`,
        url: artworkUrl,
        name: artwork.title,
        description: artwork.description,
        image: absImg,
        sku: `${getBrandSkuPrefix(settings.brand)}-${artwork.id}`,
        brand: {
          '@type': 'Brand',
          name: formatBrandDisplayName(settings.brand)
        },
        creator: {
          '@type': 'Person',
          name: artwork.artist,
          url: `${origin}/artist/${artistSlug}`
        },
        artMedium: artwork.medium,
        artform:
          artwork.artworkType === 'original' ? 'Original Painting' : 'Archival Fine Art Print',
        dateCreated: String(artwork.year),
        size: artwork.originalDimensions || undefined,
        offers: buildArtworkProductOffer(origin, settings, artwork)
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer
          }
        }))
      }
    ]
  };
}

export function buildExhibitionJsonLd(
  origin: string,
  settings: ExhibitionSettings,
  exhibition: Exhibition,
  artworks: Artwork[]
): Record<string, unknown> {
  const url = `${origin}/exhibition/${exhibition.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(origin, settings),
      buildWebsiteNode(origin, settings),
      buildBreadcrumbNode(origin, [
        { name: 'Gallery', path: '/' },
        { name: 'Exhibitions', path: '/exhibitions' },
        { name: exhibition.title, path: `/exhibition/${exhibition.slug}` }
      ]),
      {
        '@type': 'CollectionPage',
        url,
        name: `${exhibition.title} — ${exhibition.season || 'Curated Exhibition'}`,
        description: exhibition.description || settings.description,
        isPartOf: { '@id': `${origin}/#website` }
      },
      buildExhibitionEventNode(origin, settings, exhibition, artworks[0]?.imageUrl),
      {
        '@type': 'ItemList',
        numberOfItems: artworks.length,
        itemListElement: artworks.map((w, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${origin}/artwork/${w.slug}`,
          name: `${w.title} by ${w.artist}`
        }))
      }
    ]
  };
}

export function buildArtistJsonLd(
  origin: string,
  settings: ExhibitionSettings,
  artist: ArtistProfile
): Record<string, unknown> {
  const url = `${origin}/artist/${artist.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(origin, settings),
      buildWebsiteNode(origin, settings),
      buildBreadcrumbNode(origin, [
        { name: 'Gallery', path: '/' },
        { name: 'Artists', path: '/artists' },
        { name: artist.name, path: `/artist/${artist.slug}` }
      ]),
      {
        '@type': 'ProfilePage',
        url,
        name: `${artist.name} — Represented Artist | ${formatBrandDisplayName(settings.brand)}`,
        mainEntity: {
          '@type': 'Person',
          name: artist.name,
          jobTitle: 'Visual Artist',
          description: artist.bio,
          image: toAbsoluteUrl(artist.coverImage, origin),
          url,
          affiliation: { '@id': `${origin}/#organization` }
        }
      },
      {
        '@type': 'ItemList',
        name: `Works by ${artist.name}`,
        numberOfItems: artist.artworks.length,
        itemListElement: artist.artworks.map((w, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: `${origin}/artwork/${w.slug}`,
          name: w.title
        }))
      }
    ]
  };
}

export function buildDirectoryJsonLd(
  origin: string,
  settings: ExhibitionSettings,
  title: string,
  path: string,
  breadcrumbName: string,
  items: Array<{ name: string; path: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(origin, settings),
      buildWebsiteNode(origin, settings),
      buildBreadcrumbNode(origin, [
        { name: 'Gallery', path: '/' },
        { name: breadcrumbName, path }
      ]),
      {
        '@type': 'CollectionPage',
        url: toAbsoluteUrl(path, origin),
        name: title,
        isPartOf: { '@id': `${origin}/#website` }
      },
      {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.name,
          url: toAbsoluteUrl(item.path, origin)
        }))
      }
    ]
  };
}
