/**
 * Writes the data into a SQLite file. The database is built beside the file and moved over it at
 * the end, so all old tables are gone and a failed import leaves the old file as it was.
 */
import { closeSync, existsSync, openSync, readSync, renameSync, rmSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { formMention, MODEL_VERSION } from './rows.js';

const SCHEMA = `
CREATE TABLE ModelVersion (id INTEGER PRIMARY KEY CHECK (id = 1), model_version INTEGER NOT NULL, data_revision TEXT NOT NULL);
CREATE TABLE InflectionData (
  id TEXT NOT NULL PRIMARY KEY, language TEXT NOT NULL, headword TEXT NOT NULL,
  part_of_speech TEXT NOT NULL, source_ids TEXT, json TEXT NOT NULL);
CREATE TABLE Source (
  id INTEGER PRIMARY KEY, long_name TEXT NOT NULL, short_name TEXT NOT NULL, short_url TEXT, long_url TEXT,
  licence TEXT NOT NULL, licence_url TEXT);
CREATE TABLE Tag (id INTEGER PRIMARY KEY, value TEXT NOT NULL UNIQUE);
CREATE TABLE WordEntry (
  id TEXT NOT NULL PRIMARY KEY, part_of_speech TEXT NOT NULL, gender TEXT, declension TEXT,
  conjugation TEXT, usage TEXT, tag_ids TEXT, next_word_hint TEXT,
  inflection_id TEXT REFERENCES InflectionData(id), see TEXT, see_also TEXT,
  position INTEGER NOT NULL, is_vulgar INTEGER NOT NULL, similar TEXT);
CREATE TABLE EntryReference (id INTEGER PRIMARY KEY, target_id TEXT NOT NULL REFERENCES WordEntry(id));
CREATE TABLE TranslationText (
  id INTEGER PRIMARY KEY, word_id TEXT NOT NULL REFERENCES WordEntry(id), language TEXT NOT NULL,
  position INTEGER NOT NULL, text TEXT NOT NULL, exact_word TEXT NOT NULL,
  search_word TEXT NOT NULL, all_senses_vulgar INTEGER NOT NULL, source_ids TEXT);
CREATE TABLE ExtraInfo (
  id INTEGER PRIMARY KEY, word_id TEXT NOT NULL REFERENCES WordEntry(id), language TEXT NOT NULL,
  text TEXT NOT NULL);
CREATE TABLE Mention (
  id INTEGER PRIMARY KEY, word_id TEXT REFERENCES WordEntry(id),
  inflection_id TEXT REFERENCES InflectionData(id), language TEXT NOT NULL, kind TEXT NOT NULL,
  position INTEGER, text TEXT NOT NULL, search_text TEXT NOT NULL, is_vulgar INTEGER, source_ids TEXT);
`;

const INDEXES = `
CREATE INDEX i1_text_search ON TranslationText(language, search_word);
CREATE INDEX i2_text_vulgar ON TranslationText(language, search_word) WHERE all_senses_vulgar = 1;
CREATE INDEX i3_text_word ON TranslationText(word_id, language, position);
CREATE INDEX i4_mention_form ON Mention(search_text, inflection_id) WHERE kind = 'form';
CREATE INDEX i5_mention_word ON Mention(word_id, kind, position, language);
CREATE INDEX i6_words_of_inflection ON WordEntry(inflection_id);
CREATE INDEX i7_extra_info ON ExtraInfo(word_id, language);
CREATE INDEX i8_forms_of_word ON InflectionData(language, headword);
CREATE VIRTUAL TABLE MentionFullSearch USING fts5(
  search_text, tags, content='', prefix='1 2 3', tokenize='unicode61 remove_diacritics 0');
-- language, kind and vulgarity are words of the index, so that a search does not read what it drops
INSERT INTO MentionFullSearch(rowid, search_text, tags)
  SELECT id, search_text, 'l' || language || ' k' || kind || ' v' || is_vulgar FROM Mention WHERE kind <> 'form';
`;

/** Refuses to replace a file that is something else than a SQLite database. */
function checkTarget(file) {
  if (!existsSync(file) || statSync(file).size === 0) return;
  const header = Buffer.alloc(16);
  const handle = openSync(file, 'r');
  readSync(handle, header, 0, 16, 0);
  closeSync(handle);
  if (header.toString('latin1') !== 'SQLite format 3\0') {
    throw new Error(`${file} exists and is not a SQLite database; it is left as it is`);
  }
}

/** Names of the tables that an existing database would lose. */
export function existingTables(file) {
  checkTarget(file);
  if (!existsSync(file) || statSync(file).size === 0) return [];
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").all().map((row) => row.name);
  } finally {
    db.close();
  }
}

const cell = (value) => (Array.isArray(value) ? JSON.stringify(value) : (value ?? null));

export function writeSqlite(file, data, revision, log = () => {}) {
  checkTarget(file);
  const building = `${file}.importing`;
  rmSync(building, { force: true });
  const db = new DatabaseSync(building, { enableForeignKeyConstraints: false });
  const counts = {};
  try {
    db.exec('PRAGMA journal_mode = OFF; PRAGMA synchronous = OFF;');
    db.exec(SCHEMA);
    db.exec('BEGIN');

    const statements = new Map();
    const insert = (table, row) => {
      let statement = statements.get(table);
      if (!statement) {
        const columns = Object.keys(row);
        statement = db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`);
        statements.set(table, statement);
      }
      statement.run(...Object.values(row).map(cell));
      counts[table] = (counts[table] ?? 0) + 1;
    };

    insert('ModelVersion', { id: 1, model_version: MODEL_VERSION, data_revision: revision });
    log('words ...');
    for (const tag of data.tags) insert('Tag', tag);
    for (const word of data.words) insert('WordEntry', word);
    for (const reference of data.references) insert('EntryReference', reference);
    log('translations ...');
    for (const row of data.translations()) insert('TranslationText', row);
    for (const row of data.extraInfo()) insert('ExtraInfo', row);
    log('descriptions and phrases ...');
    for (const row of data.phrases()) insert('Mention', row);
    log('inflection tables ...');
    for (const { row, forms } of data.inflections()) {
      insert('InflectionData', row);
      for (const form of forms) insert('Mention', formMention(row.id, form));
      if (counts.InflectionData % 5000 === 0) log(`  ${counts.InflectionData} of ${data.counts.forms}`);
    }
    for (const source of data.sources()) insert('Source', source);
    db.exec('COMMIT');

    log('indexes ...');
    db.exec(INDEXES);
    const broken = db.prepare('PRAGMA foreign_key_check').all();
    if (broken.length) throw new Error(`${broken.length} rows refer to rows that do not exist`);
    db.exec('ANALYZE');
    db.close();
  } catch (error) {
    db.close();
    rmSync(building, { force: true });
    throw error;
  }
  for (const suffix of ['-wal', '-shm', '-journal']) rmSync(`${file}${suffix}`, { force: true });
  renameSync(building, file);
  return counts;
}
