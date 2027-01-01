# Latvian dictionary – agent skills

A Latvian-centred multilingual dictionary. One word (or one meaning of a word) = one `.yaml` file in
`lv-words/<first letter>/`, and its forms are in one file in `lv-forms/<first letter>/`. There is no
index of words: the files themselves are the list. Rejected words are moved out of this repository.

History: these skills came from the private working folder `../lv-pub-dict`. Its `tools/` (bulk loading,
form generator) and `potential-words/` stay there, and the tools were written for the older layout.

## Skills (read in this order)

| File | Use it to |
|---|---|
| [01-verify-word.md](01-verify-word.md) | decide keep / fix / exclude for a word; check translations and description |
| [02-fill-yaml-entry.md](02-fill-yaml-entry.md) | write or complete one entry with all fields |
| [03-check-dictionary.md](03-check-dictionary.md) | run `check_dictionary.py` and fix what it reports |
| [04-split-merge-meanings.md](04-split-merge-meanings.md) | split `word` into `word[1]`, `word[2]`…, or merge back |
| [05-bulk-and-grammar.md](05-bulk-and-grammar.md) | process word lists in bulk; conjugation and declension rules |
| [06-inflections.md](06-inflections.md) | generate and check the inflection tables in `lv-forms/` |
| [07-database-model.md](07-database-model.md) | change the database structure, and what then changes in `vardnica.eu` |

Format specifications: [yaml-format-for-agents.md](yaml-format-for-agents.md) (exact),
[yaml-format-for-people.md](../yaml-format-for-people.md) (short);
inflection files: [inflections-format-for-people.md](inflections-format-for-people.md).

## Schema in one glance

Key order: `entry, sense, gloss, part_of_speech, extra_info, base_form, proper_noun, gender,
declension, conjugation, next_word_hint, tags, usage, description, en, ru, lt, et, ltg, uk, be, de, fr, pl, sv, examples,
collocations, idioms, see, see_also, confused_with, references, inflections`.

Tags: `common-gender compound plural-only singular-only ai unsure sk proscribed vulgar rude homonym TODO indeclinable`.
`extra_info` (was `part_of_speech_ex`) is always an `{lv, en, ru}` mapping, never a plain string and never empty.

## Standing rules

1. After a change to the data, a new database is published with `tools/release.js` (commit and push first).
2. Every entry has `description`, and translations in `en`, `ru` and, where you are sure, the other languages
   (pointer entries that only have `see` may omit them). Every entry names exactly one forms file in `inflections`;
   a word that conjugates or declines in two ways is split into senses.
3. Machine-written entries carry the `ai` tag; doubtful forms or meanings carry `unsure`.
4. Conjugation: 1 = one-syllable root; 2 = present keeps the vowel + j (`runāt`, `meklēt`); 3 = present drops the vowel
   (`lasīt`, `sēdēt`, all `-ināt`); `būt`, `iet`, `dot` and their prefixed forms = `irregular`.
5. Declension: masculine `-s/-š` 1, `-is` 2, `-us` 3; feminine `-a` 4, `-e` 5, `-s` 6; `-šanās` nouns are feminine 4;
   `akmens/ūdens/suns/mēness/zibens/sāls` are 2. Substantivised `-ais` adjectives are exempt from the `-is` check.
6. Proper nouns: keep only well-known ones or those the owner asked for. A name that differs from a common word
   only by case is stored as `Name[proper]`.
7. Proscribed words (`proscribed`) must have `see` pointing to the recommended word; create that word if it is missing.
8. `see` / `see_also` must point to existing entries; remove references to excluded or non-existent words.
9. Do not write both `@word` and `!word` for the same word in one bulk batch.
10. The database structure is defined in this repository; a change of it also needs changes in `vardnica.eu`, see [07-database-model.md](07-database-model.md).
11. The file system is case-insensitive on macOS; `Name` and `name` cannot coexist except as `Name[proper]`.

## Tools

* `python3 agent-skills/check_dictionary.py [--info]` – validator; aim for `ERROR: 0`.
* `python3 agent-skills/dict_tools.py format|clean-refs|rebuild` – maintenance.
* `python3 agent-skills/find_refs.py WORD` – where a word lives and what points at it.

`lv-words/` **must remain public domain** (CC0 1.0): nothing copied from licensed sources, no `sources:` key; see [`sources:` and `references:`](yaml-format-for-agents.md#sources-and-references).

Translations into other languages go to `lv2<target>-translations/`. Each `lv2<target>-translations/` directory has its own licence file, `LICENSE` (or `LICENSE-<licence>` files), inside it: whoever adds translations puts there the licence under which they are shared.
See section 9 of [yaml-format-for-agents.md](yaml-format-for-agents.md).

After any change: run the checker. `dict_tools.py rebuild` is needed only when you want the generated lists.
