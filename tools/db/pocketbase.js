/**
 * Writes the data into a PocketBase server (0.23 or newer) through its HTTP API.
 *
 * The old data is served while the new one is uploaded into collections named "..._new". One call
 * of PocketBase's collection import then deletes the old collections and renames the new ones in
 * one transaction, and MentionFullSearch is replaced right after it. Collections that are not of
 * the dictionary are left alone, and the API rules of the old ones are kept.
 *
 * Differences from the model, which PocketBase requires:
 * - a record id has at most 15 plain characters here, so the text id of a WordEntry or
 *   InflectionData is in the column `key`, and `id` is a hash of it; integer ids are written as 15
 *   digits, which keeps their order;
 * - foreign keys and the lists tag_ids, see, see_also are relation fields;
 * - NULL becomes "" or 0;
 * - a collection cannot be a virtual table, so MentionFullSearch is made afterwards with the SQL of
 *   ./mention_search.sql, which needs PocketBase 0.39 or newer.
 */
import { readFileSync } from 'node:fs';
import { numberId, textId } from './pocketbase_client.js';
import { formMention, MODEL_VERSION } from './rows.js';

export { connect } from './pocketbase_client.js';

const NAMES = ['ModelVersion', 'InflectionData', 'Tag', 'WordEntry', 'EntryReference', 'TranslationText', 'ExtraInfo', 'Mention'];
const NEW = '_new'; // the suffix of what is being filled
const RULES = ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule'];

const INDEXES = {
  InflectionData: ['UNIQUE key_inflection (key)'],
  Tag: ['UNIQUE value_tag (value)'],
  WordEntry: ['UNIQUE key_word (key)', 'i6_words_of_inflection (inflection_id)'],
  TranslationText: [
    'i1_text_search (language, search_word)',
    'i2_text_vulgar (language, search_word) WHERE all_senses_vulgar = 1',
    'i3_text_word (word_id, language, position)',
  ],
  ExtraInfo: ['i7_extra_info (word_id, language)'],
  Mention: [
    // without WHERE kind = 'form': PocketBase binds values, and SQLite then skips such an index
    'i4_mention_form (search_text, inflection_id)',
    'i5_mention_word (word_id, kind, position, language)',
  ],
};

/** The CREATE INDEX statements of a collection; index names are unique in the whole database. */
const indexes = (name, suffix = '') =>
  (INDEXES[name] ?? []).map((index) => {
    const [, unique, index_, rest] = index.match(/^(UNIQUE )?(\w+) (.*)$/);
    return `CREATE ${unique ?? ''}INDEX ${index_}${suffix} ON ${name}${suffix} ${rest}`;
  });

async function collectionsOf({ request }) {
  const { items } = await request('GET', '/api/collections?perPage=500&skipTotal=1');
  return items.filter((collection) => !collection.system);
}

/** The dictionary's collections that the server has; the import replaces them. */
export async function existingCollections(server) {
  return (await collectionsOf(server)).filter((collection) => NAMES.includes(collection.name));
}

/** Removes what an import that did not finish has left. */
async function deleteUnfinished(server, log) {
  const unfinished = async () => (await collectionsOf(server)).filter(({ name }) => NAMES.some((own) => name === own + NEW));
  let left = await unfinished();
  // one that another refers to can only be deleted after it
  while (left.length) {
    const failed = [];
    for (const collection of left) {
      try {
        await server.request('DELETE', `/api/collections/${collection.id}`);
        log(`  deleted ${collection.name}`);
      } catch (error) {
        failed.push({ ...collection, error });
      }
    }
    if (failed.length === left.length) {
      // references in a circle: empty the relation fields first
      let changed = false;
      for (const { id, fields } of failed) {
        const plain = fields.filter((field) => field.type !== 'relation');
        if (plain.length === fields.length) continue;
        await server.request('PATCH', `/api/collections/${id}`, { fields: plain, indexes: [] });
        changed = true;
      }
      if (!changed) throw failed[0].error;
    }
    left = await unfinished();
  }
}

const text = (name, extra) => ({ name, type: 'text', max: 1000000, ...extra });
const integer = (name) => ({ name, type: 'number', onlyInt: true });

async function createCollections({ request }) {
  const ids = {};
  const relation = (name, target, maxSelect = 1) => ({ name, type: 'relation', collectionId: ids[target], maxSelect });
  const create = async (name, fields) => {
    const collection = await request('POST', '/api/collections', {
      name: name + NEW,
      type: 'base',
      fields: fields(),
      indexes: indexes(name, NEW),
    });
    ids[name] = collection.id;
  };

  await create('ModelVersion', () => [integer('value')]);
  await create('InflectionData', () => [text('key', { required: true }), text('json')]);
  await create('Tag', () => [text('value', { required: true })]);
  await create('WordEntry', () => [
    text('key', { required: true }),
    ...['part_of_speech', 'gender', 'declension', 'conjugation', 'usage', 'next_word_hint', 'similar'].map((name) => text(name)),
    relation('tag_ids', 'Tag', 999),
    relation('inflection_id', 'InflectionData'),
    integer('position'),
    integer('is_vulgar'),
  ]);
  await create('EntryReference', () => [relation('target_id', 'WordEntry')]);

  // words and references refer to each other, so these two fields come after both collections
  const { fields } = await request('GET', `/api/collections/${ids.WordEntry}`);
  await request('PATCH', `/api/collections/${ids.WordEntry}`, {
    fields: [...fields, relation('see', 'EntryReference', 999), relation('see_also', 'EntryReference', 999)],
  });

  await create('TranslationText', () => [
    relation('word_id', 'WordEntry'),
    text('language'),
    integer('position'),
    text('text'),
    text('exact_word'),
    text('search_word'),
    integer('all_senses_vulgar'),
  ]);
  await create('ExtraInfo', () => [relation('word_id', 'WordEntry'), text('language'), text('text')]);
  await create('Mention', () => [
    relation('word_id', 'WordEntry'),
    relation('inflection_id', 'InflectionData'),
    text('language'),
    text('kind'),
    integer('position'),
    text('text'),
    text('search_text'),
    integer('is_vulgar'),
  ]);
}

/**
 * Deletes the old collections and gives the new ones their names, in one transaction. The other
 * collections are sent as they are, so that they stay.
 */
async function swapCollections(server) {
  const all = await collectionsOf(server);
  const named = new Map(all.map((collection) => [collection.name, collection]));
  const others = all.filter(({ name }) => !NAMES.some((own) => name === own || name === own + NEW));
  const renamed = NAMES.map((name) => {
    const collection = named.get(name + NEW);
    const old = named.get(name);
    const rules = old ? Object.fromEntries(RULES.map((rule) => [rule, old[rule] ?? null])) : {};
    return { ...collection, ...rules, name, indexes: indexes(name) };
  });
  await server.request('PUT', '/api/collections/import', { collections: [...others, ...renamed], deleteMissing: true });
}

/** Sends record requests in batches, a few at a time. */
function batcher({ request }, size, parallel, log) {
  let pending = [];
  const running = new Set();
  let done = 0;
  let error = null;

  async function send(requests) {
    try {
      await request('POST', '/api/batch', { requests });
    } catch (failed) {
      // a batch is all or nothing: if a repeated one finds its records, the first try saved them
      if (!(failed.again && JSON.stringify(failed.json).includes('validation_not_unique'))) throw failed;
    }
    const before = done;
    done += requests.length;
    if (Math.floor(done / 50000) > Math.floor(before / 50000)) log(`  ${done} records`);
  }

  async function start() {
    const batch = send(pending).catch((failed) => (error ??= failed)).finally(() => running.delete(batch));
    running.add(batch);
    pending = [];
    if (running.size >= parallel) await Promise.race(running);
    if (error) throw error;
  }

  return {
    async add(method, collection, body, id = '') {
      pending.push({ method, url: `/api/collections/${collection}/records${id && `/${id}`}`, body });
      if (pending.length >= size) await start();
    },
    async finish() {
      if (pending.length) await start();
      await Promise.all(running);
      if (error) throw error;
    },
  };
}

/** The statements of mention_search.sql: those that fill the table, then those of its triggers. */
function mentionSearchSql() {
  const script = readFileSync(new URL('./mention_search.sql', import.meta.url), 'utf8');
  // a trigger is one statement, although it has ";" inside
  const all = script.match(/\s*(?:CREATE TRIGGER[\s\S]*?END;|[^;]+;)/g).map((statement) => statement.trim());
  return { table: all.filter((s) => !s.includes('TRIGGER')), triggers: all.filter((s) => s.includes('TRIGGER')) };
}

/** Runs statements of MentionFullSearch; false when the server cannot. */
async function runSql({ request }, queries, log) {
  for (const query of queries) {
    try {
      // not repeated: a second INSERT would store every row twice
      await request('POST', '/api/sql', { query }, { retries: 0 });
    } catch (error) {
      log(`warning: MentionFullSearch is not complete, so words are not found inside phrases: ${error.message}`);
      log('  the rest of the data is imported; paste tools/db/mention_search.sql into the SQL console');
      return false;
    }
  }
  return true;
}

export async function writePocketBase(server, data, { log = () => {}, batchSize = 500, parallel = 2 } = {}) {
  const settings = await server.request('GET', '/api/settings');
  const oldBatch = settings.batch;
  log('creating the new collections ...');
  await deleteUnfinished(server, log);
  await createCollections(server);

  // batches are off by default; the old settings come back at the end
  await server.request('PATCH', '/api/settings', {
    batch: { enabled: true, maxRequests: batchSize, timeout: 120, maxBodySize: 0 },
  });
  try {
    const counts = {};
    const batch = batcher(server, batchSize, parallel, log);
    const add = async (collection, body) => {
      counts[collection] = (counts[collection] ?? 0) + 1;
      await batch.add('POST', collection + NEW, body);
    };
    // what a later row refers to has to be saved before it
    const section = async (title, rows) => {
      log(`${title} ...`);
      await rows();
      await batch.finish();
    };
    const wordRef = (key) => (key === null ? '' : textId(key));
    const referenceIds = (list) => (list ?? []).map(numberId);

    await add('ModelVersion', { id: numberId(1), value: MODEL_VERSION });
    await section('inflection tables', async () => {
      for (const { row } of data.inflections()) {
        await add('InflectionData', { id: textId(row.id), key: row.id, json: row.json });
      }
    });
    await section('words', async () => {
      for (const tag of data.tags) await add('Tag', { id: numberId(tag.id), value: tag.value });
    });
    await section('  entries', async () => {
      for (const { id, tag_ids, inflection_id, see, see_also, ...word } of data.words) {
        await add('WordEntry', {
          id: textId(id),
          key: id,
          ...word,
          tag_ids: referenceIds(tag_ids),
          inflection_id: wordRef(inflection_id),
        });
      }
    });
    await section('  see and see also', async () => {
      for (const reference of data.references) {
        await add('EntryReference', { id: numberId(reference.id), target_id: wordRef(reference.target_id) });
      }
    });
    await section('  linking them', async () => {
      for (const { id, see, see_also } of data.words) {
        if (!see && !see_also) continue;
        await batch.add('PATCH', 'WordEntry' + NEW, { see: referenceIds(see), see_also: referenceIds(see_also) }, textId(id));
      }
    });

    const numbered = async (collection, rows, number = 0) => {
      for (const row of rows) {
        const body = { id: numberId(++number), ...row };
        if ('word_id' in body) body.word_id = wordRef(body.word_id);
        await add(collection, body);
      }
      return number;
    };
    await section('translations', async () => {
      await numbered('TranslationText', data.translations());
      await numbered('ExtraInfo', data.extraInfo());
    });
    let mentions = 0;
    await section('descriptions and phrases', async () => {
      const rows = (function* () {
        for (const row of data.phrases()) yield { ...row, inflection_id: '' };
      })();
      mentions = await numbered('Mention', rows);
    });
    await section('inflected forms', async () => {
      for (const { row, forms } of data.inflections()) {
        const rows = forms.map((form) => ({ ...formMention(textId(row.id), form), position: 0, is_vulgar: 0 }));
        mentions = await numbered('Mention', rows, mentions);
      }
    });
    // the new full-text table is filled beside the old one, which is still being searched
    log('full-text search of phrases ...');
    const sql = mentionSearchSql();
    const beside = (query) => query.replaceAll('MentionFullSearch', `MentionFullSearch${NEW}`).replace(/\bFROM Mention\b/, `FROM Mention${NEW}`);
    const searchable = await runSql(server, sql.table.map(beside), log);

    log('replacing the old collections ...');
    await swapCollections(server);
    if (searchable) {
      // SQLite renames nothing while a trigger names a table that is not there
      const drops = ['insert', 'delete', 'update'].map((event) => `DROP TRIGGER IF EXISTS mention_search_${event};`);
      const rename = `${drops.join(' ')} DROP TABLE IF EXISTS MentionFullSearch; ALTER TABLE MentionFullSearch${NEW} RENAME TO MentionFullSearch;`;
      await runSql(server, [rename, ...sql.triggers], log);
    }
    return counts;
  } finally {
    await server.request('PATCH', '/api/settings', { batch: oldBatch });
  }
}
