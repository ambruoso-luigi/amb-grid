import { test } from 'node:test';
import assert from 'node:assert/strict';
import { languageDestination } from '../.vitepress/theme/language-navigation.mjs';

const pages = {
  '/it/': [], '/en/': [],
  '/it/guide': [{ level: 2, id: 'inizio' }, { level: 3, id: 'getchanges' }],
  '/en/guide': [{ level: 2, id: 'start' }, { level: 3, id: 'getchanges' }],
  '/it/solo': [],
  '/it/different': [{ level: 2, id: 'uno' }],
  '/en/different': [{ level: 3, id: 'one' }]
};

test('switches matching pages and preserves technical or translated heading anchors', () => {
  assert.equal(languageDestination(pages, '/docs/it/guide', 'en', '#inizio'), '/docs/en/guide#start');
  assert.equal(languageDestination(pages, '/docs/en/guide', 'it', '#getchanges'), '/docs/it/guide#getchanges');
  assert.equal(languageDestination(pages, '/docs/it/guide.html', 'en'), '/docs/en/guide');
});

test('uses valid pages and drops unknown or ambiguous anchors', () => {
  assert.equal(languageDestination(pages, '/docs/it/solo', 'en', '#foo'), '/docs/en/');
  assert.equal(languageDestination(pages, '/docs/it/different', 'en', '#uno'), '/docs/en/different');
  assert.equal(languageDestination(pages, '/docs/it/guide', 'en', '#missing'), '/docs/en/guide');
  assert.equal(languageDestination(pages, '/docs/it/guide', 'en', '#%xx'), '/docs/en/guide');
});
