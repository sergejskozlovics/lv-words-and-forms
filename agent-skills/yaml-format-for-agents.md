---
name: lv-dict-yaml-format-agents
description: Complete, exact specification of the .yaml entry format, directory layout, file naming, vocabularies and validation rules of the Latvian dictionary. Written for AI agents that must read, verify, create or repair entries.
---

# Dictionary entry format – full specification (for agents)

Short guide for human contributors: [yaml-format-for-people.md](../yaml-format-for-people.md). Workflow skills: [README.md](README.md). Validator: `python3 agent-skills/check_dictionary.py`.

## 1. Directory structure and files
```
<root>/
  lv-words/<first letter>/<entry>.yaml                main dictionary, one file per entry or meaning
  lv-forms/<first letter>/<entry>{<pos>}[hint].yaml   inflection tables
  agent-skills/                                       these documents, scripts and vocabularies
```
* **Subfolder = first letter of the entry, lower-cased**, including letters with diacritics: `a b c č d e ē f g ģ h i ī j k ķ l ļ m n ņ o p r s š t u ū v z ž ā`. Capitalised entries (`Rīga`, `Kafka`) are stored in the lower-case letter folder (`lv-words/r/Rīga.yaml`, `lv-words/k/Kafka.yaml`); the file name keeps the capital.
* **Encoding: UTF-8, no BOM, LF line endings.** Unicode normalisation NFC (precomposed `ā`, `š`, not `a`+combining mark). File names are UTF-8 too.
* File name = `entry` + `.yaml`, with these suffixes (before `.yaml`):
  * `[N]` – meaning index for words with several meanings (see §5), e.g. `burka[1].yaml`.
  * `[proper]` – proper noun whose name differs from a common word only by case (`Romāns[proper].yaml` next to `romāns.yaml`). The file system is case-insensitive on macOS, so the suffix is mandatory in that case.
* Phrases keep punctuation: `ar labu nakti!.yaml`.
* **Vulgar words** (tag `vulgar` or `rude`) are stored like any other word, in `lv-words/<first letter>/`.
* There is **no index file**. A rejected or removed word is moved out of this repository (to `../lv-pub-dict/_TODO-words/`).

## 2. Top-level keys (this order)
`entry, sense, gloss, part_of_speech, extra_info, base_form, proper_noun, gender, declension, conjugation, next_word_hint, tags, usage, description, en, ru, lt, et, ltg, uk, be, de, fr, pl, sv, examples, collocations, idioms, see, see_also, confused_with, references, inflections`

| key | type | rules |
|---|---|---|
| `entry` | string | the headword/lemma, exactly as in the file name (without suffixes). Quote words that YAML turns into booleans/numbers: `entry: "no"`. |
| `sense` | integer | only in `[N]` files; equals N. |
| `gloss` | string | optional, only with `sense`: a short English gloss distinguishing the meanings (`"a (glass) jar"`). |
| `part_of_speech` | enum | `noun verb adjective adverb interjection numeral participle pronoun particle conjunction preposition phrase`, plus the two-word values `substantivized adjective` `nominalized adjective` `attributive noun` `attributive genitive` and `other` (words that fit no class, e.g. `info`, `plus`, `mīnus`; no gender or declension) |
| `extra_info` | `{lv,en,ru}` | free remark shown with the part of speech (not needed for `substantivized adjective`): indeclinable, participle form, plural-only, irregular, "2nd conjugation only". Words often mistaken for this one go to `confused_with`, not here. |
| `base_form` | string | optional: the dictionary form this entry is an inflected form of (e.g. `raugi[1]` → `raudzīt`, `raugi[2]` → `raugs`); must be an existing entry. Used mainly with tag `homonym`. |
| `proper_noun` | `true` | names of people, places, surnames, titles of works; the file name and `entry` keep the capital letter. Omit otherwise. |
| `gender` | enum | `masculine`, `feminine`, `common` (kopdzimtes; always together with tag `common-gender`). Nouns only; omit for adjectives, verbs, indeclinables. |
| `declension` | 1–6 | nouns: 1 masc. `-s/-š`; 2 masc. `-is`; 3 masc. `-us`; 4 fem. `-a` (also masc. `-a` words like `puika`); 5 fem. `-e`; 6 fem. `-s`. |
| `conjugation` | 1, 2, 3, `irregular` or a list string such as `2,3` or `3,2` | verbs only; standard grammar (skill 5): 1 one-syllable root, 2 present keeps vowel + j (`runāt`), 3 it does not (`lasīt`, `-ināt`), `būt/iet/dot` irregular. Use a list string when speakers use two paradigms (model: `veltīt`, `2,3`; also `mācīt`, `pētīt`, `sargāt`, `vēstīt` `3,2`). |
| `next_word_hint` | string | case question for the following word, only where unclear: `"ko?"` (acc.), `"kam?"` (dat.), `"kā?"` (gen.), with a preposition `"ar ko?"`, `"par ko?"`, `"no kā?"`, `"uz ko?"`, `"pie kā?"`, also `"kur?"`; two complements `"kam? ko?"`; alternatives `"ko? / kā?"`. |
| `tags` | list | allowed: `common-gender compound plural-only singular-only ai unsure sk proscribed vulgar rude homonym TODO indeclinable`. Order: proscribed, ai, unsure, sk, then others. |
| `usage` | string | register or domain: one key of `usage-types.yaml` (§3). |
| `description` | text block | one-sentence definition, the same content in every language of the block (see below). |
| `en`, `ru` | list of strings | translations, best first; no duplicates; may be omitted only when `see` is present (pure pointer entry). |
| `lt`, `et`, `ltg`, `uk`, `be`, `de`, `fr`, `pl`, `sv` | list of strings | translations in Lithuanian, Estonian, Latgalian, Ukrainian, Belarusian, German, French, Polish and Swedish, placed right after `ru`. Give all that you are sure of for *this* sense; otherwise omit the key (never an empty list, never a guess). Latgalian especially: only well-known forms. |
| `examples` | list of text blocks | 1–2 complete, natural sentences using the headword or a form of it; the other languages translate the same sentence. |
| `collocations` | list of text blocks | typical word groups in which the headword occurs. |
| `idioms` | list of text blocks | fixed expressions and proverbs; give the equivalent idiom, not a word-for-word translation, where there is one. |
| `see` | list of stems | **the same word**: spelling variant, discouraged/proscribed form, inflected or plural/feminine form pointing at the main entry. |
| `confused_with` | list of stems | entries that are **often mistaken** for this one (similar spelling or sound), written as in `see`: `confused_with: ["aizkars"]`, `["pluss[1]"]`. Targets must exist. Do not write "do not confuse with …" in `extra_info`. |
| `references` | list of URLs | pages that settle a question about the entry; no obligation to cite or to follow a licence (see "`sources:` and `references:`" below). A verb with a reference for its conjugation keeps it, whatever other dictionaries say. |
| `inflections` | string | **at most one** file name in `lv-forms/<first letter>/`, without the path, such as `"vēlēt{verb}[vēlē].yaml"`; never a list. Every word should have one. Wanting a second file means the word has meanings that inflect differently: split it into senses (see [06-inflections.md](06-inflections.md#one-file-per-meaning)). Several senses may name the same file. |
| `see_also` | list of stems | **related words**: synonyms, antonyms, word family, other meanings of the same word, back references. |

`entry` and `part_of_speech` are required in every file. `description` and one `inflections` file are expected in every entry, translations unless `see` is present.
The application does not read `sense`, `gloss`, `proper_noun`, `base_form` or `references`; they are for editing and checking.

### Serialisation conventions (what the tools write)
* **Text blocks** (`description`, each item of `examples`, `collocations`, `idioms`) have the keys `lv en ru` (required) and `lt et uk be de fr pl sv` (where translated; `ltg` is allowed but rare), in that order. `extra_info` has `lv en ru`.
* All string values double-quoted; lists as `  - "value"`; `description` and `extra_info` as indented mappings; `examples` as a list of block mappings; `collocations` and `idioms` as one-line flow maps `  - {lv: "…", en: "…", ru: "…"}`.
* Do not add keys outside the list (checker ERROR). Do not store sources, dictionary names or reasons in entries; a URL goes only into `references`.

### `sources:` and `references:`
Two attributes that look alike and mean different things.

| | `sources:` | `references:` |
|---|---|---|
| says | data in this file was **taken from there** | a page one can look at about this word |
| obligation | **yes**: credit the source and comply with its licence | **none**: no credit or licence terms to follow |
| value | list of `{long_name, short_name, short_url, long_url, licence, licence_url}`; `for` only in translations | list of URLs |
| where | `lv-forms/`, `ltg-forms/`, `liv-forms/`, `lv2liv-translations/` | `lv-words/` |

* **`sources:`** is a legal statement. Do not remove or change it while the data taken from there is still in the file, and add one when you bring in data from elsewhere. Comply with the `licence` named: attribution (BY), the same licence for what you share (SA), no commercial use (NC); say what you changed. `long_url` is the record or page the data was taken from, and `short_url` the page of the source itself, where its short name leads (leave either out if there is none; without `short_url` the short name leads to `long_url`). `licence_url` is the page where that source states its licence (the page of the licence itself if the source has none). The folder keeps the licence text (`LICENSE-<licence>`) and, where it has one, `NOTICE.md`. Inflection tables (`lv-forms/`, `ltg-forms/`, `liv-forms/`) do not need `for`: list only the sources. In `lv2liv-translations/`, `for` names the words and phrases that came from a source.
* **`references:`** only points to a page, for example one that settles a question about a conjugation. Nothing is copied from it. As soon as text or forms are copied from a page, a reference is not enough: the data needs `sources:` and a licence that allows the copying.
* **`lv-words/` must remain public domain** ([CC0 1.0](../lv-words/LICENSE)). So it takes nothing that brings an obligation: it has **no `sources:`**, and no text is copied or closely paraphrased into it from a dictionary or another licensed work, CC BY and CC BY-SA included. Write descriptions, translations and examples in your own words; a page you looked at may go into `references`.

## 3. Vocabularies
**`usage`** – one English key from [usage-types.yaml](usage-types.yaml), e.g. `usage: "botany"`. That file holds the translations of every key; entries do not repeat them.
Keys: `IT` · `agriculture` · `anatomy` · `archaic` · `architecture` · `art` · `astronomy` · `automotive` · `aviation` · `biology` · `botany` · `chemistry` · `colloquial` · `colloquial, derogatory` · `colloquial, figurative` · `construction` · `cooking` · `dialectal` · `economics` · `education` · `electronics` · `ethnography` · `figurative` · `finance` · `geography` · `geology` · `given name` · `history` · `holidays` · `law` · `linguistics` · `literature` · `math` · `medicine` · `meteorology` · `military` · `mineralogy` · `mining` · `music` · `mythology` · `nautical` · `oceanography` · `of clothes` · `optics` · `pen name` · `philosophy` · `photography` · `physics` · `politics` · `printing` · `psychology` · `railway` · `regional` · `religion` · `slang` · `sociology` · `sport` · `surname` · `tech` · `textiles` · `theatre` · `vulgar` · `zoology`.
For vulgar words the tag (`vulgar`, `rude`) is what matters; `usage` is optional. A new usage type is first added to `usage-types.yaml`, with all its languages, and only then used.

**`tags`**: `common-gender` (gender: common), `plural-only` (entry stored in plural form, e.g. `ūsas`), `singular-only`, `ai` (machine-made, unverified; added by the bulk workflow to every entry it writes), `unsure` (meaning or form to be checked by a human), `sk` (added/edited at the owner's request), `proscribed` (discouraged form; needs `see`), `compound` (saliktenis: a single word made of two or more words, built from Latvian words or roots, such as `zirgābols`, `ūdensceļš`, `pirmdiena`; NOT for international, classical (Greek/Latin) or loan formations such as `poli-`, `termo-`, `hidro-`, `tele-`, `anti-`, `auto-`, `foto-`, `kino-`, `video-`, `radio-` words, nor for words that only look like compounds, e.g. `šokolāde`, `karamele`), `vulgar` and `rude` (hidden unless the reader allows vulgar words), `indeclinable` (nelokāms word: indeclinable noun, attributive noun, numeral etc.; set on every entry whose `extra_info` says indeclinable), `TODO` (the entry needs a human decision or further work; remove the tag when done), `homonym` (several senses are really different words that share one spelling, typically one of them an inflected form of another word, e.g. `raugi[1]` imperative of `raudzīt` and `raugi[2]` plural of `raugs`; put it on every sense file and give each its `base_form`).

## 4. `see` versus `see_also`
* `see: ["apetītelīgs"]` in `apetelīgs` means "this is only a variant/incorrect form of that word; look there". Typical for proscribed forms, spelling variants, `abas → abi`, feminine/plural forms, pointer entries without translations.
* `see_also: ["svars"]` means "related". Use for antonyms, synonyms that deserve a link, derivatives, and **sibling meanings** of a multi-meaning word (`burka[2]` in `burka[1]`).
* Targets are stems = file names without `.yaml`; a multi-meaning word must be referenced with its index (`grāmata[2]`), never as a bare `grāmata` (ambiguous → ERROR). A trailing parenthetical remark is allowed (`"puika (zēns)"`) and ignored.
* Targets must exist in `lv-words/`; `dict_tools.py clean-refs` removes the ones that do not. No self references.
* Back references are encouraged: if A lists B, B should list A when the relation is symmetric.

## 5. Different meanings
* One file per meaning: `word[1].yaml`, `word[2].yaml` … (contiguous from 1, at least two; the plain `word.yaml` must not exist).
* **Numbering by part of speech:** senses with the same `part_of_speech` get neighbouring numbers (nouns `[1]`,`[2]`, then adjective `[3]`; never noun, adjective, noun). When adding or splitting a sense, insert it next to its siblings of the same part of speech and renumber the later files (file names, `sense`, and every `word[N]` reference in `see`/`see_also`). The file name stays `word[N]` only; the part of speech is not part of the name.
* Every file is a complete entry with its own part of speech/grammar/translations/examples, plus `sense: N` (and `gloss` where it helps).
* Cross-reference siblings through `see_also`. Details and procedure: [04-split-merge-meanings.md](04-split-merge-meanings.md).
* Proper noun and common word with equal spelling → `Name[proper].yaml` + `name.yaml` (no `[N]`).

## 6. Special cases
* **veltīt (two conjugations)**: `conjugation: 2,3`; no `extra_info` note about this (the list says it). Other such verbs (`slodzīt`, `pētīt`) have `3,2`. These are 2nd conjugation only, say so in `extra_info` and cite https://www.valodaskonsultacijas.lv/lv/questions/782 in `references`: `apbedīt`, `bažīties`, `dzirkstīt`, `kristīt`, `medīt`, `mežģīt`, `pestīt`, `režģīt`, `sunīt`, `tusnīt`, `vēdīt`, `vilnīt`, `zeltīt`, `zibsnīt`, and the related `kristīties`, `nokristīt`, `nokristīties`, `apzeltīt`, `pārapbedīt`. For other verbs and nouns, where a published dictionary gives a different conjugation or declension for the same meaning, use the dictionary. An example sentence may show both forms with a slash (`veltī/velta`). Collocations show each form separately and label its conjugation: `jāveltī laiks (2. konj.)`, `jāvelta laiks (3. konj.)` in `lv` only; `en` and `ru` carry no conjugation label.
* Plural-only noun: headword in plural, tag `plural-only`, description says so.
* Common-gender noun (`barista`, `gorilla`, `rādža`): `gender: common`, tag `common-gender`, declension as usual.
* Genitive-form attributive words (`divciparu`, `ikrīta`, `rakstveida`): `part_of_speech: attributive genitive` (lv *ģenitīvenis*), no `extra_info`, no gender/declension. Other indeclinable or nominative-form words used attributively (`pagaidas`, `pretmīna`, `nenieka`): `attributive noun` with `extra_info` "indeclinable attributive noun".
* Proscribed word: tag `proscribed`, `see` → recommended word, short description.
* Pointer-only entry: `see` and part of speech, no `en`/`ru`.
* Vulgar words: normal place in `lv-words/`, tag `vulgar`.

## 7. Full example (multi-meaning, two files)
```yaml
# lv-words/b/burka[1].yaml
entry: burka
sense: 1
gloss: "a (glass) jar"
part_of_speech: noun
gender: feminine
declension: 4
tags:
  - "sk"
description:
  lv: "stikla vai keramikas trauka ar vāku"
  en: "a glass or ceramic container with a lid"
  ru: "стеклянная или керамическая ёмкость с крышкой"
en:
  - "jar"
  - "pot"
ru:
  - "банка"
examples:
  - lv: "ievārījuma burka"
    en: "a jar of jam"
    ru: "банка варенья"
see_also:
  - "burka[2]"
inflections: "burka{noun}.yaml"
```
```yaml
# lv-words/v/veltīt.yaml  (two conjugations in one forms file)
entry: veltīt
part_of_speech: verb
conjugation: 2,3
next_word_hint: "kam? ko?"
tags:
  - "sk"
description:
  lv: "atvēlēt, nodot kādam vai kaut kam (laiku, uzmanību, darbu u. c.)"
  en: "to give or devote something (time, attention, work, etc.) to someone or something"
  ru: "отдавать, посвящать кому-либо или чему-либо (время, внимание, труд и т. п.)"
en:
  - "to dedicate"
  - "to devote"
  - "to spend (time on)"
ru:
  - "посвящать"
  - "уделять"
  - "отдавать"
examples:
  - lv: "Viņa veltī/velta daudz laika bērniem."
    en: "She devotes a lot of time to her children."
    ru: "Она уделяет много времени детям."
collocations:
  - {lv: "jāveltī laiks (2. konj.)", en: "time must be devoted", ru: "нужно уделить время"}
  - {lv: "jāvelta laiks (3. konj.)", en: "time must be devoted", ru: "нужно уделить время"}
  - {lv: "veltīt uzmanību", en: "to pay attention", ru: "уделять внимание"}
```

Real entries also carry the other languages in every text block and as translation lists.

## 8. Validation checklist for agents
1. YAML parses (UTF-8); only known keys, in order; all lv/en/ru blocks complete.
2. Folder = first letter; file name = entry (+ suffix); `inflections` names an existing file.
3. Grammar fields match part of speech (nouns: gender+declension; verbs: conjugation; adjectives: none).
4. `en`/`ru` translate the same meaning as the description; no dictionary wording copied.
5. All `see`/`see_also` targets exist; indexes used for multi-meaning targets.
6. Vulgar words carry tag `vulgar` or `rude`; no word in two places.
7. Run `python3 agent-skills/check_dictionary.py` → `ERROR: 0`.

## 9. Languages and `lv2<target>-translations/`

**Base target languages:** `en`, `ru`, `lt`, `et`, `ltg`, `uk`, `be`, `de`, `fr`, `pl`, `sv` (the languages of
Latvia's neighbouring countries, and some others chosen by the usage needs at the start of the project).
They are written in the `lv-words/` file. If a translation into a base language is not possible, omit it:
no key, no empty list, no guess.

**Other languages** (and, if you wish, base languages too) go to a directory of their own:
`lv2<target>-translations/<first letter>/<same file name as in lv-words>.yaml`, where `<target>` is the
language code, e.g. `lv2liv-translations/a/advokāts.yaml`. A meaning file keeps its number (`aust[2].yaml`).

**Licence:** Each `lv2<target>-translations/` directory has its own licence file, `LICENSE` (or `LICENSE-<licence>` files), inside it: whoever adds translations
puts there the licence under which they are shared.

Such a file holds **only additions** to the entry in `lv-words/`:

* `entry`, as in `lv-words/`;
* the list of translations under the language code, e.g. `es:`;
* `description` and `extra_info` with the new language only;
* `examples`, `collocations`, `idioms`: each item has `lv`, copied exactly from the entry to say which
  phrase is translated, and the new language.

Do not repeat grammar, tags, references or other languages.

```yaml
# lv2liv-translations/a/advokāts.yaml
entry: "advokāts"
liv:
  - "advokāt"
collocations:
  - lv: "zvērināts advokāts"
    liv: "vandõd advokāt"
sources:
  - long_name: "liv4ever"
    short_name: "liv4ever"
    long_url: "https://huggingface.co/datasets/tartuNLP/liv4ever"
    licence: "CC BY-NC-SA 4.0"
    licence_url: "https://huggingface.co/datasets/tartuNLP/liv4ever"
    for: ["advokāt", "zvērināts advokāts"]
```

A file may have `sources` (see [`sources:` and `references:`](#sources-and-references)); here `for` names the
translations, and the Latvian of the phrases, that are from a source. The web page shows them beside the texts.

`tools/release.js` asks which of these directories, and of the forms directories, go into the database;
`tools/db/import-db.js` takes all unless told with `--include`.
`check_dictionary.py` does not check these directories.
