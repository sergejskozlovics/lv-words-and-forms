# How to write a dictionary entry (short guide)

One word = one text file in **YAML** format. Save it as **UTF-8** (plain text editor, no Word).

**`lv-words/` must remain public domain** (CC0 1.0): write entries in your own words and copy nothing from dictionaries or other licensed works.

## Where to put the file
* `lv-words/<first letter>/<word>.yaml` – the subfolder is the word's **first letter**, including Latvian letters: `lv-words/ā/ābols.yaml`, `lv-words/š/šalle.yaml`, `lv-words/r/Rīga.yaml`.
* Its forms go to `lv-forms/<first letter>/<word>{<part of speech>}.yaml`, named in the `inflections:` line.
* **Vulgar words** are stored like any other word and get the tag `vulgar` (or `rude`).
* Several meanings → several files: `burka[1].yaml`, `burka[2].yaml` (see below).

## Minimal entry (noun)
```yaml
entry: malka
part_of_speech: noun
gender: feminine
declension: 4
description:
  lv: "sagatavoti koki kurināšanai"
  en: "prepared wood for burning"
  ru: "заготовленные дрова для топки"
en:
  - "firewood"
ru:
  - "дрова"
examples:
  - lv: "Mēs sagādājām malku ziemai."
    en: "We stocked up on firewood for the winter."
    ru: "Мы заготовили дрова на зиму."
collocations:
  - {lv: "malkas šķūnis", en: "woodshed", ru: "дровяной сарай"}
inflections: "malka{noun}.yaml"
```
Always keep the quotes around text. Write the lines in the order of the table below.
Real entries also give `lt et uk be de fr pl sv` in `description`, `examples` and `collocations`, and as lists after `ru` (`ltg` as a list only).

## All fields
In the order they are written. Only `entry` and `part_of_speech` are in every file; most words also have
`description`, translations, examples, collocations and `inflections`.

| field | what to write | when |
|---|---|---|
| `entry` | the word itself, as in the file name | always |
| `sense` | number of the meaning, the same as `[N]` in the file name | word with several meanings |
| `gloss` | a few English words telling the meaning apart, e.g. "a (glass) jar" | optional, with `sense` |
| `part_of_speech` | noun, verb, adjective … (list below) | always |
| `extra_info` | a remark shown with the part of speech, in `lv`, `en`, `ru`, e.g. "indeclinable noun", "plural of aizkars" | when the reader should know it |
| `base_form` | the dictionary word this entry is a form of | rare, with tag `homonym` |
| `proper_noun` | `true` | names of people and places, surnames, titles |
| `gender` | masculine, feminine or common | nouns |
| `declension` | 1–6 | nouns |
| `conjugation` | 1, 2, 3, irregular, or two such as `2,3` | verbs |
| `next_word_hint` | the case question for the next word, e.g. "ko?" | only where it is not obvious |
| `tags` | labels from a fixed list (below) | when one applies |
| `usage` | one register or subject, e.g. "botany" | when it applies |
| `description` | one sentence saying what the word means | every word |
| `en`, `ru`, `lt`, `et`, `ltg`, `uk`, `be`, `de`, `fr`, `pl`, `sv` | lists of translations | where it is possible to provide translations (for some languages, such as Latgalian `ltg`, it may be difficult because there is little data) |
| `examples` | whole sentences with the word, each with translations | 1–2 |
| `collocations` | common word groups, each with translations | where useful |
| `idioms` | set expressions and proverbs, each with the matching expression | where there are any |
| `see` | the word to look at instead (this one is only another form or spelling of it) | variants and discouraged forms |
| `see_also` | related words | where useful |
| `confused_with` | entries often mistaken for this one, written as in `see`, e.g. `aizkars` in `auskars` | where useful |
| `references` | web addresses that settle a question about the word. Just pointers: using the entry brings no obligation to cite them or to follow their licence. Entries have no `sources` key, which in the other folders does oblige to credit the source and comply with its licence | rare |
| `inflections` | at most one file in `lv-forms/<first letter>/` with this word's forms, e.g. "malka{noun}.yaml". Meanings that inflect differently are separate word files, such as `vēlēt[1]` and `vēlēt[2]` ([more](agent-skills/inflections-format-for-people.md#meanings-that-inflect-differently)) | every word |

In `description`, `examples`, `collocations` and `idioms`, each text is given under its language code:
`lv`, `en`, `ru` always, then `lt et uk be de fr pl sv`.

## Fields in short
* `part_of_speech`: noun, verb, adjective, adverb, interjection, numeral, participle, substantivized adjective, nominalized adjective, attributive noun, attributive genitive, other, pronoun, particle, conjunction, preposition, phrase.
* Nouns: `gender` = masculine / feminine / common (common = kopdzimtes, e.g. *barista*; then add tag `common-gender`) and `declension` 1–6 (1 -s/-š, 2 -is, 3 -us, 4 -a, 5 -e, 6 fem. -s). Verbs: `conjugation` 1, 2, 3 or irregular (1 = one-syllable root such as *nest*; 2 = *runāt*, *dzīvot*, *meklēt*; 3 = *lasīt*, *sēdēt*, *zināt*, all *-ināt*; *būt, iet, dot* = irregular). Adjectives: neither.
* `base_form` (optional): the dictionary form this entry is an inflected form of, e.g. `base_form: "raudzīt"` for *raugi* "look!" and `base_form: "raugs"` for *raugi* "yeast" (plural). The target must exist as an entry. Use it together with the tag `homonym`.
* `en`, `ru`, `lt`, `et`, `ltg`, `uk`, `be`, `de`, `fr`, `pl`, `sv`: lists of translations, best first.
* `extra_info`: a remark in `lv`, `en`, `ru`, e.g. "plural of aizkars".
* `tags`: `sk`, `plural-only`, `singular-only`, `common-gender`, `proscribed` (discouraged form), `vulgar`, `rude`, `indeclinable` (the word does not decline), `TODO` (entry needs further work), `homonym` (the headword is also a form of another word; the senses are different words), `compound` (saliktenis: a single word made of two or more words, e.g. `zirgābols`, `pirmdiena`; not for international, classical Greek/Latin words such as `termodinamika` or `antivīruss`), `ai`, `unsure`.
* `usage` (register or subject): one English key from [usage-types.yaml](agent-skills/usage-types.yaml), e.g. `usage: "botany"`. That file holds the translations of every key; entries do not repeat them.
  Common keys: `colloquial`, `slang`, `archaic`, `regional`, `figurative`, `given name`, `surname`, `geography`, `medicine`, `tech`, `botany`, `zoology`, `chemistry`, `math`.
  ```yaml
  usage: "colloquial"
  ```
* `next_word_hint`: add the case question only where it is not clear, e.g. `"ko?"`, `"kam?"`, `"par ko?"`.

## `see` and `see_also`
* `see` – **the same word** in another form: a wrong/discouraged spelling or a variant points to the correct one.
  ```yaml
  entry: apetelīgs
  part_of_speech: adjective
  tags:
    - "proscribed"
  see:
    - "apetītelīgs"
  ```
* `see_also` – **related** words (opposite, family, other meaning). If A points to B, let B point back to A.
* Write the file names without `.yaml`; for a word with several meanings use the index: `"burka[2]"`.

## Different meanings
Number the meanings so that those with the same part of speech stand next to each other (two nouns `[1]`, `[2]`, then the adjective `[3]`).
Make one file per meaning and give each `sense` (number) and, where it helps, `gloss` (short English hint):
```yaml
# file burka[1].yaml
entry: burka
sense: 1
gloss: "a (glass) jar"
```
```yaml
# file burka[2].yaml
entry: burka
sense: 2
gloss: "burqa (garment)"
```
(each file is otherwise a complete entry)
Delete the plain `burka.yaml` and point `see_also` from one to the other.
A name that differs from a common word only by a capital letter (`Romāns` / `romāns`) is saved as `Romāns[proper].yaml`.

## A verb with two conjugations (veltīt)
```yaml
entry: veltīt
part_of_speech: verb
conjugation: 2,3
en:
  - "to dedicate"
ru:
  - "посвящать"
collocations:
  - {lv: "jāveltī laiks (2. konj.)", en: "time must be devoted", ru: "нужно уделить время"}
  - {lv: "jāvelta laiks (3. konj.)", en: "time must be devoted", ru: "нужно уделить время"}
```

## Before you finish
Run `python3 agent-skills/check_dictionary.py` – it must say `ERROR: 0`.
Not sure the word is real or what it means? Do not guess: leave it out, or ask in a pull request.

## Languages
Base target languages, written in the entry itself: `en ru lt et ltg uk be de fr pl sv`; leave out what cannot be
translated. Other languages go to `lv2<target>-translations/` with only the additions. Each `lv2<target>-translations/` directory has its own licence file, `LICENSE` (or `LICENSE-<licence>` files), inside it: whoever adds translations
puts there the licence under which they are shared. See
[section 9 of the full format](agent-skills/yaml-format-for-agents.md#9-languages-and-lv2target-translations).
