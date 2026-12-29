---
name: lv-check-dictionary
description: Check the whole Latvian dictionary for structural and reference errors (yaml schema, file names, forms files, see/see_also targets, back references) using check_dictionary.py, and fix what it reports.
---

# Skill 3 – Check the whole dictionary

Read [README.md](README.md) first. Requirements: Python 3, PyYAML.

## Run
```bash
python3 agent-skills/check_dictionary.py            # ERROR and WARN lines + totals
python3 agent-skills/check_dictionary.py --info     # also INFO (advisory, thousands of lines)
python3 agent-skills/find_refs.py WORD               # where a word lives and who points at it
python3 agent-skills/dict_tools.py clean-refs        # remove see/see_also pointing to words that do not exist
python3 agent-skills/dict_tools.py rebuild           # regenerate generated lists after changes
```
Exit code 1 means at least one ERROR. **A healthy dictionary has `ERROR: 0`.** (2026-12-29: 40,634 entries, 1 error, 147 warnings about key order.)

## What is checked
| Level | Check | Fix |
|---|---|---|
| ERROR | yaml does not parse / not a mapping | repair the file (quote strings with `:` or `"`, keep lists as `- "…"`) |
| ERROR | file in the wrong letter folder | move to `lv-words/<first letter>/` (diacritic letters have own folders) |
| ERROR | file name ≠ `entry` (+`[N]` / `[proper]`) | rename the file or the `entry` |
| ERROR | unknown key / unknown tag / bad `part_of_speech` | use only the schema in README |
| ERROR | `gloss` without `sense`, non-integer `sense` | add `sense` or remove `gloss` |
| ERROR | `inflections` is a list, or names a file that is not in `lv-forms/<letter>/` | one existing file; split the word if it has two |
| ERROR | a text block without `lv`/`en`/`ru`, or with an unknown language | complete it |
| ERROR | senses of one part of speech are not neighbours (noun, adjective, noun) | renumber the `[N]` files |
| ERROR | `en` / `ru` empty (allowed only when `see` is present) | add translations or `see` |
| ERROR | noun without gender (not proper noun / plural-only / indeclinable) | add `gender` + `declension` |
| ERROR | bad `declension` (not 1–6) / bad `conjugation` (not 1, 2, 3, irregular, "3,2") | correct |
| ERROR | `plural-only` together with `singular-only` | keep one |
| ERROR | `[N]` indexes not 1..n, only one `[N]` file, or plain file + `[N]` files together | use skill 4 |
| ERROR | names differing only by case | proper noun → `Name[proper].yaml` |
| ERROR | `see`/`see_also` target does not exist | fix the spelling, retarget to `word[N]`, or delete the reference |
| ERROR | `see`/`see_also` target is a multi-meaning word without index (ambiguous) | point to the right `word[N]` |
| ERROR | `see`/`see_also` points to itself | delete |
| WARN | keys not in canonical order | `python3 agent-skills/dict_tools.py format FILE` |
| WARN | verb without conjugation; declension not matching the ending; adjective with gender; `proscribed` without `see`; duplicate values; two meanings with the same description | inspect and fix manually |
| INFO | no back reference; missing declension on -šanās-type nouns; example without the headword; vulgar tag without "(vulgar)" mark | optional improvements |

## Manual (semantic) checks the script cannot do
1. **`see` vs `see_also`** – `see` = this word is a variant/replacement/inflected form of the target (proscribed words, spellings, plurals, feminine forms); `see_also` = related. Do not put synonyms into `see`.
2. **Back references** – the owner likes them: if A `see_also` B, B should list A (or its family). INFO lines list the missing ones; add them when the relation is symmetric.
3. **Meaning indexes** – references must name the exact meaning (`grāmata[2]`), and `gloss` must really differ between the meanings.
4. **Excluded words** – a word moved out of the repository must no longer appear in any `see`/`see_also` (run `clean-refs`).
5. **Case collisions** – on macOS `Gana.yaml` = `gana.yaml`. After touching capitalised names confirm the lowercase twin still exists (`find_refs.py`).
6. **Sample read** – open 10 random files and check that description/translations agree (skill 1).

## Generated files (rebuild after tag/meaning changes)
`dict_tools.py rebuild` writes `lv-words.yaml` (compact grammar table), `sk.md` (all `sk` entries in full), `plural-only-words.md`, `singular-only-words.md`, `common-gender-words.md` into the root. They are not committed (`.gitignore`).

## Typical findings
Typical findings in past runs: references to words moved to `excluded-words/`, case collisions (`Romāns`/`romāns`), plain/`[N]` files coexisting.
