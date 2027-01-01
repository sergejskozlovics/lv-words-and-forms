# Inflection files: the data format

This page describes what is inside `lv-forms/`. The full rules for generating it are in [06-inflections.md](06-inflections.md).

## One file = one word + one part of speech

```
lv-forms/<first letter>/<word>{<part of speech>}[hint].yaml
```

Different words spelled alike have one file each, with a hint in brackets and a `variant:` key:
`pariet{verb}[iet].yaml`, `pariet{verb}[riet].yaml`.

Examples: `lv-forms/a/acs{noun}.yaml`, `lv-forms/k/kaut{verb}.yaml`, `lv-forms/k/kaut{particle}.yaml`.

## Meanings that inflect differently

A word entry names at most one forms file. If one word seems to need two, it has two meanings that are inflected
differently: make two entries, each with its own file. For example,

`vēlēt` has two meanings, and they conjugate differently:

| entry | meaning | conjugation | `inflections` |
|---|---|---|---|
| `lv-words/v/vēlēt[1].yaml` | to wish (someone something) | 3 | `"vēlēt{verb}[vēl].yaml"` |
| `lv-words/v/vēlēt[2].yaml` | to vote | 2 | `"vēlēt{verb}[vēlē].yaml"` |

The part in square brackets tells the files apart: a short piece of a form that differs, repeated inside the file
as `variant:`. It is not the meaning's number.

## What a file contains

| key | meaning | when |
|---|---|---|
| `entry` | the word, as in `lv-words/` | always |
| `part-of-speech` | `noun`, `verb`, `adjective` … | always |
| `variant` | the hint in the file name | words that inflect in two ways |
| `conjugation` | `1`, `2`, `3`, `2,3`, `irregular` | verbs |
| `tags` | `[undeclinable]` for words that do not change | when needed |
| `tables` | the list of inflection tables | all words that change |

`gender` and `declension` of nouns are written in each table. Every entry of `lv-words/` names its file in `inflections:`.

A word that does not change is just three lines:

```yaml
entry: plus
part-of-speech: other
tags: [undeclinable]
```

**Where the forms are from.** The `sources` key of a file names them, each with `long_name`, `short_name` (what is shown, such as `Tēzaurs.lv`), `short_url` (where the short name leads, such as https://tezaurs.lv/), `long_url` (the record or page the data was taken from), `licence` and `licence_url` (the page that states the licence). In inflection files `for` is not needed: list only the `sources`. `sources:` obliges: credit each source and comply with its licence. `references:` (in `lv-words/`) is only a pointer to a page, with no obligation to cite or to follow a licence. Details: [`sources:` and `references:`](yaml-format-for-agents.md#sources-and-references).

## How a table is written

A table has a `type` (its name) and `rows`. The first row is always `head`: it names the columns.
Each following row has a name (`id`) and one value for every column, in the same order.

This table

| acs | singular | plural |
|---|---|---|
| nominative | acs | acis |
| genitive | acs | **acu** |

is written as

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
      - id: genitive
        values:
          - acs
          - "**acu**"
```

(The real file has all seven cases.) A verb with two conjugations has some tables twice; each then says which it is:

```yaml
  - type: indicative mood
    conjugation: 2
    rows: …
```

## Inside a cell

* **Several possible forms** are separated by commas: `draugs, draug`.
* **Bold** (`**…**`) marks an uneven form (`benžu`, `kāvu`, `vairāk`) and every form of an irregular word (`iet`, `pats`).
  A cell with bold text must be in quotes.
* **Helper words** are part of the form and are not bold: `ar aci`, `esmu **gājis**`, `jāiet`.

## Which tables a word has

| part of speech | tables | columns |
|---|---|---|
| noun | base, diminutive | singular, plural (common gender: masculine and feminine, singular and plural) |
| adjective, participle | positive and comparative degree (indefinite and definite), superlative; or just indefinite / definite | gender and number |
| verb | indicative (simple and perfect tenses), imperative, reported (simple and perfect), conditional, debitive, participles | tenses, or gender and number |
| numeral | cardinal, ordinal | gender and number |
| pronoun | base | gender and number |
| adverb | base | positive, comparative, superlative |

"Gender and number" means four columns: masculine singular, masculine plural, feminine singular, feminine plural.

Case rows come in this order: nominative, genitive, dative, accusative, instrumental, locative, vocative.

## Latgalian and Livonian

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

## Names in other languages

Files of all three languages use English names only (`base table`, `dative`, `present`). Their translations into
`lv en ru lt et ltg uk be de fr pl sv` are in [inflection-types.yaml](inflection-types.yaml), looked up by the English name:

```yaml
"dative":
  lv: "Datīvs"
  en: "Dative"
  ru: "Дательный"
```

To see a file as tables in the browser: `python3 tools/show_forms.py 'lv-forms/a/acs{noun}.yaml' --lang lv`

## Licence

`lv-forms/` is shared under CC BY-SA 4.0.
Keep `lv-forms/NOTICE.md` with the files. Details: [NOTICE.md](../lv-forms/NOTICE.md).
