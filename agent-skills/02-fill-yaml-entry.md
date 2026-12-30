---
name: lv-fill-yaml-entry
description: Create or complete one .yaml entry of the Latvian dictionary with every relevant field (grammar, translations, description, examples, collocations, idioms, see/see_also, tags, inflections).
---

# Skill 2 – Fill all fields of a dictionary .yaml

Read [README.md](README.md) for the schema and key order. Verify the word first with [01-verify-word.md](01-verify-word.md).

## Steps
1. Decide the file name: `lv-words/<first letter>/<entry>.yaml` (diacritic letters have their own folder). Check whether the word already exists (`python3 agent-skills/find_refs.py WORD`). If it exists: edit it; if it exists with several meanings: edit the right `[N]` file; if it was removed earlier (`../lv-pub-dict/_TODO-words/`) and you are now confident: move it back.
2. Fill fields in schema order (see below). Write in the canonical style (`python3 agent-skills/dict_tools.py format FILE` produces it): double-quoted strings, lists with `  - "…"`, examples as nested mapping, collocations/idioms as one-line flow maps `{lv: "…", en: "…", ru: "…"}`; each text block also carries `lt et uk be de fr pl sv`.
3. Name the word's forms file in `inflections` (at most one, and every word should have it; create it with [06-inflections.md](06-inflections.md) if there is none). If you want to name two, split the word into meanings first ([why and how](06-inflections.md#one-file-per-meaning)).
4. Add back references (`see_also` from the targets to the new word) when it is a close relative.
5. Verify only the edited file(s). Do **not** check the whole dictionary after each new word (owner's rule); run `check_dictionary.py` when asked or after bulk/structural changes.
6. If the work was done at the owner's request add tag `sk` (and regenerate `sk.md`).

## Field-by-field rules
* **entry** – lemma. Quote reserved YAML words (`entry: "no"`). Names of people, places, brands and titles keep their capital letter in both `entry` and the file name (`Rīga.yaml`, `Honda.yaml`); demonyms (`latvietis`, `zemgalietis`) stay lower case.
* **part_of_speech** – exactly one of the allowed values. Participles: `participle`, or noun/adjective with `extra_info: "verb in participle form"`. Indeclinable words: `extra_info` "indeclinable" (no declension needed). Adjectives or participles used as nouns (`mirušais`, `brīvprātīgais`, `mīļākā`): `substantivized adjective` (keep gender and declension; no `extra_info` needed). Possessive pronouns declined like adjectives (`tavējs`, `savējs`, `mūsējs`): `nominalized adjective` (no gender or declension). Nouns in the genitive used as indeclinable adjectives (`divciparu`, `ikrīta`, `rakstveida`): `attributive genitive` (lv *ģenitīvenis*, no `extra_info`); words that fit none of the classes (`info`, `plus`, `mīnus`): `other` (no gender or declension); other indeclinable or nominative-form words used attributively (`pagaidas`, `nenieka`): `attributive noun` with `extra_info` "indeclinable attributive noun". Phrases/greetings: `phrase`.
* **gender/declension (nouns)** – masculine `-s/-š` → 1, `-is` → 2, `-us` → 3; feminine `-a` → 4, `-e` → 5, `-s` → 6. Irregular words (`ūdens`, `akmens`, `suns`, `mēness`, `zibens`, `sāls`, compounds of them) follow their real paradigm (2nd); explain the oddity in `extra_info`. Reflexive verbal nouns in `-šanās` (`tikšanās`) are feminine 4. Plural-only nouns: `-as` 4, `-es` 5, `-is` 6, `-i`/`-us` masculine. Pointer entries (`see`) still carry the gender/declension of their own ending. Common-gender nouns (`bārenis`, `barista`) get `gender: common` and tag `common-gender`. Adjectives carry no gender/declension. Check neighbours first, e.g.  `python3 -c "…"` over lv-words for words with the same ending.
* **conjugation (verbs)** – follow standard grammar, never a neighbouring entry (the old potential-words numbers were often wrong): 1 = one-syllable root (`nest`, `lūzt`, `spēt`, `dzīt`); 2 = present keeps the infinitive vowel + j (`runāt` runāju, `dzīvot`, `meklēt`, `medīt`); 3 = it does not (`lasīt` lasu, `sēdēt` sēžu, `zināt`, every `-ināt`); `būt`, `iet`, `dot` and their prefixed forms = `irregular`. Prefixed verbs take the number of the base verb (`palīdzēt` 3 like `līdzēt`). Check with `python3 tools/conjugation.py` (see skill 5). When speakers legitimately use two paradigms write a string such as `"3,2"` (`veltīt` is the model entry); verbs that are 2nd conjugation only, where this could be confused, say so in `extra_info`. Irregular verbs (`būt`, `iet`, `dot`…) use `irregular`.
* **next_word_hint** – a Latvian case question telling which form the next word takes ("ko?" accusative, "kam?" dative, "kā?" genitive, optionally with a preposition: "par ko?", "no kā?"; several: "kam? ko?", "ko? / kā?"). Add it **only where the case is not clear** (prepositions/postpositions, verbs with dative/genitive or prepositional complements, and cases like `sekmēt` "ko?" that learners confuse); do not add it to ordinary transitive verbs or to words that take no complement. Always quoted. Entries edited for it get `sk`.
* **tags** – see README. Plural-only nouns: store the plural headword (`ūsas`) and add `plural-only`. Verbs/nouns that exist only in singular: `singular-only`. Never invent new tags. `compound` marks a compound word (saliktenis: a single word made of two or more words, such as `zirgābols`, `pirmdiena`), `ai` marks machine-written entries, `unsure` marks a meaning or form that still needs a human check.
* **usage** – one English key from [usage-types.yaml](usage-types.yaml), e.g. `usage: "botany"`. That file holds the translations of every key; entries do not repeat them.
* **description** – one sentence in each language of the block; the same content; Latvian is a definition (not a translation of the English). Names: `"pilsēta Igaunijā"` / `"a city in Estonia"` / `"город в Эстонии"`; given names: `"sieviešu vārds"`.
* **translations** – `en`, `ru`, then `lt et ltg uk be de fr pl sv`: lists, best first, 1–5 variants, no duplicates, same meaning as the description; omit a language you are not sure of. For `proper_noun` use the established name (`Tartu`/`Тарту`).
* **examples** – 1–2 natural full sentences using the headword (or an inflected form); `en` and `ru` are translations of the same sentence; no quotation marks inside unless needed.
* **collocations** – typical word groups, same `{lv,en,ru}` triple; include the ones the owner asks for verbatim (`ļaužu čala`, `jāvelta laiks`). Prefer forms in which the word occurs in real text.
* **idioms** – fixed expressions or proverbs with the equivalent idiom (not a literal translation) in en and ru when one exists.
* **see** – variant or replacement pointers: proscribed forms (`apetelīgs` → `apetītelīgs`), spelling variants, plural/feminine forms pointing to the base (`abas` → `abi`). Pure pointer entries may have no `en`/`ru` but still need `part_of_speech`.
* **see_also** – related words; for multi-meaning targets use `word[N]`; add back references.
* **extra_info** – use for indeclinability, participle status, plural-only/feminine-form remarks, irregular declension, or "2nd conjugation only". For words often mistaken for this one, use `confused_with` (entry IDs, as in `see`).

## Templates
Noun
```yaml
entry: malka
part_of_speech: noun
gender: feminine
declension: 4
tags:
  - "sk"
description:
  lv: "sagatavoti koki vai zari kurināšanai"
  en: "prepared wood or branches for burning in a stove or fireplace"
  ru: "заготовленные дрова для топки"
en:
  - "firewood"
  - "fuel wood"
ru:
  - "дрова"
examples:
  - lv: "Mēs sagādājām malku ziemai."
    en: "We stocked up on firewood for the winter."
    ru: "Мы заготовили дрова на зиму."
collocations:
  - {lv: "malkas šķūnis", en: "woodshed", ru: "дровяной сарай"}
```
Verb with two conjugations (`veltīt`): `conjugation: 2,3` (no `extra_info` note needed) + collocations `jāveltī laiks (2. konj.)`, `jāvelta laiks (3. konj.)`.
Adjective: no gender/declension. Proper noun: `proper_noun: true`, `usage` domain, description, `en`/`ru` names.
Proscribed variant: tag `proscribed`, `description` "a proscribed word for …", `see` → the recommended word.
Vulgar word: normal place in `lv-words/`, tag `vulgar`, `(vulgar)` in the English gloss.

## After writing
* `inflections` names an existing file in `lv-forms/<first letter>/`.
* Rebuild derived lists when tags or meanings changed (`python3 agent-skills/dict_tools.py rebuild`, see skill 3).
