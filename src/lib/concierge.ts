import type {
  BudgetTier,
  ConciergePreferences,
  GroupSizeOption,
  ItineraryDay,
  ItineraryItem,
  LatLngPoint,
  PlaceCategory,
  VenueCategory,
} from '../types';

export const GROUP_SIZE_OPTIONS: ReadonlyArray<{ value: GroupSizeOption; label: string; detail: string }> = [
  { value: 'solo', label: 'Solo', detail: '1 person' },
  { value: '2', label: '2', detail: '2 people' },
  { value: '3-4', label: '3–4', detail: '3–4 people' },
  { value: '5-6', label: '5–6', detail: '5–6 people' },
  { value: '7+', label: '7+', detail: '7+ people' },
];

export const BUDGET_OPTIONS: ReadonlyArray<{ value: BudgetTier; label: string; hint: string }> = [
  { value: '$', label: '$', hint: 'Casual & free picks' },
  { value: '$$', label: '$$', hint: 'Everyday favorites' },
  { value: '$$$', label: '$$$', hint: 'Special occasion' },
  { value: '$$$$', label: '$$$$', hint: 'Splurge & tasting menus' },
];

export const CATEGORY_OPTIONS: ReadonlyArray<{ value: PlaceCategory; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'restaurant', label: 'Restaurants' },
  { value: 'park', label: 'Parks' },
  { value: 'activity', label: 'Activities' },
];

export const CATEGORY_META: Record<VenueCategory, { label: string; color: string; bgTint: string }> = {
  restaurant: {
    label: 'Restaurant',
    color: '#8a5a19',
    bgTint: '#f7f1e7',
  },
  park: {
    label: 'Park',
    color: '#14533d',
    bgTint: '#eaf2ee',
  },
  activity: {
    label: 'Activity',
    color: '#1e3a5f',
    bgTint: '#ebf0f6',
  },
};

export const ITINERARY_DAYS: ReadonlyArray<ItineraryDay> = ['Saturday', 'Sunday', 'Flexible'];

export function sanitizeExternalUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidCoordinates(point: unknown): point is LatLngPoint {
  if (!point || typeof point !== 'object') return false;
  const candidate = point as Partial<LatLngPoint>;
  return (
    typeof candidate.lat === 'number' &&
    typeof candidate.lng === 'number' &&
    Number.isFinite(candidate.lat) &&
    Number.isFinite(candidate.lng) &&
    candidate.lat >= -90 &&
    candidate.lat <= 90 &&
    candidate.lng >= -180 &&
    candidate.lng <= 180
  );
}

export function describeGroupSize(groupSize: GroupSizeOption): string {
  const match = GROUP_SIZE_OPTIONS.find((opt) => opt.value === groupSize);
  return match ? match.detail : '2 people';
}

export function describeBudget(budget: BudgetTier): string {
  const match = BUDGET_OPTIONS.find((opt) => opt.value === budget);
  return match ? `${match.label} (${match.hint.toLowerCase()})` : '$$ (everyday favorites)';
}

export function buildConciergePromptContext(prefs: ConciergePreferences): string {
  const area = prefs.neighborhood.trim() || 'the user’s current area';
  const categoryLine =
    prefs.activeCategory === 'all'
      ? 'Open to restaurants, parks, and local activities'
      : `Focus especially on ${prefs.activeCategory}s (plus complementary nearby ideas if helpful)`;

  return [
    `Neighborhood / Area: ${area}`,
    `Group Size: ${describeGroupSize(prefs.groupSize)}`,
    `Budget: ${describeBudget(prefs.budget)}`,
    `Current Filter: ${categoryLine}`,
  ].join('\n');
}

export function buildSearchQuery(
  category: PlaceCategory,
  neighborhood: string,
  budget: BudgetTier
): string {
  const area = neighborhood.trim();
  const locationSuffix = area ? ` in ${area}` : '';

  switch (category) {
    case 'restaurant':
      if (budget === '$') return `casual affordable restaurants${locationSuffix}`;
      if (budget === '$$$') return `upscale restaurants${locationSuffix}`;
      if (budget === '$$$$') return `fine dining restaurants${locationSuffix}`;
      return `popular restaurants${locationSuffix}`;
    case 'park':
      return `parks and green spaces${locationSuffix}`;
    case 'activity':
      if (budget === '$') return `free things to do museums galleries markets${locationSuffix}`;
      return `weekend activities museums galleries attractions${locationSuffix}`;
    case 'all':
    default:
      return `best restaurants parks and weekend activities${locationSuffix}`;
  }
}

export function formatPriceLevel(priceLevel: string | number | undefined | null): string | null {
  if (priceLevel === undefined || priceLevel === null) return null;
  if (typeof priceLevel === 'number') {
    if (priceLevel === 0) return 'Free';
    if (priceLevel >= 1 && priceLevel <= 4) return '$'.repeat(Math.round(priceLevel));
    return null;
  }
  switch (priceLevel) {
    case 'PRICE_LEVEL_FREE':
    case 'FREE':
      return 'Free';
    case 'PRICE_LEVEL_INEXPENSIVE':
    case 'INEXPENSIVE':
      return '$';
    case 'PRICE_LEVEL_MODERATE':
    case 'MODERATE':
      return '$$';
    case 'PRICE_LEVEL_EXPENSIVE':
    case 'EXPENSIVE':
      return '$$$';
    case 'PRICE_LEVEL_VERY_EXPENSIVE':
    case 'VERY_EXPENSIVE':
      return '$$$$';
    default:
      return null;
  }
}

export function buildStarterPrompts(prefs: ConciergePreferences): string[] {
  const area = prefs.neighborhood.trim() || 'this neighborhood';
  const people = describeGroupSize(prefs.groupSize);
  const budget = prefs.budget;

  return [
    `Plan a relaxed Saturday afternoon in ${area} for ${people} on a ${budget} budget — include a park walk and a great bite nearby.`,
    `Where should ${people} grab brunch and coffee in ${area} within a ${budget} budget?`,
    `Recommend 3 standout weekend activities in ${area} suited for ${people}, plus a dinner spot close by.`,
    `Find a scenic park or waterfront spot in ${area} that works well for ${people} followed by a casual ${budget} evening meal.`,
  ];
}

export function groupItineraryByDay(
  items: ItineraryItem[]
): Record<ItineraryDay, ItineraryItem[]> {
  const grouped: Record<ItineraryDay, ItineraryItem[]> = {
    Saturday: [],
    Sunday: [],
    Flexible: [],
  };
  for (const item of items) {
    if (item.day === 'Saturday' || item.day === 'Sunday' || item.day === 'Flexible') {
      grouped[item.day].push(item);
    } else {
      grouped.Flexible.push(item);
    }
  }
  return grouped;
}

export interface ValidatedChatPayload {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  preferences: ConciergePreferences;
  conversationId: string;
}

const VALID_GROUPS = new Set<GroupSizeOption>(['solo', '2', '3-4', '5-6', '7+']);
const VALID_BUDGETS = new Set<BudgetTier>(['$', '$$', '$$$', '$$$$']);
const VALID_CATEGORIES = new Set<PlaceCategory>(['all', 'restaurant', 'park', 'activity']);

export function validateChatRequest(
  body: unknown
): { ok: true; data: ValidatedChatPayload } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request body.' };
  }

  const record = body as Record<string, unknown>;
  const rawMessage = typeof record.message === 'string' ? record.message.trim() : '';
  if (!rawMessage) {
    return { ok: false, error: 'Please enter a message before sending.' };
  }
  if (rawMessage.length > 2000) {
    return { ok: false, error: 'Message is too long (maximum 2,000 characters).' };
  }

  const rawPrefs = (record.preferences && typeof record.preferences === 'object'
    ? record.preferences
    : {}) as Record<string, unknown>;

  const neighborhood =
    typeof rawPrefs.neighborhood === 'string' ? rawPrefs.neighborhood.trim().slice(0, 140) : '';
  const groupSize: GroupSizeOption =
    typeof rawPrefs.groupSize === 'string' && VALID_GROUPS.has(rawPrefs.groupSize as GroupSizeOption)
      ? (rawPrefs.groupSize as GroupSizeOption)
      : '2';
  const budget: BudgetTier =
    typeof rawPrefs.budget === 'string' && VALID_BUDGETS.has(rawPrefs.budget as BudgetTier)
      ? (rawPrefs.budget as BudgetTier)
      : '$$';
  const activeCategory: PlaceCategory =
    typeof rawPrefs.activeCategory === 'string' &&
    VALID_CATEGORIES.has(rawPrefs.activeCategory as PlaceCategory)
      ? (rawPrefs.activeCategory as PlaceCategory)
      : 'all';
  const coordinates = isValidCoordinates(rawPrefs.coordinates) ? rawPrefs.coordinates : null;

  const history: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  if (Array.isArray(record.history)) {
    const recent = record.history.slice(-12);
    for (const entry of recent) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const role = item.role === 'user' || item.role === 'assistant' ? item.role : null;
      const content = typeof item.content === 'string' ? item.content.trim().slice(0, 3000) : '';
      if (role && content) {
        history.push({ role, content });
      }
    }
  }

  const rawConversationId =
    typeof record.conversationId === 'string' ? record.conversationId.trim().slice(0, 120) : '';
  const conversationId = rawConversationId || 'default';

  return {
    ok: true,
    data: {
      message: rawMessage,
      history,
      preferences: {
        neighborhood,
        groupSize,
        budget,
        activeCategory,
        coordinates,
      },
      conversationId,
    },
  };
}

export function buildGoogleMapsSearchUrl(name: string, area?: string): string {
  const query = area?.trim() ? `${name} ${area.trim()}` : name;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
