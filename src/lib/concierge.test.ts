import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConciergePromptContext,
  buildSearchQuery,
  formatPriceLevel,
  groupItineraryByDay,
  sanitizeExternalUrl,
  validateChatRequest,
} from './concierge';

test('sanitizeExternalUrl only permits http and https schemes', () => {
  assert.equal(sanitizeExternalUrl('https://maps.google.com/?cid=123'), 'https://maps.google.com/?cid=123');
  assert.equal(sanitizeExternalUrl('http://example.com/place'), 'http://example.com/place');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,hi'), null);
  assert.equal(sanitizeExternalUrl('not a url'), null);
  assert.equal(sanitizeExternalUrl(''), null);
});

test('validateChatRequest rejects empty messages and normalizes preferences', () => {
  const empty = validateChatRequest({ message: '   ' });
  assert.equal(empty.ok, false);

  const valid = validateChatRequest({
    message: 'Best weekend brunch spots?',
    conversationId: 'conv-1',
    preferences: {
      neighborhood: 'Ballard, Seattle',
      groupSize: '3-4',
      budget: '$$',
      activeCategory: 'restaurant',
      coordinates: { lat: 47.6687, lng: -122.3847 },
    },
    history: [{ role: 'user', content: 'Hi' }, { role: 'system', content: 'Ignored' }],
  });

  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.preferences.neighborhood, 'Ballard, Seattle');
    assert.equal(valid.data.preferences.groupSize, '3-4');
    assert.equal(valid.data.preferences.budget, '$$');
    assert.equal(valid.data.history.length, 1);
  }
});

test('validateChatRequest drops out-of-range coordinates safely', () => {
  const res = validateChatRequest({
    message: 'Find parks',
    preferences: {
      coordinates: { lat: 250, lng: -999 },
    },
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.preferences.coordinates, null);
  }
});

test('buildConciergePromptContext and buildSearchQuery tailor strings accurately', () => {
  const context = buildConciergePromptContext({
    neighborhood: 'Brooklyn Heights',
    groupSize: '5-6',
    budget: '$$$',
    activeCategory: 'park',
    coordinates: null,
  });
  assert.match(context, /Brooklyn Heights/);
  assert.match(context, /5–6 people/);
  assert.match(context, /\$\$\$/);

  assert.equal(
    buildSearchQuery('restaurant', 'SoHo', '$'),
    'casual affordable restaurants in SoHo'
  );
  assert.equal(buildSearchQuery('park', 'Austin', '$$'), 'parks and green spaces in Austin');
});

test('formatPriceLevel maps Google Places enums and numeric levels', () => {
  assert.equal(formatPriceLevel('PRICE_LEVEL_FREE'), 'Free');
  assert.equal(formatPriceLevel('PRICE_LEVEL_MODERATE'), '$$');
  assert.equal(formatPriceLevel('PRICE_LEVEL_VERY_EXPENSIVE'), '$$$$');
  assert.equal(formatPriceLevel(3), '$$$');
  assert.equal(formatPriceLevel(undefined), null);
});

test('groupItineraryByDay buckets items cleanly by day', () => {
  const grouped = groupItineraryByDay([
    {
      id: '1',
      name: 'Golden Gate Park',
      category: 'park',
      day: 'Saturday',
      note: '',
      savedAt: '2026-12-18T00:00:00Z',
    },
    {
      id: '2',
      name: 'Tartine Bakery',
      category: 'restaurant',
      day: 'Sunday',
      note: 'Arrive early',
      savedAt: '2026-12-18T00:00:00Z',
    },
  ]);

  assert.equal(grouped.Saturday.length, 1);
  assert.equal(grouped.Sunday.length, 1);
  assert.equal(grouped.Flexible.length, 0);
});
