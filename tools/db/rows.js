/**
 * Turns the YAML files of lv-words and lv-forms, and of the folders beside them (<language>-forms,
 * lv2<language>-translations), into the rows of the data model in ../../data-model-sql.md.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parse } from 'yaml';
import { formValues, withoutAuxiliary } from './form_values.js';
import { exactKey, isVulgar, searchKey, spaced } from './normalize.js';
import { FORMS, TRANSLATIONS } from './folders.js';
import { fold } from './fold.js';
import { Sources } from './sources.js';

const PHRASES = ['examples', 'collocations', 'idioms'];

/** The centre of the dictionary; lv-words and lv-forms are named after it. */
const CENTRAL = 'lv';

/** A translation attribute, "en", "ltg": a language code with a list of words. */
const isTranslation = (key, value) => /^[a-z]{2,3}$/.test(key) && key !== 'see' && Array.isArray(value);

/**
 * The languages of the words: lv, the names of the translation attributes, and the names under which
 * texts of different languages are written in `description`, `extra_info`, `examples`,
 * `collocations` and `idioms`. Their order is that of the attributes in the files.
 */
function languagesOf(sources) {
  const found = new Set([CENTRAL]);
  for (const { data } of sources) {
    for (const [key, value] of Object.entries(data)) if (isTranslation(key, value)) found.add(key);
    const maps = [data.description, data.extra_info, ...PHRASES.flatMap((kind) => list(data[kind]))];
    for (const map of maps) for (const code of Object.keys(map ?? {})) found.add(code);
  }
  const order = [CENTRAL];
  for (const { data } of sources) {
    let next = 1;
    for (const key of Object.keys(data)) {
      if (key === CENTRAL || !found.has(key)) continue;
      if (!order.includes(key)) order.splice(next, 0, key);
      next = order.indexOf(key) + 1;
    }
  }
  return [...new Set([...order, ...found])]; // also those that only texts have
}

/**
 * The version of the data model, kept in the one row of ModelVersion. Increment it whenever the data
 * model changes (tables, columns, indexes or what a column means); release.js of the data repository
 * puts it into the names of the released files.
 */
export const MODEL_VERSION = 5;

const two = (number) => String(number).padStart(2, '0');
/** The revision of the data (ModelVersion.data_revision) made at a time: "2026-12-29_04-15", local time. */
export const dataRevision = (d = new Date()) =>
  `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}-${two(d.getMinutes())}`;

/** The folders beside lv-words whose names fit: [language, path]. */
function besides(wordsDir, pattern) {
  const root = dirname(resolve(wordsDir));
  return readdirSync(root, { withFileTypes: true })
    .flatMap((item) => {
      const language = item.isDirectory() && item.name.match(pattern)?.[1];
      return language && language !== CENTRAL ? [[language, join(root, item.name)]] : [];
    })
    .sort(([a], [b]) => a.localeCompare(b));
}

/**
 * Adds what a lv2<language>-translations folder has to the words, as if it were written in them,
 * and notes in `from` which sources each added text is from.
 */
function addTranslations(words, language, folder, registry, warnings) {
  const byId = new Map(words.map((word) => [word.id, word]));
  for (const [file, path] of yamlFiles(folder)) {
    const added = load(path);
    const id = file.slice(0, -'.yaml'.length);
    const word = byId.get(id);
    if (!word) {
      warnings.push(`${path}: there is no word "${id}" to translate`);
      continue;
    }
    const { data, from } = word;
    const note = (place, text) => {
      const ids = registry.of(added, text, path);
      if (ids) from.set(`${place}|${language}`, [...new Set([...(from.get(`${place}|${language}`) ?? []), ...ids])]);
    };
    const own = list(data[language]).map(String);
    for (const text of list(added[language]).map(String)) {
      if (own.includes(text)) continue;
      own.push(text);
      note(`name:${text}`, text);
    }
    if (own.length) data[language] = own;
    for (const key of ['description', 'extra_info']) {
      const text = added[key]?.[language];
      if (!text || data[key]?.[language]) continue;
      data[key] = { ...data[key], [language]: text };
      note(`${key}:0`, String(text));
    }
    for (const kind of PHRASES) {
      for (const phrase of list(added[kind])) {
        const at = list(data[kind]).findIndex((other) => other[CENTRAL] === phrase[CENTRAL]);
        if (at < 0) {
          warnings.push(`${path}: "${id}" has no ${kind} "${phrase[CENTRAL]}"`);
          continue;
        }
        if (!phrase[language] || data[kind][at][language]) continue;
        data[kind][at] = { ...data[kind][at], [language]: phrase[language] };
        note(`${kind}:${at}`, String(phrase[CENTRAL]));
      }
    }
  }
}

/** name in NFC without ".yaml" or with it -> path, of every .yaml file below a folder. */
function yamlFiles(folder, files = new Map()) {
  for (const item of readdirSync(folder, { withFileTypes: true })) {
    const path = join(folder, item.name);
    if (item.isDirectory()) yamlFiles(path, files);
    else if (item.name.endsWith('.yaml')) {
      const name = item.name.normalize('NFC');
      if (files.has(name)) throw new Error(`Two files have the name ${name}: ${files.get(name)} and ${path}`);
      files.set(name, path);
    }
  }
  return files;
}

function load(path) {
  try {
    const data = parse(readFileSync(path, 'utf8'));
    if (!data?.entry) throw new Error('no "entry"');
    return data;
  } catch (error) {
    throw new Error(`${path}: ${error.message}`);
  }
}

const list = (value) => (value === undefined || value === null ? [] : [value].flat());
const optional = (value) => (value === undefined || value === null || value === '' ? null : String(value));

/** How many cells of a forms file are named for one form; the first tables are the main ones. */
const PLACES = 3;

/** Where a forms file has each of the forms: form -> [{ table, row, column }]. */
function placesOf(path, wanted) {
  const places = new Map(wanted.map((form) => [form, []]));
  for (const table of load(path).tables ?? []) {
    const columns = table.rows.find((row) => row.id === 'head')?.values ?? [];
    for (const row of table.rows) {
      if (row.id === 'head') continue;
      row.values.forEach((value, i) => {
        for (const part of String(value).replaceAll('**', '').split(',')) {
          const found = places.get(withoutAuxiliary(part.trim().toLowerCase()).normalize('NFC'));
          if (!found) continue;
          // the reported mood is the same for all persons, so none is named
          const person = table.type === 'reported mood' ? undefined : row.id;
          const place = { table: table.type, ...(person && { row: person }), column: columns[i] };
          const known = found.some((other) => other.table === place.table && other.row === place.row && other.column === place.column);
          if (!known && found.length < PLACES) found.push(place);
        }
      });
    }
  }
  return places;
}

/**
 * Sets `similar` of each word, "did you mean?": the words it may be taken for. Those are the ones
 * of `confused_with`, and those spelled differently where a form of one is the headword of the
 * other (malka is a form of malks). It goes both ways; other meanings of the same headword are not
 * listed. A JSON array, in the order of the words, or null, of
 * `{ id, confused?: true, forms?: [{ form, of, table, row, column }] }`: `form` is the cell of a
 * forms table of the headword `of`, one of the two words, and is spelled as the other one.
 */
function findSimilar(sources, words, formFiles) {
  const byId = new Map(words.map((word) => [word.id, word]));
  const headwords = sources.map(({ data }) => String(data.entry).normalize('NFC'));
  const byHeadword = new Map(); // in lower case, as formValues() gives the forms
  sources.forEach(({ id }, i) => {
    const key = headwords[i].toLowerCase();
    if (!byHeadword.has(key)) byHeadword.set(key, []);
    byHeadword.get(key).push(id);
  });

  const entry = new Map(sources.map(({ id }, i) => [id, headwords[i]]));
  const similar = new Map(); // id -> Map(other id -> { confused, forms: Map(JSON -> form) })
  /** Both ways; `how` says why, the same for both. */
  const link = (a, b, how) => {
    if (entry.get(a) === entry.get(b)) return;
    for (const [from, to] of [[a, b], [b, a]]) {
      if (!similar.has(from)) similar.set(from, new Map());
      const others = similar.get(from);
      if (!others.has(to)) others.set(to, { confused: false, forms: new Map() });
      how(others.get(to));
    }
  };

  const matched = new Map(); // forms file -> { among: the headwords among its forms, places }
  for (const { id, data } of sources) {
    for (const name of list(data.confused_with)) {
      const target = String(name).normalize('NFC');
      if (byId.has(target)) link(id, target, (reason) => (reason.confused = true));
    }
    const file = byId.get(id).inflection_id;
    if (!file) continue;
    if (!matched.has(file)) {
      const path = formFiles.get(file);
      const among = [...formValues(readFileSync(path, 'utf8'))].map((form) => form.normalize('NFC')).filter((form) => byHeadword.has(form));
      matched.set(file, { path, among, places: null });
    }
    const found = matched.get(file);
    for (const form of found.among) {
      for (const other of byHeadword.get(form)) {
        if (entry.get(other) === entry.get(id)) continue;
        found.places ??= placesOf(found.path, found.among); // parsed only when it is needed
        for (const place of found.places.get(form)) {
          const cell = { form: entry.get(other), of: entry.get(id), ...place };
          link(id, other, (reason) => reason.forms.set(JSON.stringify(cell), cell));
        }
        link(id, other, () => {}); // also when no cell was found
      }
    }
  }

  for (const [id, others] of similar) {
    const rows = [...others]
      .sort(([a], [b]) => byId.get(a).position - byId.get(b).position)
      .map(([other, { confused, forms }]) => ({ id: other, ...(confused && { confused }), ...(forms.size && { forms: [...forms.values()] }) }));
    byId.get(id).similar = JSON.stringify(rows);
  }
}

/**
 * Reads the words at once and the forms files while their rows are taken, so that the millions of
 * rows are never all in memory.
 *
 * `sources()` is to be read last: the rows are those that the others name.
 *
 * @returns {{
 *   words: object[], tags: object[], references: object[], warnings: string[],
 *   counts: { words: number, forms: number },
 *   inflections: () => Iterable<{ row: object, forms: string[] }>,
 *   translations: () => Iterable<object>, extraInfo: () => Iterable<object>,
 *   phrases: () => Iterable<object>, sources: () => object[],
 * }}  Rows have the column names of the model. `id`s of the integer tables are not given, except
 *   for Tag and EntryReference, which words refer to; `see` and `see_also` are arrays or null.
 */
export function readData(wordsDir, formsDir, include = null) {
  const warnings = [];
  const wanted = (folder) => !include || include.includes(folder);
  const withForms = wanted('lv-forms');
  const formFiles = withForms ? yamlFiles(formsDir) : new Map();
  const sources = [...yamlFiles(wordsDir)]
    .sort(([a], [b]) => a.localeCompare(b, 'lv'))
    .map(([file, path]) => {
      const data = load(path);
      return { id: file.slice(0, -'.yaml'.length), data, vulgar: isVulgar({ tags: list(data.tags) }), from: new Map() };
    });
  if (!sources.length) throw new Error(`No .yaml files in ${wordsDir}`);
  const registry = new Sources(join(dirname(resolve(wordsDir)), 'source-links.yaml'));
  for (const [language, folder] of besides(wordsDir, TRANSLATIONS)) {
    if (wanted(basename(folder))) addTranslations(sources, language, folder, registry, warnings);
  }
  const otherForms = besides(wordsDir, FORMS)
    .filter(([, folder]) => wanted(basename(folder)))
    .map(([language, folder]) => [language, yamlFiles(folder)]);
  const ids = new Set(sources.map((source) => source.id));

  const tagValues = [...new Set(sources.flatMap(({ data }) => list(data.tags).map(String)))].sort();
  const tags = tagValues.map((value, i) => ({ id: i + 1, value }));
  const tagIds = new Map(tags.map((tag) => [tag.value, tag.id]));

  const references = [];
  const refer = (wordId, names) => {
    const own = [];
    for (const name of list(names)) {
      const target = String(name).normalize('NFC');
      if (!ids.has(target)) {
        warnings.push(`${wordId}: there is no word "${target}" to refer to`);
        continue;
      }
      references.push({ id: references.length + 1, target_id: target });
      own.push(references.length);
    }
    return own.length ? own : null;
  };

  const words = sources.map(({ id, data, vulgar }, position) => {
    const files = list(data.inflections).map((name) => String(name).normalize('NFC'));
    if (files.length > 1) throw new Error(`${id} names ${files.length} forms files; a word may have at most one`);
    let inflection = files[0] ?? null;
    if (inflection && !formFiles.has(inflection)) {
      if (withForms) warnings.push(`${id}: there is no forms file "${inflection}"`);
      inflection = null;
    }
    const own = [...new Set(list(data.tags).map((tag) => tagIds.get(String(tag))))];
    return {
      id,
      part_of_speech: String(data.part_of_speech),
      gender: optional(data.gender),
      declension: optional(data.declension),
      conjugation: optional(data.conjugation),
      usage: optional(data.usage),
      tag_ids: own.length ? own : null,
      next_word_hint: optional(data.next_word_hint),
      inflection_id: inflection,
      see: refer(id, data.see),
      see_also: refer(id, data.see_also),
      position,
      is_vulgar: vulgar ? 1 : 0,
      similar: null,
    };
  });
  findSimilar(sources, words, formFiles);

  const languages = languagesOf(sources);

  const namesOf = (data, language) => (language === CENTRAL ? [data.entry] : list(data[language])).map(String);

  /** "language|text" -> whether every word with this text is vulgar. */
  const allVulgar = new Map();
  for (const { data, vulgar } of sources) {
    for (const language of languages) {
      for (const text of namesOf(data, language)) {
        const key = `${language}|${text}`;
        allVulgar.set(key, vulgar && (allVulgar.get(key) ?? true));
      }
    }
  }

  function* translations() {
    for (const { id, data, from } of sources) {
      for (const language of languages) {
        for (const [position, text] of namesOf(data, language).entries()) {
          yield {
            word_id: id,
            language,
            position,
            text,
            exact_word: exactKey(text, language),
            search_word: searchKey(text, language),
            all_senses_vulgar: allVulgar.get(`${language}|${text}`) ? 1 : 0,
            source_ids: from.get(`name:${text}|${language}`) ?? null,
          };
        }
      }
    }
  }

  function* extraInfo() {
    for (const { id, data } of sources) {
      for (const [language, text] of Object.entries(data.extra_info ?? {})) {
        if (text) yield { word_id: id, language, text: String(text) };
      }
    }
  }

  /** The Mention rows of descriptions and phrases. */
  function* phrases() {
    for (const { id, data, vulgar, from } of sources) {
      const row = (language, kind, position, text) => ({
        word_id: id,
        inflection_id: null,
        language,
        kind,
        position,
        text: String(text),
        search_text: spaced(String(text)),
        is_vulgar: vulgar ? 1 : 0,
        source_ids: from.get(`${kind}:${position}|${language}`) ?? null,
      });
      for (const [language, text] of Object.entries(data.description ?? {})) {
        if (text) yield row(language, 'description', 0, text);
      }
      for (const kind of PHRASES) {
        for (const [position, phrase] of list(data[kind]).entries()) {
          for (const language of languages) {
            if (phrase[language]) yield row(language, kind, position, phrase[language]);
          }
        }
      }
    }
  }

  /** Each forms file of every language: its InflectionData row and, in Latvian, its single forms. */
  function* inflections() {
    for (const [language, files] of [[CENTRAL, formFiles], ...otherForms]) {
      for (const [file, path] of files) {
        const data = load(path);
        const row = {
          id: language === CENTRAL ? file : `${language}/${file}`,
          language,
          headword: exactKey(String(data.entry), language),
          part_of_speech: String(data['part-of-speech']),
          source_ids: registry.ofFile(data, path),
          json: JSON.stringify(data), // the whole file, as the page receives it
        };
        // only Latvian words are found by their forms
        yield { row, forms: language === CENTRAL ? [...formValues(readFileSync(path, 'utf8'))] : [] };
      }
    }
  }

  return {
    words,
    tags,
    references,
    warnings,
    counts: { words: words.length, forms: otherForms.reduce((sum, [, files]) => sum + files.size, formFiles.size) },
    inflections,
    translations,
    extraInfo,
    phrases,
    sources: () => registry.rows,
  };
}

/** The Mention row of one inflected form. */
export const formMention = (inflectionId, form) => ({
  word_id: null,
  inflection_id: inflectionId,
  language: CENTRAL,
  kind: 'form',
  position: null,
  text: form,
  search_text: fold(form),
  is_vulgar: null,
  source_ids: null,
});
