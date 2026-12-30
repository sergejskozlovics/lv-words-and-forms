# Skill: change the database structure

**The database structure is defined here, in `lv-words-and-forms`**: the model is described in
[data-model-sql.md](../data-model-sql.md) and written by `tools/db/`. The web app (repository
`vardnica.eu`, folder `web/`) only reads it. The two repositories share no code: whenever the
structure changes, both have to be changed by hand.

A change of the structure is: a table or column added, removed or renamed; a column or JSON value
that means something else; different indexes or full-text table; a different way of making the text
keys (`exact_word`, `search_word`, `search_text`) or of removing auxiliaries from forms.

## In this repository

1. `tools/db/rows.js`: the data, and **increment `MODEL_VERSION`**.
2. `tools/db/sqlite.js`: tables, indexes, full-text table.
3. `tools/db/normalize.js`, `fold.js`, `form_values.js`: only if keys or forms are made differently.
4. `tools/db/rows.test.js`, `data-model-sql.md`, and the file names with `_m<N>` in `README.md`.
5. `cd tools && npm test`.

## In vardnica.eu/web

| File | Change when |
|---|---|
| `server/dictionary/model_version.js` | **always**: set `SERVED_MODEL_VERSION` to the new `MODEL_VERSION` |
| `test/fixtures/dictionary.sql`, `accents.sql`, `similar.sql` | **always** (at least the `ModelVersion` row); also the tables and rows |
| `server/dictionary/providers/sqlite.js` | a table, column, index or the full-text table that is read |
| `server/dictionary/providers/words.js` | how rows become a word |
| `server/dictionary/providers/matching.js`, `server/dictionary/Dictionary.js` | what a provider returns, or how words are found |
| `server/dictionary/get_articles.js`, `src/components/` | the pages have to show something new or differently |
| `server/dictionary/languages.js` | `TranslationText` or `Mention` and their `language` |
| `server/dictionary/download.js` | `ModelVersion` itself or the names of released files |
| `shared/fold.js`, `server/dictionary/normalize.js` | the text keys: they must give what `tools/db/` gives |
| `withoutAuxiliary` in `providers/sqlite.js` | the auxiliaries in `tools/db/form_values.js` |
| `ADMIN.md`, `agent-skills/` | what they say is no longer true |

Then `npm test` and `npm run build`.

## Order of publishing

Commit both repositories. The web app reads only its own model, so publish the new database with
`tools/release.js` (only when the owner asks) **before** the web app is deployed.
