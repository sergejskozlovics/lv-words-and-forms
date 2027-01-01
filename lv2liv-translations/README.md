# Latvian → Livonian (`liv`)

Additions to the entries of `lv-words/`, in the layout of
[section 9 of the format](../agent-skills/yaml-format-for-agents.md#9-languages-and-lv2target-translations):
`<first letter>/<same file name as in lv-words>.yaml`.

## Labels

What is special about a word is written in parentheses before it:

```yaml
liv:
  - "ougust"
  - "(poetic) vīļakū"
```

## Spelling

Livonian is written here without the apostrophe that marks the broken tone: `tuļļi`, not `tu’ļļi`.

## Licence and sources

`sources:` is an obligation: whoever uses the data must credit the source and comply with its licence. It is not the same as `references:` of `lv-words/`, which only points to a page.

**This folder has two licences. Look at `sources` of a file before using what is in it.**

```yaml
sources:
  - long_name: "liv4ever"
    short_name: "liv4ever"
    long_url: "https://huggingface.co/datasets/tartuNLP/liv4ever"
    licence: "CC BY-NC-SA 4.0"
    licence_url: "https://huggingface.co/datasets/tartuNLP/liv4ever"
    for: ["vež", "ar ūdeni"]    # its words, and the Latvian of its phrases, that are from it
```

* What a file takes from a [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0) source may be used under that licence. A word that
  both Wiktionary and liv4ever have is credited to Wiktionary only.
* What is **only** from liv4ever, `picked.tsv` and `candidates.tsv`, is
  [CC BY-NC-SA 4.0](LICENSE-CC-BY-NC-SA-4.0): **not for commercial use**.

Sources:

* [English Wiktionary](https://en.wiktionary.org/), by its contributors, CC BY-SA 4.0, as extracted by
  [kaikki.org](https://kaikki.org/dictionary/Livonian/) (Tatu Ylonen, "Wiktextract: Wiktionary as
  Machine-Readable Structured Data", LREC 2022). Changes: selected and matched with Latvian headwords
  through their English translations.
* [liv4ever](https://huggingface.co/datasets/tartuNLP/liv4ever), CC BY-NC-SA 4.0: Rikters, Tomingas,
  Tuisk, Ernštreits, Fishel, "Machine Translation for Livonian: Catering to 20 Speakers", ACL 2022.
  Changes: words aligned statistically; phrases taken where the Latvian sentence is that of an entry.

## Making the files

    python3 lv2liv-translations/import_livonian.py <kaikki Livonian .jsonl> <folder of liv4ever>

**Nothing here is checked by a person.** Wiktionary's matches go through English, and liv4ever's are
statistical, so a word can end up at the wrong sense. A comment at the top of each file says what each
word rests on. A file whose first line no longer says "not checked by a person" is not touched again.
`picked.tsv` has the words that Claude chose by reading the phrases, for entries that had phrases but no
word; they are from liv4ever (CC BY-NC-SA 4.0).
`candidates.tsv` lists pairs that were found but not written, for a person to look at.
