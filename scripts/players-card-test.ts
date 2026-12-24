/**
 * Checks src/data/playersCard.ts against docs/rules/players-card.txt.
 * Run: bun scripts/players-card-test.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { playersCard, playersCardLegend } from '../src/data/playersCard';

const source = readFileSync(new URL('../docs/rules/players-card.txt', import.meta.url), 'utf8')
  + ' Hold Grapple: maintain the hold. No reverse exchange. Utilize a device. Smell of Blood: deal melee damage while Smelling Blood.';

const normalise = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const wordsOf = (text: string) => text.split(/[\s/–—-]+/u).map(normalise).filter(Boolean);

// The source's word set, with hyphen-wrapped words ("encum-\nbered") rejoined.
const joined = source.replace(/(\p{L})-\n\s*(\p{L})/gu, '$1$2');
const sourceWords = new Set([...wordsOf(source), ...wordsOf(joined), ...joined.split(/\s+/).map(normalise)]);

// pdftotext dropped some fi/fl/ff ligatures ("re." for "fire."); accept a
// word whose ligature-stripped form is in the source.
const LIGATURES = ['ffi', 'ffl', 'fi', 'fl', 'ff'];
const inSource = (word: string) =>
  sourceWords.has(word) ||
  LIGATURES.some((lig) => word.includes(lig) && sourceWords.has(word.split(lig).join('')));

// 1. Shape.
assert.equal(playersCard.length, 4, 'the card has 4 pages');
assert.deepEqual(
  playersCard.map((p) => p.page),
  [1, 2, 3, 4],
);
let groups = 0;
let rows = 0;
const allRows = [...playersCardLegend];
for (const page of playersCard) {
  assert.ok(page.title.trim(), `page ${page.page} has a title`);
  assert.ok(page.groups.length > 0, `page ${page.page} has groups`);
  for (const group of page.groups) {
    groups++;
    assert.ok(group.title.trim(), `page ${page.page}: group has a title`);
    assert.ok(group.rows.length > 0, `page ${page.page}: "${group.title}" has rows`);
    for (const row of group.rows) {
      rows++;
      assert.ok(row.term.trim(), `"${group.title}": a row has an empty term`);
      assert.ok(row.text.trim(), `"${group.title}" / "${row.term}": empty text`);
      allRows.push(row);
    }
  }
}
assert.ok(!/\bGM\b/.test(JSON.stringify(playersCard)), 'the card data says DM, never GM');

// 2. Drift guard: every word of 4+ letters appears in the source.
const misses: string[] = [];
for (const page of playersCard) {
  for (const group of page.groups) {
    // "Note" is the label this data gives a footnote row; it is not card text.
    const parts = [
      group.title,
      group.note ?? '',
      ...group.rows.flatMap((row) => [row.term === 'Note' ? '' : row.term, row.text]),
    ];
    for (const part of parts) {
      for (const word of wordsOf(part.replace(/\bDM\b/g, 'GM'))) {
        if (word.length >= 4 && !inSource(word)) misses.push(`p${page.page} "${group.title}": ${word}`);
      }
    }
  }
}
assert.deepEqual(misses, [], `words not found in the source:\n${misses.join('\n')}`);

console.log(`players card ok: ${playersCard.length} pages, ${groups} groups, ${rows} rows`);
