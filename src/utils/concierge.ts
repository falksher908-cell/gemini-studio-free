import type {
  BudgetTier,
  DaySlot,
  GroundedPlace,
  ItineraryItem,
  PlaceCategory,
  ReviewSnippet,
  WeekendBrief,
} from '../types/concierge';

export const BUDGET_LABELS: Record<BudgetTier, { label: string; guide: string }> = {
  $: { label: '$', guide: 'Under $20/person' },
  $$: { label: '$$', guide: '$20–$45/person' },
  $$$: { label: '$$$', guide: '$45–$90/person' },
  $$$$: { label: '$$$$', guide: '$90+/person' },
};

export const DAY_SLOT_LABELS: Record<DaySlot, string> = {
  saturday: 'Saturday',
  sunday: 'Sunday',
  either: 'Full Weekend',
};

export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  restaurant: 'Dining',
  park: 'Parks',
  cafe: 'Coffee & Drinks',
  activity: 'Activities',
  other: 'Local Spot',
};

export const SUGGESTED_NEIGHBORHOODS: Array<{
  name: string;
  latitude: number;
  longitude: number;
}> = [
  { name: 'Williamsburg, Brooklyn', latitude: 40.7081, longitude: -73.9571 },
  { name: 'Hayes Valley, San Francisco', latitude: 37.7764, longitude: -122.4242 },
  { name: 'Wicker Park, Chicago', latitude: 41.9088, longitude: -87.6796 },
  { name: 'Silver Lake, Los Angeles', latitude: 34.0869, longitude: -118.2702 },
  { name: 'Soho, London', latitude: 51.5136, longitude: -0.1365 },
  { name: 'East Austin, Austin', latitude: 30.2586, longitude: -97.7216 },
];

export const INTEREST_OPTIONS = [
  'Outdoor seating',
  'Scenic walks',
  'Live music',
  'Kid-friendly',
  'Art & galleries',
  'Local markets',
  'Late-night bites',
  'Dog-friendly',
];

export function normalizeReviewSnippets(raw: unknown): ReviewSnippet[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const out: ReviewSnippet[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      out.push({ text: item.trim() });
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const textCandidate =
        typeof rec.text === 'string'
          ? rec.text
          : typeof rec.snippet === 'string'
            ? rec.snippet
            : typeof rec.review === 'string'
              ? rec.review
              : typeof rec.content === 'string'
                ? rec.content
                : '';
      const authorCandidate =
        typeof rec.author === 'string'
          ? rec.author
          : typeof rec.author_name === 'string'
            ? rec.author_name
            : undefined;
      if (textCandidate.trim()) {
        out.push({
          text: textCandidate.trim(),
          ...(authorCandidate ? { author: authorCandidate.trim() } : {}),
        });
      }
    }
  }
  return out.slice(0, 2);
}

function matchCategory(text: string): PlaceCategory {
  const haystack = text.toLowerCase();

  if (
    /\b(park|garden|botanical|trail|greenway|meadow|conservatory|arboretum|promenade|plaza|commons|square|pier|beach|grove|reservoir|overlook)\b/.test(
      haystack,
    )
  ) {
    return 'park';
  }

  if (
    /\b(cafe|café|coffee|espresso|roasters|roastery|bakery|patisserie|tea house|matcha|bar|cocktail|brewery|taproom|wine bar|pub|lounge|speakeasy|gelato|ice cream)\b/.test(
      haystack,
    )
  ) {
    return 'cafe';
  }

  if (
    /\b(museum|gallery|theater|theatre|cinema|bowling|bookshop|bookstore|market|vintage|arcade|comedy|music hall|studio|pottery|zoo|aquarium|ferry|tour|kayak|climbing|library|bathhouse|spa)\b/.test(
      haystack,
    )
  ) {
    return 'activity';
  }

  if (
    /\b(restaurant|bistro|trattoria|osteria|pizzeria|ramen|sushi|taco|taqueria|diner|kitchen|brasserie|grill|steakhouse|noodle|dim sum|brunch|eatery|dining|food|pizza|burger|thai|italian|mexican|french|indian|japanese|korean|mediterranean|pasta)\b/.test(
      haystack,
    )
  ) {
    return 'restaurant';
  }

  return 'other';
}

export function classifyPlaceCategory(name: string, contextText = ''): PlaceCategory {
  const byName = matchCategory(name);
  if (byName !== 'other') {
    return byName;
  }
  return matchCategory(contextText);
}

function stablePlaceId(url: string): string {
  let hash = 0;
  for (let i = 0; i < url.length; i += 1) {
    hash = (hash * 31 + url.charCodeAt(i)) >>> 0;
  }
  return `place-${hash.toString(36)}`;
}

function findSentenceContext(fullText: string, name: string): string {
  if (!fullText || !name) return '';
  const idx = fullText.toLowerCase().indexOf(name.toLowerCase());
  if (idx === -1) return '';
  const start = idx + name.length;
  const rawAfter = fullText.slice(start, Math.min(fullText.length, start + 140));
  const stopIdx = rawAfter.search(/[.!?\n]/);
  return stopIdx === -1 ? rawAfter : rawAfter.slice(0, stopIdx);
}

function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractGroundedPlaces(
  steps: unknown[] | undefined,
  fullText = '',
  sourceTurnId?: string,
): GroundedPlace[] {
  if (!Array.isArray(steps)) {
    return [];
  }

  const byUrl = new Map<string, GroundedPlace>();

  const upsert = (rawName: unknown, rawUrl: unknown, rawSnippets: unknown) => {
    if (typeof rawUrl !== 'string' || !isSafeHttpUrl(rawUrl)) {
      return;
    }
    const url = rawUrl.trim();
    const name =
      typeof rawName === 'string' && rawName.trim()
        ? rawName.trim()
        : 'Google Maps Place';
    const snippets = normalizeReviewSnippets(rawSnippets);
    const existing = byUrl.get(url);

    if (existing) {
      if (existing.name === 'Google Maps Place' && name !== 'Google Maps Place') {
        existing.name = name;
        existing.category = classifyPlaceCategory(
          name,
          findSentenceContext(fullText, name),
        );
      }
      if (existing.reviewSnippets.length === 0 && snippets.length > 0) {
        existing.reviewSnippets = snippets;
      }
      return;
    }

    const context = `${snippets.map((s) => s.text).join(' ')} ${findSentenceContext(fullText, name)}`;
    byUrl.set(url, {
      id: stablePlaceId(url),
      name,
      url,
      category: classifyPlaceCategory(name, context),
      reviewSnippets: snippets,
      ...(sourceTurnId ? { sourceTurnId } : {}),
    });
  };

  for (const step of steps) {
    if (!step || typeof step !== 'object') continue;
    const s = step as Record<string, unknown>;

    if (s.type === 'google_maps_result' && Array.isArray(s.result)) {
      for (const res of s.result) {
        if (!res || typeof res !== 'object') continue;
        const r = res as Record<string, unknown>;
        if (Array.isArray(r.places)) {
          for (const place of r.places) {
            if (!place || typeof place !== 'object') continue;
            const p = place as Record<string, unknown>;
            upsert(p.name, p.url, p.review_snippets);
          }
        }
      }
    } else if (s.type === 'model_output' && Array.isArray(s.content)) {
      for (const block of s.content) {
        if (!block || typeof block !== 'object') continue;
        const b = block as Record<string, unknown>;
        if (b.type === 'text' && Array.isArray(b.annotations)) {
          for (const ann of b.annotations) {
            if (!ann || typeof ann !== 'object') continue;
            const a = ann as Record<string, unknown>;
            if (a.type === 'place_citation') {
              upsert(a.name, a.url, a.review_snippets);
            } else if (a.type === 'url_citation') {
              upsert(a.title, a.url, undefined);
            }
          }
        }
      }
    }
  }

  return Array.from(byUrl.values());
}

export function buildConciergePromptContext(brief: WeekendBrief): string {
  const parts: string[] = [];
  const neighborhood = brief.neighborhood.trim() || 'the current area';
  parts.push(`Neighborhood: ${neighborhood}`);
  parts.push(
    `Group size: ${brief.groupSize} ${brief.groupSize === 1 ? 'person' : 'people'}`,
  );
  parts.push(
    `Budget: ${brief.budget} (${BUDGET_LABELS[brief.budget]?.guide ?? 'flexible'})`,
  );
  parts.push(`Timing: ${DAY_SLOT_LABELS[brief.daySlot] ?? 'Weekend'}`);
  if (brief.interests.length > 0) {
    parts.push(`Preferences: ${brief.interests.join(', ')}`);
  }
  return `[Weekend Brief — ${parts.join(' · ')}]`;
}

export function buildMapsGroundingTool(brief: {
  latitude?: number | null;
  longitude?: number | null;
}): { type: 'google_maps'; latitude?: number; longitude?: number } {
  const hasLat =
    typeof brief.latitude === 'number' &&
    Number.isFinite(brief.latitude) &&
    brief.latitude >= -90 &&
    brief.latitude <= 90;
  const hasLng =
    typeof brief.longitude === 'number' &&
    Number.isFinite(brief.longitude) &&
    brief.longitude >= -180 &&
    brief.longitude <= 180;

  if (hasLat && hasLng) {
    return {
      type: 'google_maps',
      latitude: brief.latitude as number,
      longitude: brief.longitude as number,
    };
  }
  return { type: 'google_maps' };
}

export function filterPlacesByCategory(
  places: GroundedPlace[],
  category: PlaceCategory | 'all',
): GroundedPlace[] {
  if (category === 'all') {
    return places;
  }
  return places.filter((p) => p.category === category);
}

export function reorderItineraryItem(
  items: ItineraryItem[],
  id: string,
  direction: 'up' | 'down',
): ItineraryItem[] {
  const target = items.find((item) => item.id === id);
  if (!target) return items;

  const sameDay = items.filter((item) => item.day === target.day);
  const idxInDay = sameDay.findIndex((item) => item.id === id);
  const swapIdx = direction === 'up' ? idxInDay - 1 : idxInDay + 1;
  if (swapIdx < 0 || swapIdx >= sameDay.length) {
    return items;
  }

  const swapItem = sameDay[swapIdx];
  const fullA = items.findIndex((item) => item.id === target.id);
  const fullB = items.findIndex((item) => item.id === swapItem.id);
  const next = [...items];
  [next[fullA], next[fullB]] = [next[fullB], next[fullA]];
  return next;
}

export function formatItineraryText(
  brief: WeekendBrief,
  items: ItineraryItem[],
): string {
  const header = `Daytripper Weekend Plan — ${brief.neighborhood || 'Local Getaway'} (${brief.groupSize} ${brief.groupSize === 1 ? 'person' : 'people'}, ${brief.budget})`;
  if (items.length === 0) {
    return `${header}\n\nNo stops saved yet.`;
  }

  const renderDay = (day: 'saturday' | 'sunday', label: string) => {
    const dayItems = items.filter((item) => item.day === day);
    if (dayItems.length === 0) return '';
    const lines = dayItems.map(
      (item, index) =>
        `${index + 1}. [${item.timeSlot}] ${item.placeName} (${CATEGORY_LABELS[item.category]})\n   ${item.url}${item.note.trim() ? `\n   Note: ${item.note.trim()}` : ''}`,
    );
    return `${label}\n${lines.join('\n')}`;
  };

  const sections = [
    header,
    renderDay('saturday', 'SATURDAY'),
    renderDay('sunday', 'SUNDAY'),
  ].filter(Boolean);

  return sections.join('\n\n');
}
