---
name: lv-bulk-and-grammar
description: Bulk workflow for turning word lists (frequency lists, wikidata, vulgar words) into complete yaml entries with the helper scripts in tools/, plus the grammar rules (conjugation, declension) every entry must follow.
---

# Skill 5 – Bulk enrichment and grammar rules

Read [yaml-format-for-agents.md](yaml-format-for-agents.md) and skills 1–2 first. Scripts live in `tools/` (run from the project root); `potential-words/` is the read-only source of earlier drafts, `lv-words/` is the result.

## Pipeline

> **History.** This pipeline ran in `../lv-pub-dict`, whose `tools/` are not in this repository and were written for the older layout (`lv-words.txt`, `part_of_speech_ex`, three languages). Do not run them on this repository. The grammar rules below still apply.

1. **Lists.** Word lists are `.txt` files (`40000-ok.txt` is ordered by frequency; lines may hold comma-separated words). `tools/todo.json` = potential-words files that still have no description; `tools/missing.json` = list words that have no potential-words file.
2. **Entries that already have a description** are copied unchanged into `lv-words/` (done for all list words).
3. **Everything else** is written with `tools/merge.py BATCH.txt`. A batch block is compact:
   `@stem` (existing potential-words file) or `@+stem` (new entry), then `D lv | en | ru` (description), `+en a; b` / `+ru …` (add translations; `=en`/`=ru` replace wrong ones), `E lv | en | ru` (example), `C lv | en | ru` (collocation), `F key value` (any other field, YAML value: `F conjugation 3`, `F see ["kurš"]`, `F tags ["unsure"]`); `!word reason` rejects a word. Entries with several meanings are written as `@+word[1]`, `@+word[2]` (plain `word` is then not written). The tool validates (part of speech, usage key, gender/declension of new nouns, conjugation of verbs, meaning index) and tags every entry `ai`. It never touches `lv-words.txt`, so batches can run in parallel.
4. **Splitting work.** For a large list, split the todo items into chunks (`tools/chunks/taskK.txt`), give each helper `tools/INSTRUCTIONS.md` and one chunk, and collect their reports (rejected words, `unsure` entries, doubtful corrections). Helpers must not edit `lv-words.txt`.
5. **Finish.** `python3 tools/conjugation.py` (dry run; read the differences, extend its lists when it is wrong, then `--write`), `python3 tools/declension.py`, `python3 tools/finalize.py` (rebuilds `lv-words.txt` from the files), `python3 agent-skills/check_dictionary.py`. Remaining `does not exist` errors are links to words not written yet; they disappear as more words are added, or are removed with `dict_tools.py clean-refs` at the very end.
6. **Quality rules for bulk work.** potential-words translations and conjugations are often wrong (`sers` "cheese", `lasīt` 2): check every gloss against the headword and correct it. Proper nouns get their capital letter in file name and `entry` (`Honda`), plus `proper_noun: true` and a `usage` such as `geography`, `given name`, `surname`. Pointer entries (`see`) for inflected, feminine, plural or misspelled forms are preferred over rejecting a word. Vulgar words keep tag `vulgar` and `(vulgar)` in the English gloss; definitions are neutral and lexicographic. Compound words get tag `compound`.
7. Keep change logs: `tools/conjugation-changes.tsv` and `tools/declension-changes.tsv` list old -> new values (a dry run must not overwrite them).

## Conjugation (verbs)
* **1** – one-syllable root after removing prefixes and `-ties`: `nest`, `vīt`, `spēt`, `klāt` (`sacīt` is 3, not 1: saku). Watch false prefix strips (`sa`+`cīt`): `sapņot`, `saldēt`, `nomāt` (to rent) are 2.
* **2** – `-ot` verbs, and `-āt/-ēt/-īt` verbs whose present keeps the vowel (`runāt` runāju, `strādāt`, `domāt`, `meklēt`, `spēlēt`, `medīt` medīju, `kristīt`, `zeltīt`, loan verbs in `-ēt`, `-izēt`).
* **3** – `-ināt` (all), and verbs whose present drops the vowel: `lasīt`, `rakstīt`, `darīt`, `mācīt`, `sēdēt`, `redzēt`, `gribēt`, `turēt`, `dziedāt`, `raudāt`, `zināt`, `stāvēt`, `palīdzēt`, `mīlēt` …
* **irregular** – `būt`, `iet`, `dot` and prefixed forms (`aiziet`, `atdot`, `doties`).
* **two numbers** – `"3,2"`: `mācīt`, `pētīt`, `slodzīt`, `sargāt`, `vēstīt`; `"2,3"`: `veltīt`. Reflexive and prefixed forms follow the base verb; a few split by meaning (`vēlēt` elect 2, `novēlēt` wish 3; `lādēt` charge 2, `nolādēt` curse 3).
* `tools/conjugation.py` encodes these rules (lists `THIRD`, `BOTH`, `FULL`); extend the lists rather than editing hundreds of files by hand.

## Declension (nouns)
* masculine `-s`/`-š` 1, `-is` 2, `-us` 3; feminine `-a` 4, `-e` 5, `-s` 6; masculine `-a`/`-e` (`puika`, `bende`, `Gēte`) keep 4/5; common gender gets `gender: common` + tag `common-gender`.
* irregular 2nd: `akmens`, `ūdens`, `suns`, `mēness`, `zibens`, `asmens`, `rudens`, `sāls` and their compounds.
* `-šanās` nouns: feminine, 4. Plural-only nouns: `-as` 4, `-es` 5, `-is` 6, `-i` masculine 1/2.
* Pronouns, adjectival nouns (`dzeramais`), indeclinable names (`Tartu`, `Dņipro`, `volvo`) and pure pointer forms may omit the number; `tools/declension.py` lists known fixes.

## Tags added by this workflow
`ai` (written by a model, not yet human-checked), `unsure` (doubtful meaning or form, see report), `compound`, `vulgar` (also set from `usage`/`(vulgar)` in potential-words), plus the older ones. `sk` marks entries the owner asked for.

## Lessons from rounds 3-4
* Never write both `@word` and `!word` for the same word in one batch: `merge.py` applies the `@` block first and leaves a stub in `lv-words/`. After a round, delete any `lv-words/` file that also exists in `excluded-words/` (the checker reports it).
* `extra_info` must be a `{lv, en, ru}` mapping, never a plain string and never empty.
* Pointer entries (`see`) are still nouns/verbs: give them `gender` and `declension` (or `conjugation`). A `see` target that is `word[1]`/`word[2]` must name the number.
* After the last round: write the base forms that `see` points to, then drop `see_also` targets that do not exist (they are optional extras), rebuild with `dict_tools.py rebuild` and `tools/finalize.py`, and run the checker (target: 0 errors).
* `tools/conjugation.py` defaults every unknown `-īt`/`-ēt` verb to 2, which is wrong for many native verbs (`bikstīt`, `vēdīt`, `pestīt` are 3). Only apply its `3 -> 2` rows for `-āt` and loan verbs (`-izēt`, `-ēt` borrowings); keep the per-word judgement for the rest.
* Usage limits stop subagents mid-task; their saved batch files are safe. Recompute what is missing (task stems with no file and no `!` line) and re-issue only that.
