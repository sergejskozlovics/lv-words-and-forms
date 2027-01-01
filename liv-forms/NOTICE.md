# Livonian inflection tables: sources and licence

Licence: [CC BY-SA 4.0](LICENSE-CC-BY-SA-4.0). Each file names its source in `sources`.

* **English Wiktionary**, by its contributors, CC BY-SA 4.0, as extracted by
  [kaikki.org](https://kaikki.org/dictionary/Livonian/) (Tatu Ylonen, "Wiktextract: Wiktionary as
  Machine-Readable Structured Data", LREC 2022).

Changes: forms are arranged into tables of the layout of `lv-forms/`, and written without the apostrophe
that marks the broken tone. Negated, future and perfect verb forms are left out.

Cases, in order: nominative, genitive, partitive, dative, instrumental, illative, inessive, elative,
allative, adessive, ablative. `declension` and `conjugation` are the type numbers of Wiktionary.

The files are made by `tools/make_forms.py`, which replaces them all on each run.
