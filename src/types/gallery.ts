export type ArtworkStatus = 'available' | 'limited' | 'sold_out';

export type ArtworkType = 'print' | 'original';

export type ExhibitionStatus = 'current' | 'past' | 'upcoming' | 'draft';

export type CurrencyCode = 'USD';

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'cancelled';

export type OrderChannel = 'direct' | 'whatsapp' | 'email';

export type InquiryType = 'advisory' | 'similar_work';

export type InquiryStatus = 'new' | 'contacted' | 'closed';

export interface AdminSessionInfo {
  authenticated: boolean;
  email: string | null;
}

export interface Inquiry {
  id: number;
  inquiryNumber: string;
  type: InquiryType;
  artworkId: number | null;
  artworkTitle: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  roomContext: string;
  budgetRange: string;
  message: string;
  channel: OrderChannel;
  status: InquiryStatus;
  createdAt: string;
}

export interface Exhibition {
  id: number;
  slug: string;
  title: string;
  season: string;
  kicker: string;
  cta: string;
  description: string;
  coverImage: string;
  status: ExhibitionStatus;
  isPrimary: boolean;
  displayOrder: number;
  artworkCount?: number;
  availableCount?: number;
  soldCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Artwork {
  id: number;
  slug: string;
  title: string;
  artist: string;
  year: number;
  price: number;
  medium: string;
  imageUrl: string;
  sheetIndex: number;
  description: string;
  artistBio: string;
  provenance: string;
  featured: boolean;
  discountPercent: number;
  promoBadge: string;
  status: ArtworkStatus;
  editionStock: number;
  displayOrder: number;
  visible: boolean;
  exhibitionId: number | null;
  exhibitionSlug?: string;
  exhibitionTitle?: string;
  exhibitionStatus?: ExhibitionStatus;
  artworkType: ArtworkType;
  originalDimensions: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PromoCode {
  id?: number;
  code: string;
  discountPercent: number;
  active: boolean;
  label: string;
}

export interface ExhibitionSettings {
  brand: string;
  logoUrl: string;
  faviconUrl: string;
  ogImageUrl: string;
  title: string;
  pageTitle: string;
  kicker: string;
  cta: string;
  description: string;
  promoBannerEnabled: boolean;
  promoBannerText: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThresholdUsd: number;
  rolledShippingFeeUsd: number;
  framedShippingFeeUsd: number;
}

export interface PricingOptions {
  paper: string;
  size: string;
  signature: string;
  frame: string;
}

export interface CalculatedPrice {
  basePriceUsd: number;
  discountedBaseUsd: number;
  paperDeltaUsd: number;
  sizeDeltaUsd: number;
  signatureDeltaUsd: number;
  frameDeltaUsd: number;
  optionsDeltaUsd: number;
  compareAtUnitUsd: number;
  unitPriceUsd: number;
  discountPercent: number;
  hasDiscount: boolean;
}

export interface BagItem {
  lineId: string;
  artworkId: number;
  slug: string;
  title: string;
  artist: string;
  imageUrl: string;
  medium: string;
  artworkType: ArtworkType;
  originalDimensions: string;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  unitPriceUsd: number;
  compareAtUnitUsd: number;
  qty: number;
}

export interface OrderLineItem {
  id?: number;
  artworkId: number | null;
  titleSnapshot: string;
  artistSnapshot: string;
  imageSnapshot: string;
  paper: string;
  size: string;
  signature: string;
  frame: string;
  qty: number;
  unitPriceUsd: number;
  lineTotalUsd: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingCountry: string;
  notes: string;
  channel: OrderChannel;
  currency: CurrencyCode;
  promoCode: string;
  subtotalUsd: number;
  discountUsd: number;
  shippingUsd: number;
  totalUsd: number;
  status: OrderStatus;
  createdAt: string;
  items: OrderLineItem[];
}

export interface PublicCatalogPayload {
  artworks: Artwork[];
  exhibitions: Exhibition[];
  activeExhibition: Exhibition;
  exhibition: ExhibitionSettings;
  promoCodes: PromoCode[];
  adminSession?: AdminSessionInfo;
}

export interface DashboardStats {
  totalArtworks: number;
  visibleArtworks: number;
  featuredArtworks: number;
  onSaleArtworks: number;
  lowStockArtworks: number;
  totalExhibitions: number;
  totalOrders: number;
  pendingOrders: number;
  grossRevenueUsd: number;
  totalInquiries: number;
  openInquiries: number;
}

export interface ArtistProfile {
  slug: string;
  name: string;
  bio: string;
  coverImage: string;
  artworkCount: number;
  availableCount: number;
  exhibitions: Exhibition[];
  artworks: Artwork[];
  latestUpdatedAt?: string;
}

export interface SeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
  ogType?: 'website' | 'product' | 'article' | 'profile';
  ogImage?: string;
  ogImageAlt?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  ogImageType?: string;
  keywords?: string;
  noindex?: boolean;
  priceUsd?: number;
  availability?: 'instock' | 'oos';
  preloadImage?: string;
  jsonLd?: Record<string, unknown>;
}
