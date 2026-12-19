import type { GroundedPlace, VenueCategory } from '../types';
import { sanitizeExternalUrl } from './concierge';

const PARK_KEYWORDS = [
  'park',
  'garden',
  'botanical',
  'trail',
  'greenway',
  'plaza',
  'square',
  'promenade',
  'arboretum',
  'conservatory',
  'reserve',
  'beach',
  'pier',
  'meadow',
  'grove',
  'waterfront',
  'overlook',
  'woods',
  'forest',
  'lake',
  'pond',
  'nature',
];

const RESTAURANT_KEYWORDS = [
  'restaurant',
  'cafe',
  'café',
  'coffee',
  'bakery',
  'bistro',
  'bar',
  'pub',
  'grill',
  'kitchen',
  'diner',
  'pizzeria',
  'pizza',
  'sushi',
  'ramen',
  'taco',
  'taqueria',
  'noodle',
  'steakhouse',
  'trattoria',
  'osteria',
  'brasserie',
  'deli',
  'eatery',
  'brewery',
  'winery',
  'cocktail',
  'gelato',
  'ice cream',
  'patisserie',
  'boulangerie',
  'brunch',
  'boba',
  'tea',
  'lounge',
  'dining',
  'oyster',
  'izakaya',
  'dim sum',
];

const PARK_TYPES = new Set([
  'park',
  'national_park',
  'state_park',
  'garden',
  'botanical_garden',
  'playground',
  'dog_park',
  'hiking_area',
  'picnic_ground',
  'natural_feature',
  'beach',
  'campground',
  'marina',
]);

const RESTAURANT_TYPES = new Set([
  'restaurant',
  'cafe',
  'bakery',
  'bar',
  'coffee_shop',
  'meal_takeaway',
  'meal_delivery',
  'ice_cream_shop',
  'sandwich_shop',
  'pub',
  'wine_bar',
  'cocktail_bar',
  'brunch_restaurant',
  'breakfast_restaurant',
  'fast_food_restaurant',
  'fine_dining_restaurant',
  'seafood_restaurant',
  'steak_house',
  'sushi_restaurant',
  'ramen_restaurant',
  'pizza_restaurant',
  'italian_restaurant',
  'mexican_restaurant',
  'japanese_restaurant',
  'chinese_restaurant',
  'thai_restaurant',
  'indian_restaurant',
  'french_restaurant',
  'mediterranean_restaurant',
  'vegetarian_restaurant',
  'vegan_restaurant',
  'dessert_shop',
  'food_court',
]);

export function inferPlaceCategory(
  name: string,
  types?: ReadonlyArray<string> | null
): VenueCategory {
  if (types && types.length > 0) {
    for (const rawType of types) {
      const normalized = rawType.toLowerCase();
      if (RESTAURANT_TYPES.has(normalized) || normalized.endsWith('_restaurant')) {
        return 'restaurant';
      }
      if (PARK_TYPES.has(normalized)) {
        return 'park';
      }
    }
  }

  const lower = name.toLowerCase();
  if (PARK_KEYWORDS.some((kw) => lower.includes(kw))) {
    return 'park';
  }
  if (RESTAURANT_KEYWORDS.some((kw) => lower.includes(kw))) {
    return 'restaurant';
  }
  return 'activity';
}

function normalizeReviewSnippets(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const snippets: string[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string') {
      const text = entry.trim();
      if (text) snippets.push(text.slice(0, 260));
    } else if (entry && typeof entry === 'object') {
      const obj = entry as Record<string, unknown>;
      const text =
        typeof obj.text === 'string'
          ? obj.text.trim()
          : typeof obj.snippet === 'string'
            ? obj.snippet.trim()
            : typeof obj.review === 'string'
              ? obj.review.trim()
              : '';
      if (text) snippets.push(text.slice(0, 260));
    }
    if (snippets.length >= 2) break;
  }
  return snippets;
}

function fallbackNameFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(/\/place\/([^/]+)/);
    if (match?.[1]) {
      return decodeURIComponent(match[1].replace(/\+/g, ' '));
    }
    const query = parsed.searchParams.get('query') || parsed.searchParams.get('q');
    if (query) return query;
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'Google Maps Place';
  }
}

export function extractGroundedPlaces(steps: unknown): GroundedPlace[] {
  if (!Array.isArray(steps)) return [];

  const placesByUrl = new Map<string, GroundedPlace>();

  const upsert = (rawName: unknown, rawUrl: unknown, rawSnippets?: unknown) => {
    const safeUrl = sanitizeExternalUrl(typeof rawUrl === 'string' ? rawUrl : null);
    if (!safeUrl) return;

    const existing = placesByUrl.get(safeUrl);
    const name =
      typeof rawName === 'string' && rawName.trim()
        ? rawName.trim()
        : existing?.name || fallbackNameFromUrl(safeUrl);
    const reviewSnippets = normalizeReviewSnippets(rawSnippets);

    if (existing) {
      const mergedSnippets = [...existing.reviewSnippets];
      for (const s of reviewSnippets) {
        if (!mergedSnippets.includes(s) && mergedSnippets.length < 2) {
          mergedSnippets.push(s);
        }
      }
      placesByUrl.set(safeUrl, {
        ...existing,
        name: existing.name || name,
        reviewSnippets: mergedSnippets,
      });
    } else {
      placesByUrl.set(safeUrl, {
        name,
        url: safeUrl,
        category: inferPlaceCategory(name),
        reviewSnippets,
      });
    }
  };

  for (const rawStep of steps) {
    if (!rawStep || typeof rawStep !== 'object') continue;
    const step = rawStep as Record<string, unknown>;

    if (step.type === 'google_maps_result' && Array.isArray(step.result)) {
      for (const res of step.result) {
        if (!res || typeof res !== 'object') continue;
        const resultObj = res as Record<string, unknown>;
        if (Array.isArray(resultObj.places)) {
          for (const rawPlace of resultObj.places) {
            if (!rawPlace || typeof rawPlace !== 'object') continue;
            const place = rawPlace as Record<string, unknown>;
            upsert(
              place.name ?? place.title,
              place.url ?? place.uri,
              place.review_snippets ?? place.reviewSnippets
            );
          }
        }
      }
    } else if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const rawBlock of step.content) {
        if (!rawBlock || typeof rawBlock !== 'object') continue;
        const block = rawBlock as Record<string, unknown>;
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const rawAnn of block.annotations) {
            if (!rawAnn || typeof rawAnn !== 'object') continue;
            const ann = rawAnn as Record<string, unknown>;
            if (ann.type === 'place_citation') {
              upsert(
                ann.name ?? ann.title,
                ann.url,
                ann.review_snippets ?? ann.reviewSnippets
              );
            } else if (ann.type === 'url_citation') {
              upsert(ann.title ?? ann.name, ann.url);
            }
          }
        }
      }
    }
  }

  return Array.from(placesByUrl.values());
}

export function extractOutputText(
  directOutputText: unknown,
  steps: unknown
): string {
  if (typeof directOutputText === 'string' && directOutputText.trim()) {
    return directOutputText.trim();
  }
  if (!Array.isArray(steps)) return '';

  const chunks: string[] = [];
  for (const rawStep of steps) {
    if (!rawStep || typeof rawStep !== 'object') continue;
    const step = rawStep as Record<string, unknown>;
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const rawBlock of step.content) {
        if (!rawBlock || typeof rawBlock !== 'object') continue;
        const block = rawBlock as Record<string, unknown>;
        if (block.type === 'text' && typeof block.text === 'string' && block.text) {
          chunks.push(block.text);
        }
      }
    }
  }
  return chunks.join('').trim();
}
