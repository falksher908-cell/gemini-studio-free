import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConciergePromptContext,
  buildMapsGroundingTool,
  classifyPlaceCategory,
  extractGroundedPlaces,
  filterPlacesByCategory,
  formatItineraryText,
  reorderItineraryItem,
} from './concierge';
import type { ItineraryItem, WeekendBrief } from '../types/concierge';

test('extractGroundedPlaces extracts and deduplicates google_maps_result and annotations', () => {
  const steps = [
    {
      type: 'google_maps_result',
      result: [
        {
          places: [
            {
              name: 'McCarren Park',
              url: 'https://maps.google.com/?cid=101',
              review_snippets: [
                { text: 'Great sunny lawn for weekend picnics.', author: 'Alex' },
              ],
            },
            {
              name: 'Bad Link Place',
              url: 'javascript:alert(1)',
            },
          ],
        },
      ],
    },
    {
      type: 'model_output',
      content: [
        {
          type: 'text',
          text: 'Check out McCarren Park and Lilia for handmade pasta.',
          annotations: [
            {
              type: 'place_citation',
              name: 'McCarren Park',
              url: 'https://maps.google.com/?cid=101',
              review_snippets: ['Ignored duplicate snippet'],
            },
            {
              type: 'place_citation',
              name: 'Lilia',
              url: 'https://maps.google.com/?cid=202',
              review_snippets: ['Incredible pasta restaurant with great vibes.'],
            },
            {
              type: 'url_citation',
              title: 'Neighborhood Guide',
              url: 'https://example.com/guide',
            },
          ],
        },
      ],
    },
  ];

  const places = extractGroundedPlaces(
    steps,
    'Check out McCarren Park and Lilia, a beloved Italian restaurant.',
    'turn-1',
  );

  assert.equal(places.length, 3);
  assert.equal(places[0].name, 'McCarren Park');
  assert.equal(places[0].category, 'park');
  assert.equal(places[0].reviewSnippets.length, 1);
  assert.equal(places[0].reviewSnippets[0].author, 'Alex');
  assert.equal(places[1].name, 'Lilia');
  assert.equal(places[1].category, 'restaurant');
  assert.equal(places[2].name, 'Neighborhood Guide');
  assert.equal(places[2].sourceTurnId, 'turn-1');
});

test('classifyPlaceCategory classifies core weekend categories accurately', () => {
  assert.equal(classifyPlaceCategory('Golden Gate Botanical Garden'), 'park');
  assert.equal(classifyPlaceCategory('Sightglass Coffee Roasters'), 'cafe');
  assert.equal(classifyPlaceCategory('Chez Panisse Bistro'), 'restaurant');
  assert.equal(classifyPlaceCategory('SFMOMA Museum'), 'activity');
  assert.equal(classifyPlaceCategory('Mystery Venue', 'handmade taco kitchen'), 'restaurant');
});

test('buildConciergePromptContext formats neighborhood, group size, budget, and interests', () => {
  const brief: WeekendBrief = {
    neighborhood: 'Hayes Valley, San Francisco',
    groupSize: 4,
    budget: '$$',
    daySlot: 'saturday',
    interests: ['Outdoor seating', 'Scenic walks'],
  };
  const ctx = buildConciergePromptContext(brief);
  assert.match(ctx, /Hayes Valley, San Francisco/);
  assert.match(ctx, /4 people/);
  assert.match(ctx, /\$\$ \(\$20–\$45\/person\)/);
  assert.match(ctx, /Saturday/);
  assert.match(ctx, /Outdoor seating, Scenic walks/);
});

test('buildMapsGroundingTool includes coordinates only when valid', () => {
  assert.deepEqual(
    buildMapsGroundingTool({ latitude: 37.7764, longitude: -122.4242 }),
    { type: 'google_maps', latitude: 37.7764, longitude: -122.4242 },
  );
  assert.deepEqual(
    buildMapsGroundingTool({ latitude: 120, longitude: -122.4 }),
    { type: 'google_maps' },
  );
  assert.deepEqual(buildMapsGroundingTool({}), { type: 'google_maps' });
});

test('reorderItineraryItem swaps stops within the same day only', () => {
  const items: ItineraryItem[] = [
    {
      id: 'a',
      placeName: 'Park A',
      url: 'https://maps.google.com/?cid=1',
      category: 'park',
      day: 'saturday',
      timeSlot: 'Morning',
      note: '',
      addedAt: 1,
    },
    {
      id: 'b',
      placeName: 'Cafe B',
      url: 'https://maps.google.com/?cid=2',
      category: 'cafe',
      day: 'sunday',
      timeSlot: 'Morning',
      note: '',
      addedAt: 2,
    },
    {
      id: 'c',
      placeName: 'Bistro C',
      url: 'https://maps.google.com/?cid=3',
      category: 'restaurant',
      day: 'saturday',
      timeSlot: 'Evening',
      note: '',
      addedAt: 3,
    },
  ];

  const movedUp = reorderItineraryItem(items, 'c', 'up');
  assert.deepEqual(
    movedUp.map((i) => i.id),
    ['c', 'b', 'a'],
  );

  const unchanged = reorderItineraryItem(items, 'a', 'up');
  assert.deepEqual(
    unchanged.map((i) => i.id),
    ['a', 'b', 'c'],
  );
});

test('filterPlacesByCategory and formatItineraryText return expected output', () => {
  const places = [
    {
      id: '1',
      name: 'Alpha Park',
      url: 'https://maps.google.com/?cid=1',
      category: 'park' as const,
      reviewSnippets: [],
    },
    {
      id: '2',
      name: 'Beta Ramen',
      url: 'https://maps.google.com/?cid=2',
      category: 'restaurant' as const,
      reviewSnippets: [],
    },
  ];
  assert.equal(filterPlacesByCategory(places, 'all').length, 2);
  assert.equal(filterPlacesByCategory(places, 'park')[0].name, 'Alpha Park');

  const summary = formatItineraryText(
    {
      neighborhood: 'East Austin',
      groupSize: 2,
      budget: '$$',
      daySlot: 'either',
      interests: [],
    },
    [
      {
        id: 'x',
        placeName: 'Alpha Park',
        url: 'https://maps.google.com/?cid=1',
        category: 'park',
        day: 'saturday',
        timeSlot: 'Afternoon',
        note: 'Bring picnic blanket',
        addedAt: 1,
      },
    ],
  );
  assert.match(summary, /Daytripper Weekend Plan — East Austin \(2 people, \$\$\)/);
  assert.match(summary, /SATURDAY/);
  assert.match(summary, /Bring picnic blanket/);
});
