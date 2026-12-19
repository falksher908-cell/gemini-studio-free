import test from 'node:test';
import assert from 'node:assert/strict';
import { extractGroundedPlaces, extractOutputText, inferPlaceCategory } from './grounding';

test('extractGroundedPlaces deduplicates google_maps_result and annotation citations', () => {
  const steps = [
    {
      type: 'google_maps_result',
      result: [
        {
          places: [
            {
              name: 'Dolores Park',
              url: 'https://maps.google.com/?cid=1',
              review_snippets: ['Great skyline views on sunny weekends.'],
            },
            {
              name: 'Unsafe Link',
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
          text: 'Try Dolores Park and Tartine.',
          annotations: [
            {
              type: 'place_citation',
              name: 'Dolores Park',
              url: 'https://maps.google.com/?cid=1',
              review_snippets: [{ text: 'Lively atmosphere for groups.' }],
            },
            {
              type: 'place_citation',
              name: 'Tartine Manufactory',
              url: 'https://maps.google.com/?cid=2',
            },
            {
              type: 'url_citation',
              title: 'SFMOMA Weekend Hours',
              url: 'https://www.sfmoma.org/',
            },
          ],
        },
      ],
    },
  ];

  const places = extractGroundedPlaces(steps);
  assert.equal(places.length, 3);
  assert.equal(places[0].name, 'Dolores Park');
  assert.equal(places[0].category, 'park');
  assert.equal(places[0].reviewSnippets.length, 2);
  assert.equal(places[1].name, 'Tartine Manufactory');
  assert.equal(places[2].name, 'SFMOMA Weekend Hours');
});

test('inferPlaceCategory prioritizes Google Places types over name heuristics', () => {
  assert.equal(inferPlaceCategory('Parkside Grill', ['restaurant']), 'restaurant');
  assert.equal(inferPlaceCategory('Golden Gate Park', ['park', 'tourist_attraction']), 'park');
  assert.equal(inferPlaceCategory('Modern Art Museum', ['museum']), 'activity');
  assert.equal(inferPlaceCategory('Blue Bottle Coffee'), 'restaurant');
});

test('extractOutputText falls back to combining model_output text blocks', () => {
  assert.equal(extractOutputText('Hello world', []), 'Hello world');
  assert.equal(
    extractOutputText(undefined, [
      { type: 'thought', summary: [] },
      { type: 'model_output', content: [{ type: 'text', text: 'Part 1. ' }] },
      { type: 'model_output', content: [{ type: 'text', text: 'Part 2.' }] },
    ]),
    'Part 1. Part 2.'
  );
});
