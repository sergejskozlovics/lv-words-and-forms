# How to write a dictionary entry (short guide)

One word = one text file in **YAML** format. Save it as **UTF-8** (plain text editor, no Word).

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
```
Always keep the quotes around text. Order of lines: entry, part_of_speech, extra_info, base_form, gender, declension (verbs: conjugation), next_word_hint, tags, usage, description, en, ru, the other languages, examples, collocations, idioms, see, see_also, inflections.
Real entries also give `lt et uk be de fr pl sv` in `description`, `examples` and `collocations`, and as lists after `ru` (`ltg` as a list only).

## Fields in short
* `part_of_speech`: noun, verb, adjective, adverb, interjection, numeral, participle, substantivized adjective, nominalized adjective, attributive noun, attributive genitive, other, pronoun, particle, conjunction, preposition, phrase.
* Nouns: `gender` = masculine / feminine / common (common = kopdzimtes, e.g. *barista*; then add tag `common-gender`) and `declension` 1–6 (1 -s/-š, 2 -is, 3 -us, 4 -a, 5 -e, 6 fem. -s). Verbs: `conjugation` 1, 2, 3 or irregular (1 = one-syllable root such as *nest*; 2 = *runāt*, *dzīvot*, *meklēt*; 3 = *lasīt*, *sēdēt*, *zināt*, all *-ināt*; *būt, iet, dot* = irregular). Adjectives: neither.
* `base_form` (optional): the dictionary form this entry is an inflected form of, e.g. `base_form: "raudzīt"` for *raugi* "look!" and `base_form: "raugs"` for *raugi* "yeast" (plural). The target must exist as an entry. Use it together with the tag `homonym`.
* `en`, `ru`, `lt`, `et`, `ltg`, `uk`, `be`, `de`, `fr`, `pl`, `sv`: lists of translations, best first.
* `extra_info`: a remark in `lv`, `en`, `ru`, e.g. "do not confuse with auskari".
* `tags`: `sk`, `plural-only`, `singular-only`, `common-gender`, `proscribed` (discouraged form), `vulgar`, `rude`, `indeclinable` (the word does not decline), `TODO` (entry needs further work), `homonym` (the headword is also a form of another word; the senses are different words), `compound` (a Latvian compound word, e.g. `vārdkopa`; not for international, classical Greek/Latin words such as `termodinamika` or `antivīruss`), `ai`, `unsure`.
* `usage` (register or subject): one English key from [usage-types.yaml](usage-types.yaml), e.g. `usage: "botany"`. That file holds the translations of every key; entries do not repeat them.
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
translated. Other languages go to `lv2<target>-translations/` with only the additions. Each `lv2<target>-translations/` directory has its own licence file, `LICENSE`, inside it: whoever adds translations
puts there the licence under which they are shared. See
[section 9 of the full format](yaml-format-for-agents.md#9-languages-and-lv2target-translations).
