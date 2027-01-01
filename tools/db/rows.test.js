import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { chosenFolders } from './folders.js';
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

test('translations and forms of the folders beside, with their sources', () => {
  for (const name of ['lv2liv-translations', 'liv-forms']) mkdirSync(join(folder, name), { recursive: true });
  writeFileSync(
    join(folder, 'lv2liv-translations', 'malka.yaml'),
    'entry: malka\nliv: ["puud"]\nsources:\n  - long_name: "A"\n    licence: "CC BY-SA 4.0"\n    for: ["puud"]\n  - long_name: "B"\n    long_url: "https://example.org/"\n    licence: "CC BY-NC-SA 4.0"\n',
  );
  writeFileSync(join(folder, 'liv-forms', 'puud{noun}.yaml'), 'entry: puud\npart-of-speech: noun\ntags: [undeclinable]\nsources:\n  - long_name: "A"\n    licence: "CC BY-SA 4.0"\n');
  const more = readData(join(folder, 'lv-words'), join(folder, 'lv-forms'));
  const text = [...more.translations()].find((row) => row.language === 'liv');
  assert.deepEqual([text.text, text.source_ids], ['puud', [1]]);
  const forms = [...more.inflections()].find(({ row }) => row.language === 'liv');
  assert.deepEqual([forms.row.id, forms.row.headword, forms.row.source_ids, forms.forms], ['liv/puud{noun}.yaml', 'puud', [1], []]);
  assert.deepEqual(more.sources(), [
    { id: 1, long_name: 'A', short_name: 'A', short_url: null, long_url: null, licence: 'CC BY-SA 4.0', licence_url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
  ]);
});

test('the folders to include may be named by number or name', () => {
  const folders = ['lv-forms', 'liv-forms', 'lv2liv-translations'];
  assert.deepEqual(chosenFolders('', folders), folders);
  assert.deepEqual(chosenFolders('none', folders), []);
  assert.deepEqual(chosenFolders('3, lv-forms', folders), ['lv-forms', 'lv2liv-translations']);
  assert.throws(() => chosenFolders('4', folders), /no folder "4"/);
  const bare = readData(join(folder, 'lv-words'), join(folder, 'lv-forms'), []);
  assert.deepEqual([...bare.inflections()], []);
  assert.deepEqual(bare.warnings, []);
});
