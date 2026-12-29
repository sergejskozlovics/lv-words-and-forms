---
name: lv-verify-word
description: Verify that a Latvian word exists and is worth keeping, and that its translations (en/ru) and description are correct. Outputs keep / fix / move-to-excluded decisions for the Latvian dictionary project.
---

# Skill 1 – Verify a word (existence, translation, description)

Read [README.md](README.md) first (layout, schema, standing rules).


## Evidence order (strongest first)
1. The owner's own statement in the conversation (but verify it against your common knowledge and offer suggestions to the owner).
2. A native-speaker-level certainty of your own (the word is common, you can produce natural sentences).
3. Corpus usage: `https://korpuss.lv/` – the word appears in real text in the claimed meaning.
4. A published dictionary – **only if the owner allows it in the current session**.
5. Term databases for terminology: AkadTerm `https://www.akadterm.lv/term.php` (choose source language).
If evidence is below level 2 ⇒ not verified ⇒ exclude.

## Procedure for one word
1. **Form** – is it a lemma? Nouns: nominative singular (plural for plural-only nouns); verbs: infinitive; adjectives: masculine nominative singular; spelling with correct diacritics (`ā č ē ģ ī ķ ļ ņ š ū ž`). Mis-spellings (`nepiekapīgs`) are not entries – map them to the correct word (`nepiekāpīgs`) and tell the owner.
2. **Existence** – real, current Latvian word (not Russian/English loan typed by mistake, not a name of a thing that is not Latvian, not a corpus artefact). Names: keep only if the owner asked or the category is allowed (README rule 6).
3. **Lemma vs derived** – participles, `-šana`, `-šanās`, diminutives and agent nouns may be real but are lower priority; keep them only if you are confident of the meaning.
4. **Meaning(s)** – list the meanings you are sure of. Different meanings ⇒ later split with skill 4.
5. **Translations (`en`, `ru`)** – each must be a real equivalent of the *same* meaning, independently written (do not translate `ru` from `en`). Provide the best variants first, several if they differ in nuance (`to heal`, `to cure`, `to mend`; `залечить`, `вылечить`). Add a bracketed note only where it prevents confusion (`"to forget (vulgar)"`). Check part of speech agrees (`to` + verb for verbs; adjectives not nouns; plural words in plural).
6. **Description** – one sentence in Latvian (a definition, not a synonym list), plus equivalent `en` and `ru` sentences. Check: the three sentences say the same; it does not repeat the headword; it matches the translations; no copying of dictionary wording (paraphrase).
7. **Register** – add `usage` for colloquial, slang, vulgar, obsolete, technical; vulgar words get tag `vulgar`; discouraged words get `proscribed` + `see`.
8. **Decision**:
   * *Keep*: all of the above verified.
   * *Fix*: correct translations/pos/description in the yaml (add `sk` only if the owner asked).
   * *Exclude*: move the file out of the repository (`mv lv-words/<l>/<word>.yaml ../lv-pub-dict/_TODO-words/`; watch the case-insensitivity pitfall), run `find_refs.py <word>` and drop `see`/`see_also` that pointed to it (`dict_tools.py clean-refs`). Keep its forms file only if another entry names it.

## Batch mode (many words)
* Produce a list `word [pos]=en;en` per line, ~800 lines, sorted. Read it, write the *keep* words, move the rest. Keep the decisions in a log so the work can be audited.
* Never touch `auksīns` (owner removed it on purpose) or other words the owner explicitly removed; check `../lv-pub-dict/_TODO-words/` before re-adding something.
* After the batch: `python3 agent-skills/check_dictionary.py`.

## Rejecting words
A frequency-list item that is a truncated or misspelled form, a non-Latvian word or a corpus artefact (`test` for `tests`, `kokot`, `sakums` for `sākums`) is not given an entry; just report the word. An inflected form of a real word (`kura` -> `kurš`, `franči` -> `francūzis`) becomes a short pointer entry with `see`, not a rejection.

## Quality checklist (copy into your report)
- [ ] spelling/diacritics, lemma form
- [ ] real word in current use
- [ ] every `en` / `ru` variant is correct for the stated meaning
- [ ] part of speech, gender/declension, conjugation consistent (skill 2)
- [ ] description in lv/en/ru equivalent and non-circular
- [ ] register/tags correct; vulgar → tag `vulgar`
- [ ] excluded words moved out; references cleaned
