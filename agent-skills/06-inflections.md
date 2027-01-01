---
name: lv-dict-inflections
description: Create and check the inflection tables in lv-forms/ (one yaml file per word and part of speech). Use when generating, fixing or displaying grammatical forms of dictionary words.
---

# Inflection tables (`lv-forms/`)

**The files in `lv-forms/` are now the source: edit them by hand.** The generator in `../lv-pub-dict/tools` was written for the older layout and would overwrite them; do not run it on this repository.

Short guide for people: [inflections-format-for-people.md](inflections-format-for-people.md).

## 1. Input and output

1. Source: all words in `lv-words/`.
2. **Each entry or meaning names exactly one file** (`inflections:`): `lv-forms/<first letter>/word{part-of-speech}[hint].yaml`, with literal braces: `acs{noun}.yaml`, `kaut{verb}.yaml`, `pa labi{phrase}.yaml`. Senses that inflect alike name the same file; senses that inflect differently have a file each.
3. Every part of speech gets a file, including indeclinable ones.

## One file per meaning

A `lv-words/` entry names **at most one** forms file. If you want to add a second one, the word most likely has
different meanings that are inflected differently. Do not put a list into `inflections`: split the word into
`word[1]`, `word[2]` ([04-split-merge-meanings.md](04-split-merge-meanings.md)) and give each its own file.

`vēlēt` has two meanings, and they conjugate differently:

| entry | meaning | conjugation | `inflections` |
|---|---|---|---|
| `lv-words/v/vēlēt[1].yaml` | to wish (someone something) | 3 | `"vēlēt{verb}[vēl].yaml"` |
| `lv-words/v/vēlēt[2].yaml` | to vote | 2 | `"vēlēt{verb}[vēlē].yaml"` |

**File names.** Forms files of words spelled alike share `word{part-of-speech}`, so add a distinguishing hint in
square brackets: `word{part-of-speech}[hint].yaml`, and write the same hint in the file as `variant: hint`.
The hint is a short piece of a form that differs (`[vēl]` and `[vēlē]`, `[aust]` and `[auž]`, `[baļļu]`), or the
root (`[iet]`, `[riet]`). The number in `word[1]` is **not** used here: it belongs to the meaning, and several
meanings may share one forms file. When a second variant appears, rename the existing `word{pos}.yaml` to carry
its hint too, and update every `inflections:` line that named it.

## 2. File format

Keys in this order: `entry`, `part-of-speech`, then `conjugation` (verbs), `variant`, `tags`, `tables`, `sources` (where the forms are from, see [lv-forms/NOTICE.md](../lv-forms/NOTICE.md); update it when you change forms). `gender` and `declension` belong to each table, not to the file (only a `substantivized adjective` may have a root `declension`).

* `sources:` obliges: credit each source and comply with its licence. `references:` (in `lv-words/`) is only a pointer to a page, with no obligation to cite or to follow a licence. Details: [`sources:` and `references:`](yaml-format-for-agents.md#sources-and-references).
* In inflection files `for` is not needed: list only the `sources`.
* `entry` is the headword exactly as in the `lv-words/` entry, so a file can be referenced without its name.
* Different words spelled alike get one file each: `word{part-of-speech}[hint].yaml`, with `variant: hint`.
  The hint is a form that differs (`līst{verb}[lien]`, `[līž]`; `balle{noun}[baļļu]`), or the root (`pariet{verb}[iet]`, `[riet]`).
* `tables` is an array. Each table has `type` (English id), for nouns `gender` and `declension`, `conjugation` if it belongs to one of two conjugations, and `rows`.
* The first row is `id: head`; its `values` are the column ids. Every other row has `id` (case, person, tense …) and `values`, one per column.
* All ids are in English. Several variants of a form go in one cell, comma-separated.

```yaml
entry: acs
part-of-speech: noun
tables:
  - type: base table
    gender: feminine
    declension: 6
    rows:
      - id: head
        values:
          - singular
          - plural
      - id: nominative
        values:
          - acs
          - acis
```

Cases, in order: `nominative genitive dative accusative instrumental locative vocative`. Instrumental cells include `ar` (`ar aci`).
"Gender columns" below means `masculine singular`, `masculine plural`, `feminine singular`, `feminine plural`.

## 3. Indeclinable words

`tags: [undeclinable]` and **no tables**. Check the `indeclinable` tag in `lv-words/`.

## 4. Bold: uneven and irregular forms

Mark with md `**…**`, the whole word (quote the string in yaml):

* forms with consonant alternation (līdzskaņu mija), stem change, suppletion or an exception: `**benžu**`, `**kāvu**`, `**vairāk**`, `**acu**`;
* **every form of an irregular word** (`iet`, `pats`).

Helper words (`ar`, `būtu`, `esot`, `lai`, `bija` …) stay plain.

## 5. Tables by part of speech

### Nouns (also substantivized adjectives)
* `base table` (Pamattabula), columns `singular`, `plural` (only one for plural-only / singular-only words).
* `diminutive forms` (Pamazināmās formas), if applicable.
* Common / multi-gender nouns: gender columns in both tables instead of singular and plural.

### Adjectives
Gender columns. Tables:
`positive degree, indefinite ending`, `positive degree, definite ending`, `comparative degree, indefinite ending`,
`comparative degree, definite ending`, `superlative degree`.
Without degrees (nominalized adjectives, `dzeramais`): `indefinite ending` / `definite ending`, as they exist.

### Participles
Gender columns. The five degree tables above, and `indefinite ending` / `definite ending` where the participle has no degrees.

### Verbs
In this order:

| table `type` | columns | rows |
|---|---|---|
| `indicative mood` | `present`, `past`, `future` | the six persons (`first person singular` … `third person plural`) |
| `indicative mood, perfect tenses` | `present perfect, masculine`, `present perfect, feminine`, `past perfect, masculine`, `past perfect, feminine`, `future perfect, masculine`, `future perfect, feminine` | the six persons (`esmu gājis`, `biju gājis`, `būšu gājis`) |
| `imperative mood` | `imperative` (two conjugations: `second conjugation`, `third conjugation`) | `second person singular`, `first person plural`, `second person plural`, `third person, singular and plural` |
| `reported mood` | `present`, `future` | `first person, singular and plural`, `second person, singular and plural`, `third person, singular and plural` (same forms in all three) |
| `reported mood, perfect tenses` | gender columns | `perfect present`, `perfect future` (`esot gājis`, `būšot gājis`) |
| `conditional mood` | gender columns | `present`, `past` (`ietu`, `būtu gājis`) |
| `debitive mood` | `form` (or one per conjugation) | `present`, `past`, `future`, `reported`, `conditional` |
| `participles` | gender columns | `present active`, `partly declinable` (-dams), `indeclinable -ot`, `indeclinable -am`, `past active`, `present passive`, `past passive` |

Gendered forms are `-jis, -uši, -usi, -ušas` (`-is` etc.), one per cell.

Two conjugations (e.g. `2,3`): two tables each for `indicative mood`, `reported mood`, `reported mood, perfect tenses`
(with `conjugation:`), and `participles (2nd conjugation)` / `participles (3rd conjugation)`; imperative and debitive
get one column per conjugation. Perfect tenses of the indicative, and the conditional, are written once when the forms are the same.

### Numerals
`cardinal numeral` (Pamata skaitļa vārds) and `ordinal numeral` (Kārtas skaitļa vārds), gender columns that exist.

### Pronouns
`base table` (Pamattabula), gender columns.

### Adverbs
`base table`, columns `positive degree`, `comparative degree`, `superlative degree`, one row `form` (`maz, mazāk, vismazāk`).

## 6. Latgalian and Livonian

`ltg-forms/` and `liv-forms/` have the same format. They are made by `tools/make_forms.py` from dictionary data
(see the `NOTICE.md` of each folder), so a correction made by hand in them is lost on the next run.

These names are specific to the two languages; Latvian files do not use them:

| name | kind | Latgalian | Livonian |
|---|---|---|---|
| `non-finite forms` | table | yes | yes |
| `jussive mood` | table | | yes |
| `partitive`, `illative`, `inessive`, `elative` | case rows | | yes |
| `allative`, `adessive`, `ablative` | case rows (only some words) | | yes |
| `infinitive`, `supine` | rows of `non-finite forms` | yes | yes |
| `abessive supine`, `gerund`, `active participle`, `passive participle` | rows of `non-finite forms` | | yes |
| `indeclinable` | column of `reported mood` | yes | |

Livonian case rows come in this order: nominative, genitive, partitive, dative, instrumental, illative, inessive,
elative, allative, adessive, ablative. Latgalian ones: nominative, genitive, dative, accusative, locative,
vocative.

## 7. Names in all languages

[inflection-types.yaml](inflection-types.yaml) lists every table type, column id, row id and attribute value, keyed by the English id,
in `lv en ru lt et ltg uk be de fr pl sv`. A new id is added there with all languages. No id may be left unnamed.

## 8. Doubts

Do not guess. Report to the owner when forms cannot be made for a word, when `declension` / `conjugation` differs from a consulted source, or when a tag looks wrong.

## 9. Verifying forms

Forms may be checked against published sources, within their licences.

**Tēzaurs:** check **only inflections**, and only against its public archive,
<https://repository.clarin.lv/repository/xmlui/handle/20.500.12574/162> (CC BY-SA 4.0; word forms are in the
`…_wordforms_tei.xml.zip` file of the current edition). Do not use the tezaurs.lv pages or API. Download the
archive outside this repository and do not commit it.

Traps found so far:
* `-ējs` adjectives have no `-aj-` in definite forms: `mūsējam`, `mūsējā` (not `mūsējajam`, `mūsējajā`).
* 5th declension genitive plural: `bende → benžu`.

## Order of trust between sources

A consulted dictionary, then the rules. For declension and conjugation, the source has priority when its word **means the same** as ours.

## 10. Tools

`check_dictionary.py` checks that every `inflections` name exists. To see a file as tables in the browser:
`python3 tools/show_forms.py 'lv-forms/a/acs{noun}.yaml' --lang lv` (needs PyYAML).

## 11. Licence

`lv-forms/` is shared under CC BY-SA 4.0; the source to credit is named in [NOTICE.md](../lv-forms/NOTICE.md).
