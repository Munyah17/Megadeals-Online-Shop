export const colors = {
  // topdeals-style palette
  navy: '#161B3E',
  navyDark: '#0F1330',
  accent: '#FFCB2B', // brand yellow
  accentSoft: '#FFF4D6',
  bg: '#F4F6F9',
  card: '#FFFFFF',
  text: '#141A35',
  muted: '#6B7280',
  border: '#E5E9F0',
  price: '#E03131',
  danger: '#D92D20',
  warn: '#F79009',
  success: '#12B76A',
};

export const MAX_PAGE_WIDTH = 1440;

export function pageMargin(width: number): number {
  const minimum = width < 600 ? 20 : width < 1024 ? 24 : 32;
  return Math.max(minimum, (width - MAX_PAGE_WIDTH) / 2);
}

export function pageContentWidth(width: number): number {
  return Math.max(0, width - pageMargin(width) * 2);
}

export const VENDOR_FALLBACK_META: Record<string, { name: string; color: string }> = {
  takealot: { name: 'Global Space', color: '#0B79BF' },
  woolworths: { name: 'Global Space', color: '#1a1a1a' },
  mrp: { name: 'Global Space', color: '#E31837' },
};

const ICON_RULES: [RegExp, string][] = [
  [/electronic|tv|audio/i, '📺'],
  [/computer|laptop|tablet|component|gaming/i, '💻'],
  [/cell|phone|wearable|mobile/i, '📱'],
  [/camera|photo/i, '📷'],
  [/fashion|clothing|apparel|ladies|women|mens|men/i, '👕'],
  [/kid|children/i, '🧒'],
  [/baby/i, '🍼'],
  [/toy/i, '🧸'],
  [/beauty|fragrance|cosmetic|makeup/i, '💄'],
  [/health|wellness|vitamin/i, '💊'],
  [/home|kitchen|living|furniture|appliance/i, '🏠'],
  [/garden|patio|pool/i, '🌿'],
  [/sport|fitness|outdoor|exercise/i, '🏋️'],
  [/camp/i, '⛺'],
  [/auto|car |vehicle|moto/i, '🚗'],
  [/book|stationery/i, '📚'],
  [/pet/i, '🐾'],
  [/food|grocery|supermarket|liquor|beverage/i, '🛒'],
  [/diy|hardware|tool|build/i, '🔧'],
  [/office|business/i, '💼'],
  [/luggage|travel/i, '🧳'],
  [/music|instrument/i, '🎵'],
  [/jewel|watch|accessor/i, '💍'],
  [/game/i, '🎮'],
];

export function categoryIcon(name: string): string {
  for (const [re, icon] of ICON_RULES) if (re.test(name)) return icon;
  return '🏷️';
}
