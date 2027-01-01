# Vārdnīca data model for SQLite

Each class is one table. Every table has a single-column primary key `id`, except the full-text
table, which is addressed by its `rowid`.
`PK` = primary key, `FK` = foreign key, `?` = may be NULL.

How the keys are indexed:

- **`PK, index automatic`**: a `TEXT` primary key. SQLite builds its index by itself.
- **`PK, rowid`**: an `INTEGER` primary key. The table is stored in this order, so it needs no index.
- **`index I1` ...**: the column belongs to an index that has to be created, listed under
  [Indexes](#indexes). SQLite does not index foreign keys by itself.

```mermaid
classDiagram
    direction LR

    class ModelVersion {
        <<singleton>>
        id : INTEGER PK, rowid, always 1
        model_version : INTEGER
        data_revision : TEXT
    }

    class WordEntry {
        id : TEXT PK, index automatic
        part_of_speech : TEXT
        gender : TEXT ?, masculine, feminine or common
        declension : TEXT ?
        conjugation : TEXT ?
        usage : TEXT ?
        tag_ids : TEXT ?, JSON array of Tag.id
        next_word_hint : TEXT ?
        inflection_id : TEXT FK ?, index I6
        see : TEXT ?, JSON array of EntryReference.id
        see_also : TEXT ?, JSON array of EntryReference.id
        position : INTEGER
        is_vulgar : INTEGER, 0 or 1
        similar : TEXT ?, JSON array of objects, see Rules
    }

    class TranslationText {
        id : INTEGER PK, rowid
        word_id : TEXT FK, index I3
        language : TEXT, index I1 I2 I3
        position : INTEGER, index I3
        text : TEXT
        exact_word : TEXT
        search_word : TEXT, index I1 I2
        all_senses_vulgar : INTEGER, index I2
        source_ids : TEXT ?, JSON array of Source.id
    }

    class ExtraInfo {
        id : INTEGER PK, rowid
        word_id : TEXT FK, index I7
        language : TEXT, index I7
        text : TEXT
    }

    class Tag {
        id : INTEGER PK, rowid
        value : TEXT, unique, index automatic
    }

    class EntryReference {
        id : INTEGER PK, rowid
        target_id : TEXT FK
    }

    class InflectionData {
        id : TEXT PK, index automatic
        language : TEXT, index I8
        headword : TEXT, index I8
        part_of_speech : TEXT
        source_ids : TEXT ?, JSON array of Source.id
        json : TEXT
    }

    class Source {
        id : INTEGER PK, rowid
        long_name : TEXT
        short_name : TEXT
        short_url : TEXT
        long_url : TEXT
        licence : TEXT
        licence_url : TEXT ?
    }

    class Mention {
        id : INTEGER PK, rowid
        word_id : TEXT FK ?, index I5
        inflection_id : TEXT FK ?, index I4
        language : TEXT, index I5
        kind : TEXT, index I5
        position : INTEGER ?, index I5
        text : TEXT
        search_text : TEXT, index I4
        is_vulgar : INTEGER ?
        source_ids : TEXT ?, JSON array of Source.id
    }

    class MentionFullSearch {
        <<FTS5 virtual table>>
        rowid : INTEGER PK, same as Mention.id
        search_text : TEXT, full-text index
        tags : TEXT, full-text index
    }

    TranslationText "1..*" --> "1" WordEntry : word_id
    ExtraInfo "0..*" --> "1" WordEntry : word_id

    WordEntry "0..*" ..> "0..*" Tag : tag_ids

    TranslationText "0..*" ..> "0..*" Source : source_ids
    Mention "0..*" ..> "0..*" Source : source_ids
    InflectionData "0..*" ..> "0..*" Source : source_ids

    WordEntry "1" --> "0..*" EntryReference : see
    WordEntry "1" --> "0..*" EntryReference : see_also
    EntryReference "0..*" --> "1" WordEntry : target_id

    WordEntry "0..*" --> "0..1" InflectionData : inflection_id

    Mention "0..*" --> "0..1" WordEntry : word_id
    Mention "0..*" --> "0..1" InflectionData : inflection_id
    MentionFullSearch "0..1" --> "1" Mention : rowid
```

## Rules

- **`ModelVersion` has exactly one row**. `model_version` is the version of this data model: whenever
  the model changes, increment `MODEL_VERSION` in `tools/db/rows.js`. The names of the released files
  end with it: `dictionary_m5.sqlite`.
- **`ModelVersion.data_revision`** says which data the file has, as `2026-12-29_04-15`: the name of the
  release, or the time of a local import. A diff changes it from its `<from>` to its `<to>`.
- **Arrows** point from the table that holds a key to the table that the key refers to.
- **Languages are codes** of 2–3 letters in the `language` columns, such as `lv`, `en`, `ltg`.
- **Latvian is a language like the others.** The headword is the `TranslationText` row with
  `language = 'lv'`, exactly one per `WordEntry`. The file name of a forms table is the
  `InflectionData.id`.
- **`Mention` has two sorts of rows.** Exactly one of `word_id` and `inflection_id` is set.

  | `kind` | Set | `position` | `text` | `search_text` |
  |---|---|---|---|---|
  | `form` | `inflection_id` | NULL | one inflected form, without auxiliaries such as "ar" | the form without diacritics |
  | `description` | `word_id` | 0 | the description | `spaced(text)` |
  | `examples`, `collocations`, `idioms` | `word_id` | index in the word's list | the phrase | `spaced(text)` |

  Rows with the same `word_id`, `kind` and `position` are one phrase in different languages.
- **A form leads to words** through `Mention.inflection_id` → `WordEntry.inflection_id`, so
  forms are not repeated for each sense that shares a table.
- **The import script computes what SQLite cannot**, with the functions in
  `tools/db/normalize.js`: the keys without diacritics, and `WordEntry.position` (Latvian
  alphabetical order).
- **Tags are referenced directly:** `WordEntry.tag_ids` holds the integer ids, such as `[1,7]`, and
  `Tag.value` the text, such as `rude`.
  SQLite cannot check them as foreign keys, so the import script has to. No search looks words up
  by tag; `json_each(tag_ids)` can list them if needed.
- **`see` and `see_also`** are two lists of `EntryReference` ids in `WordEntry`, in the order they are
  shown. `EntryReference.target_id` is the word referred to. SQLite cannot check the ids in the lists,
  so the import script has to.
- **`Source`** is one item of the `sources` of a file, once for all files that name it alike.
  `short_name` is what is shown (the `long_name` if the file has none); The short name leads to `short_url`, else
  to `long_url` (the record or page the data was taken from); `licence_url` is that of the file, else the Creative Commons page of the licence. A `source_ids` column is NULL where nothing
  has to be credited.
- **Folders beside `lv-words`** are imported too, those chosen with `--include` (all by default).
  `lv2<language>-translations/` add translations, descriptions and phrases to the words, as if written
  in them; a phrase is matched by its Latvian text. A text gets the sources whose `for` names it (a
  word by itself, a phrase by its Latvian), else those without `for`.
- **`InflectionData` has the tables of several languages** (`lv-forms`, `<language>-forms`). Outside
  Latvian the `id` is `<language>/<file name>`, no `WordEntry` names it and no `Mention` row lists
  its forms. A reader finds the tables of a word's translation by `language`, `headword` (the key of
  `entry`, as `TranslationText.exact_word`) and `part_of_speech`.
- **`similar`** lists the words shown as "Did you mean?": those of `confused_with` and those spelled
  differently where a form of one is the headword of the other (*malka* is a form of *malks*), both
  ways. Other meanings of the same headword are left out. The import script computes it. Each item
  is `{ "id": WordEntry.id, "confused": true ?, "forms": [ … ] ? }`; an item of `forms`,
  `{ "form", "of", "table", "row", "column" }`, says that the headword `form` is in that cell of the
  forms table of the headword `of`, with the ids used in `lv-forms`; `row` is left out where all rows
  of a table are alike (the reported mood).
- **Languages** are not listed anywhere. The import script takes `lv` and the names under which
  translations and texts are written in the files (`en:`, and the keys of `description`, `extra_info`,
  `examples`, `collocations`, `idioms`). A reader takes `lv` and the distinct `language` values of
  `TranslationText` and `Mention`.
- **Text keys** (`exact_word`, `search_word`, `search_text`) are part of the model: a reader makes
  the same keys from what is typed (`tools/db/normalize.js`, `fold.js`). Changing how they are made
  is a change of the model, so `MODEL_VERSION` is incremented.
- **Vulgar words** are those with a tag whose `value` is `vulgar` or `rude`. The import script copies this
  into `WordEntry.is_vulgar` and into `Mention.is_vulgar` of the word's texts.
  `TranslationText.all_senses_vulgar` is 1 only if every word with this text in this language is vulgar.
- **Rows are imported in the order of `WordEntry.position`** (then by the text's own `position`), so `ORDER BY id` gives
  the order in which hints are shown.
- **A word has at most one `InflectionData` row**, as it names at most one forms file. A word with
  two ways of conjugating or declining is split into two senses.
- **`MentionFullSearch` has a row for each `Mention` whose kind is not `form`.** It is contentless
  (`content=''`): it holds only the index, and its columns are read from `Mention` by the `rowid`.
  `tags` are three words, `l<language>`, `k<kind>` and `v<is_vulgar>`, such as `llv kexamples v0`, so
  that a search narrows these inside the index and does not read rows that it would drop.
  `prefix='1 2 3'` indexes the beginnings of words, for hints after one to three letters.
- **Gender of inflection tables** is inside `InflectionData.json`, in each table. The page picks
  the tables that fit `WordEntry.gender`.

## Searches

Each data endpoint calls one method of `server/dictionary/Dictionary.js`.

| HTTP endpoint | Method | Tables | Indexes |
|---|---|---|---|
| `GET /dict/hints` | `findHints` | `TranslationText`, `Mention`, `MentionFullSearch`, `WordEntry` | I1, I2, I4, I6, FTS5 |
| `GET /dict/search` | `searchWords` | the same, and `TranslationText` again for words that contain the text | I1, I4, FTS5 |
| `GET /dict/articles` | `lookupWords` | `WordEntry`, `TranslationText`, `Mention`, `ExtraInfo`, `EntryReference`, `Tag` | I1, I3, I5, I7 |
| `GET /dict/samples` | `sampleWords` | `WordEntry`, `TranslationText` | I3 |
| `GET /dict/inflections` | `getInflections` | `WordEntry`, `InflectionData`, `Source` | primary keys, I8 |

## Indexes

| No. | Index | Used for |
|---|---|---|
| I1 | `TranslationText(language, search_word)` | exact and prefix search |
| I2 | the same columns, only rows with `all_senses_vulgar = 1` | counting the hidden vulgar hints |
| I3 | `TranslationText(word_id, language, position)` | the headword and translations of a word |
| I4 | `Mention(search_text, inflection_id)`, only forms | finding an inflected form |
| I5 | `Mention(word_id, kind, position, language)` | a word's description and phrases |
| I6 | `WordEntry(inflection_id)` | form → words |
| I7 | `ExtraInfo(word_id, language)` | showing a word |
| I8 | `InflectionData(language, headword)` | the tables of a translation |

```sql
CREATE INDEX i1_text_search ON TranslationText(language, search_word);
CREATE INDEX i2_text_vulgar ON TranslationText(language, search_word) WHERE all_senses_vulgar = 1;
CREATE INDEX i3_text_word ON TranslationText(word_id, language, position);
CREATE INDEX i4_mention_form ON Mention(search_text, inflection_id) WHERE kind = 'form';
CREATE INDEX i5_mention_word ON Mention(word_id, kind, position, language);
CREATE INDEX i6_words_of_inflection ON WordEntry(inflection_id);
CREATE INDEX i7_extra_info ON ExtraInfo(word_id, language);
CREATE INDEX i8_forms_of_word ON InflectionData(language, headword);

-- words inside descriptions and phrases; fill it with the rows whose kind is not 'form'
CREATE VIRTUAL TABLE MentionFullSearch USING fts5(
  search_text, tags, content='', prefix='1 2 3', tokenize='unicode61 remove_diacritics 0');
INSERT INTO MentionFullSearch(rowid, search_text, tags)
  SELECT id, search_text, 'l' || language || ' k' || kind || ' v' || is_vulgar FROM Mention WHERE kind <> 'form';
```

- **Hints from phrases** ("some word starts with the input"):
  `MentionFullSearch MATCH 'search_text : "musu maj"* AND tags : ("llv" AND "kexamples" AND "v0")'`,
  the input being normalized like `search_text`.
- **Words that mention a text** (whole words): `MentionFullSearch MATCH 'search_text : "maja" AND tags : ("llv")'`.
- **Words that contain a text** (`searchWords`, when nothing else matches):
  `search_word LIKE '%…%'` reads the whole table. It happens only after Enter.

## The SQLite file

`tools/db/import-db.js ... --sqlite <file>` makes it; `release.js` of the data repository publishes it
as a GitHub release, and the server downloads it from the URL in `dictionary.file`. A file made
before the `tags` column was added is still read, with slower hints.

## Attributes the server does not use

They are left out of the diagram.

| Source | Attribute | Note |
|---|---|---|
| `lv-words` | `proper_noun` | read into memory, never used |
| `lv-words` | `dialectal` | read into memory, never shown; no word has it now |
| `lv-words` | `sense` | never read; the sense number is also in the id |
| `lv-words` | `gloss` | never read |
| `lv-words` | `references` | never read |
| `lv-words` | `base_form` | never read |

`InflectionData.json` is the whole forms file converted to JSON, unchanged. `GET /dict/inflections`
sends it with `sources` replaced by the `Source` rows of `source_ids`, and the page draws the tables from it: `entry`, `part-of-speech`, `variant` and
`tables`, each with `type`, `gender`, `declension`, `conjugation` and `rows`; the row with the id
`head` names the columns. A word that does not change its form has a file without `tables`.
