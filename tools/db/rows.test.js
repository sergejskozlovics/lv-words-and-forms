import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { readData } from './rows.js';

const folder = mkdtempSync(join(tmpdir(), 'rows-'));
after(() => rmSync(folder, { recursive: true, force: true }));
for (const name of ['lv-words', 'lv-forms']) mkdirSync(join(folder, name));
const word = (id, entry, more = '') =>
  writeFileSync(join(folder, 'lv-words', `${id}.yaml`), `entry: ${entry}\npart_of_speech: noun\nen: ["${id}"]\n${more}`);
word('malks[1]', 'malks', 'inflections: "malks.yaml"\nltg: ["molks"]\n');
word('malks[2]', 'malks');
word('malka', 'malka', 'description: { lv: "malka", ru: "дрова" }\n');
word('pile', 'pile', 'confused_with: ["pīle"]\n');
word('pīle', 'pīle');
writeFileSync(join(folder, 'lv-forms', 'malks.yaml'), 'entry: malks\ntables:\n  - type: base table\n    rows:\n      - id: head\n        values:\n          - singular\n      - id: genitive\n        values:\n          - malka\n');
const data = readData(join(folder, 'lv-words'), join(folder, 'lv-forms'));
const similar = (id) => JSON.parse(data.words.find((item) => item.id === id).similar ?? '[]');

test('similar: a form that is another headword, and confused words, both ways', () => {
  const genitive = { form: 'malka', of: 'malks', table: 'base table', row: 'genitive', column: 'singular' };
  assert.deepEqual(similar('malka'), [{ id: 'malks[1]', forms: [genitive] }]);
  assert.deepEqual(similar('malks[1]'), [{ id: 'malka', forms: [genitive] }]);
  assert.deepEqual(similar('pīle'), [{ id: 'pile', confused: true }]);
  assert.deepEqual(similar('malks[2]'), []);
});

test('the languages are those written in the files', () => {
  const found = new Set([...data.translations()].map((row) => row.language));
  assert.deepEqual([...found].sort(), ['en', 'ltg', 'lv']);
});
