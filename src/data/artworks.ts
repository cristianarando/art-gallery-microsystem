import type { Artwork, Exhibition, ExhibitionSettings, PromoCode } from '../types/gallery';

export const DEFAULT_EXHIBITION: ExhibitionSettings = {
  brand: 'Aurelia',
  logoUrl: '',
  faviconUrl: '',
  ogImageUrl: '',
  title: 'Atelier Lumen',
  pageTitle: 'Aurelia Gallery — Atelier Lumen',
  kicker: 'YOU ARE WALKING PAST',
  cta: 'ENTER THE COLLECTION →',
  description:
    'Walk through Aurelia Gallery’s interactive 3D Chelsea White-Cube viewing room featuring seasonal curated exhibitions, original 1/1 canvases, and museum archival editions.',
  promoBannerEnabled: true,
  promoBannerText:
    'AUTUMN SALON: COMPLIMENTARY SHIPPING OVER $150 · USE CODE LUMEN10 FOR 10% OFF',
  whatsappNumber: '15550192834',
  contactEmail: 'concierge@aureliagallery.art',
  freeShippingThresholdUsd: 150,
  rolledShippingFeeUsd: 12,
  framedShippingFeeUsd: 24
};

export const DEFAULT_PROMO_CODES: PromoCode[] = [
  { code: 'LUMEN10', discountPercent: 10, active: true, label: '10% Exhibition Welcome' },
  { code: 'VIP15', discountPercent: 15, active: true, label: '15% Collector Private Access' }
];

export const SEED_EXHIBITIONS: Exhibition[] = [
  {
    id: 1,
    slug: 'atelier-lumen',
    title: 'Atelier Lumen',
    season: 'Autumn 2026',
    kicker: 'YOU ARE WALKING PAST · AUTUMN 2026',
    cta: 'ENTER THE COLLECTION →',
    description:
      'Our flagship Autumn salon pairing luminous architectural studies, pastoral brushwork, and original studio works.',
    coverImage:
      'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=850&h=1144&q=85',
    status: 'current',
    isPrimary: true,
    displayOrder: 1
  },
  {
    id: 2,
    slug: 'terra-chiaroscuro',
    title: 'Terra & Chiaroscuro',
    season: 'Summer 2026 Archive',
    kicker: 'PAST EXHIBITION ARCHIVE · SUMMER 2026',
    cta: 'VIEW ARCHIVE WORKS →',
    description:
      'An archived summer presentation centered on warm ochre figuration, classical shadows, and rare collected canvases.',
    coverImage:
      'https://images.unsplash.com/photo-1579541671172-43429ce17aca?auto=format&fit=crop&w=850&h=1144&q=85',
    status: 'past',
    isPrimary: false,
    displayOrder: 2
  },
  {
    id: 3,
    slug: 'nocturne-salon',
    title: 'Nocturne Salon',
    season: 'Winter 2027 Preview',
    kicker: 'UPCOMING PREVIEW · WINTER 2027',
    cta: 'PREVIEW COLLECTION →',
    description:
      'Early collector preview of deep botanical studies and indigo twilight horizons ahead of our Winter opening.',
    coverImage:
      'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=850&h=1144&q=85',
    status: 'upcoming',
    isPrimary: false,
    displayOrder: 3
  }
];

export const BACKUP_SHEET = {
  url: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261120_071134_02d2d6ba-ed91-4c3f-87c4-1354b61b5882.png&w=1744&q=85',
  width: 1744,
  height: 2336,
  colBounds: [
    [0, 575],
    [585, 1158],
    [1168, 1743]
  ] as const,
  rowBounds: [
    [0, 769],
    [779, 1545],
    [1555, 2335]
  ] as const,
  inset: 6
};

export function getSheetCrop(index: number): { x: number; y: number; w: number; h: number } {
  const safeIndex = Math.abs(index) % 9;
  const col = safeIndex % 3;
  const row = Math.floor(safeIndex / 3);
  const [colStart, colEnd] = BACKUP_SHEET.colBounds[col];
  const [rowStart, rowEnd] = BACKUP_SHEET.rowBounds[row];
  const inset = BACKUP_SHEET.inset;
  return {
    x: colStart + inset,
    y: rowStart + inset,
    w: colEnd - colStart - inset * 2,
    h: rowEnd - rowStart - inset * 2
  };
}

const DESC_SUFFIX =
  ', executed in layered pigment tones. Presented on archival museum stock with a soft matte finish.';

export const SEED_ARTWORKS: Artwork[] = [
  {
    id: 1,
    slug: 'golden-hour-reverie',
    title: 'Golden Hour Reverie',
    artist: 'Tova Lindqvist',
    year: 2024,
    price: 60,
    medium: 'Oil & Gouache',
    imageUrl:
      'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 0,
    description:
      'A luminous classical landscape bathed in warm pastoral light and deep cobalt shadows' +
      DESC_SUFFIX,
    artistBio:
      'Tova Lindqvist (b. 1989, Gothenburg) works between Stockholm and Umbria, exploring atmospheric chiaroscuro and pastoral horizons.',
    provenance: 'Studio of the Artist, 2024; Aurelia Gallery Autumn Salon.',
    featured: true,
    discountPercent: 15,
    promoBadge: 'FEATURED',
    status: 'available',
    editionStock: 18,
    displayOrder: 1,
    visible: true,
    exhibitionId: 1,
    artworkType: 'print',
    originalDimensions: ''
  },
  {
    id: 2,
    slug: 'chromatic-cadence-iv',
    title: 'Chromatic Cadence IV',
    artist: 'Elise Marten',
    year: 2024,
    price: 1450,
    medium: 'Acrylic on Raw Linen',
    imageUrl:
      'https://images.unsplash.com/photo-1541961017774-22349e4a1262?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 1,
    description:
      'Unique one-of-a-kind original canvas featuring sweeping impasto strokes of vermilion, ochre, and cerulean across gallery-stretched Belgian linen.',
    artistBio:
      'Elise Marten (b. 1991, Antwerp) composes gestural color-field works rooted in musical counterpoint and mineral pigments.',
    provenance: 'Atelier Marten, Antwerp; Aurelia Gallery Primary Exhibition.',
    featured: true,
    discountPercent: 0,
    promoBadge: 'ORIGINAL 1/1',
    status: 'limited',
    editionStock: 1,
    displayOrder: 2,
    visible: true,
    exhibitionId: 1,
    artworkType: 'original',
    originalDimensions: '80 × 105 cm (31.5 × 41.3 in)'
  },
  {
    id: 3,
    slug: 'limestone-ridge',
    title: 'Limestone Ridge',
    artist: 'Nora Feldt',
    year: 2024,
    price: 60,
    medium: 'Gouache & Watercolor',
    imageUrl:
      'https://images.unsplash.com/photo-1578301978018-3005759f48f7?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 3,
    description:
      'Sunlit limestone escarpments rising above warm autumn meadows under drifting cumulus clouds' +
      DESC_SUFFIX,
    artistBio:
      'Nora Feldt (b. 1993, Bergen) paints alpine and coastal light studies en plein air across northern Europe.',
    provenance: 'Bergen Kunsthall Residency, 2024; Aurelia Gallery.',
    featured: false,
    discountPercent: 0,
    promoBadge: '',
    status: 'available',
    editionStock: 20,
    displayOrder: 3,
    visible: true,
    exhibitionId: 1,
    artworkType: 'print',
    originalDimensions: ''
  },
  {
    id: 4,
    slug: 'cathedral-light',
    title: 'Cathedral Light',
    artist: 'Pim Halden',
    year: 2024,
    price: 60,
    medium: 'Oil on Panel',
    imageUrl:
      'https://images.unsplash.com/photo-1578301978162-7aae4d755744?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 5,
    description:
      'Vaulted stone colonnades illuminated by warm afternoon rays streaming through tall lancets' +
      DESC_SUFFIX,
    artistBio:
      'Pim Halden (b. 1990, Rotterdam) investigates architectural shadow, stone texture, and sacred geometry.',
    provenance: 'Rotterdam Open Studios, 2024; Aurelia Gallery.',
    featured: false,
    discountPercent: 0,
    promoBadge: '',
    status: 'available',
    editionStock: 16,
    displayOrder: 4,
    visible: true,
    exhibitionId: 1,
    artworkType: 'print',
    originalDimensions: ''
  },
  {
    id: 5,
    slug: 'villa-by-the-cypress',
    title: 'Villa by the Cypress',
    artist: 'Ines Morrow',
    year: 2022,
    price: 65,
    medium: 'Oil on Linen',
    imageUrl:
      'https://images.unsplash.com/photo-1578926288207-a90a5366759d?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 6,
    description:
      'Sunlit Mediterranean terrace framed by tall cypress silhouettes and limestone arches' +
      DESC_SUFFIX,
    artistBio:
      'Ines Morrow (b. 1984, Lisbon) paints sun-drenched architectural vignettes across southern Europe.',
    provenance: 'Lisbon Exhibition "Meridian", 2022; Aurelia Gallery.',
    featured: true,
    discountPercent: 0,
    promoBadge: 'LIMITED EDITION',
    status: 'limited',
    editionStock: 5,
    displayOrder: 5,
    visible: true,
    exhibitionId: 1,
    artworkType: 'print',
    originalDimensions: ''
  },
  {
    id: 6,
    slug: 'solstice-meadow',
    title: 'Solstice Meadow',
    artist: 'Juno Basset',
    year: 2024,
    price: 55,
    medium: 'Pastel & Gouache',
    imageUrl:
      'https://images.unsplash.com/photo-1579783901586-d88db74b4fe4?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 7,
    description:
      'Impressionist floral study shimmering with soft blush, ivory and golden brushwork' +
      DESC_SUFFIX,
    artistBio:
      'Juno Basset (b. 1995, Lyon) combines dry pastel and dense gouache to evoke fleeting summer light.',
    provenance: 'Atelier Basset, Lyon; Aurelia Gallery.',
    featured: false,
    discountPercent: 0,
    promoBadge: 'NEW ARRIVAL',
    status: 'available',
    editionStock: 22,
    displayOrder: 6,
    visible: true,
    exhibitionId: 1,
    artworkType: 'print',
    originalDimensions: ''
  },
  // Exhibition 2: Terra & Chiaroscuro (Past Archive)
  {
    id: 7,
    slug: 'silent-study-in-ochre',
    title: 'Silent Study in Ochre',
    artist: 'Ada Kerrow',
    year: 2023,
    price: 50,
    medium: 'Oil on Board',
    imageUrl:
      'https://images.unsplash.com/photo-1582555172866-f73bb12a2ab3?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 4,
    description:
      'An intimate figurative study capturing quiet contemplation in warm amber light' +
      DESC_SUFFIX,
    artistBio:
      'Ada Kerrow (b. 1988, Edinburgh) creates serene interior portraits inspired by Renaissance underpainting techniques.',
    provenance: 'Edinburgh Printmakers Annex; Terra & Chiaroscuro Archive.',
    featured: false,
    discountPercent: 10,
    promoBadge: 'ARCHIVE EDITION',
    status: 'available',
    editionStock: 9,
    displayOrder: 7,
    visible: true,
    exhibitionId: 2,
    artworkType: 'print',
    originalDimensions: ''
  },
  {
    id: 8,
    slug: 'storm-over-the-citadel',
    title: 'Storm Over the Citadel',
    artist: 'Henrik Solberg',
    year: 2024,
    price: 2200,
    medium: 'Oil on Canvas',
    imageUrl:
      'https://images.unsplash.com/photo-1579541671172-43429ce17aca?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 0,
    description:
      'Monumental original work depicting ancient stone towers beneath dramatic storm clouds and lightning over distant peaks. Acquired by a private collection.',
    artistBio:
      'Henrik Solberg (b. 1981, Oslo) paints large-scale neo-romantic architectural landscapes in layered glazes.',
    provenance: 'Private Collection, Zurich; Exhibited in Terra & Chiaroscuro.',
    featured: true,
    discountPercent: 0,
    promoBadge: 'COLLECTED',
    status: 'sold_out',
    editionStock: 0,
    displayOrder: 8,
    visible: true,
    exhibitionId: 2,
    artworkType: 'original',
    originalDimensions: '90 × 120 cm (35.4 × 47.2 in)'
  },
  {
    id: 9,
    slug: 'baroque-gathering',
    title: 'Baroque Gathering',
    artist: 'Clara Vermeer',
    year: 2023,
    price: 65,
    medium: 'Oil on Canvas',
    imageUrl:
      'https://images.unsplash.com/photo-1578321272176-b7bbc0679853?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 2,
    description:
      'Dramatic drapery in terracotta, alabaster, and deep umber modeled with classical chiaroscuro' +
      DESC_SUFFIX,
    artistBio:
      'Clara Vermeer (b. 1987, Utrecht) studies historical figurative compositions using mineral-ground pigments.',
    provenance: 'Utrecht Guild Archive; Terra & Chiaroscuro.',
    featured: false,
    discountPercent: 0,
    promoBadge: 'LAST COPIES',
    status: 'limited',
    editionStock: 4,
    displayOrder: 9,
    visible: true,
    exhibitionId: 2,
    artworkType: 'print',
    originalDimensions: ''
  },
  // Exhibition 3: Nocturne Salon (Upcoming Preview)
  {
    id: 10,
    slug: 'botanical-nocturne',
    title: 'Botanical Nocturne',
    artist: 'Soren Vale',
    year: 2023,
    price: 55,
    medium: 'Oil on Canvas',
    imageUrl:
      'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 2,
    description:
      'Wild garden blossoms arranged in an antique vessel against a warm chiaroscuro ground' +
      DESC_SUFFIX,
    artistBio:
      'Soren Vale (b. 1986, Copenhagen) is known for quiet floral still lifes balancing Dutch tonalism with modern geometry.',
    provenance: 'Private Studio Archive, Copenhagen; Nocturne Salon Preview.',
    featured: false,
    discountPercent: 10,
    promoBadge: 'PREVIEW OFFER',
    status: 'available',
    editionStock: 12,
    displayOrder: 10,
    visible: true,
    exhibitionId: 3,
    artworkType: 'print',
    originalDimensions: ''
  },
  {
    id: 11,
    slug: 'ethereal-horizon',
    title: 'Ethereal Horizon',
    artist: 'Wren Calloway',
    year: 2023,
    price: 55,
    medium: 'Oil on Canvas',
    imageUrl:
      'https://images.unsplash.com/photo-1579783928621-7a13d66a62d1?auto=format&fit=crop&w=850&h=1144&q=85',
    sheetIndex: 8,
    description:
      'Atmospheric cloudscape dissolving into tranquil indigo and rose-tinted twilight' +
      DESC_SUFFIX,
    artistBio:
      'Wren Calloway (b. 1992, Portland) crafts luminous tonal skyscapes studying twilight gradients and stillness.',
    provenance: 'Pacific Northwest Salon, 2023; Nocturne Salon Preview.',
    featured: false,
    discountPercent: 0,
    promoBadge: 'PREVIEW',
    status: 'available',
    editionStock: 19,
    displayOrder: 11,
    visible: true,
    exhibitionId: 3,
    artworkType: 'print',
    originalDimensions: ''
  }
];
