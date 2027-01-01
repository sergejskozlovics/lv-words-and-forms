# Latvian words and forms

The data of the dictionary [Vārdnīca.eu](https://vardnica.eu).

The main directories are:

- `lv-words/` — one YAML file for each sense of a word. Source: Sergejs' prompts, AI, Sergejs' knowledge, and Sergejs' hard work to define word senses, fix inflections, etc.
  Licence: public domain, [CC0 1.0](lv-words/LICENSE). CC0 does not require
  attribution, but a mention of Sergejs' work is appreciated.
- `tools/db/` — makes the database from them. Its model: [data-model-sql.md](data-model-sql.md).
- `ltg-forms/`, `liv-forms/` — Latgalian and Livonian inflection tables, made by `tools/make_forms.py`.
  Licence: CC BY-SA 4.0. Sources: the `NOTICE.md` of each.
- `lv-forms/` — inflection tables. Licence: [CC BY-SA 4.0](lv-forms/LICENSE-CC-BY-SA-4.0), except the forms
  whose source is `AI`, which are public domain (CC0 1.0). Sources: [lv-forms/NOTICE.md](lv-forms/NOTICE.md).

> **DISCLAIMER:** Although I have tried my best to fix the entries, the data may be incorrect! Sergejs strongly believes that the data does not violate copyrights.
>
> To inform me about any issues, please open one in [GitHub Issues](https://github.com/sergejskozlovics/lv-words-and-forms/issues), or use “Suggest correction” or “Suggest a word or translation” at [vardnica.eu](https://vardnica.eu).
>
> Use the data at your own risk! Consult a native speaker of the source or target language, as well as other sources.

## Languages

`en`, `ru`, `lt`, `et`, `ltg`, `uk`, `be`, `de`, `fr`, `pl` and `sv` are the **base target languages**: the
languages of Latvia's neighbouring countries, and some others chosen by the usage needs at the start of the
project. They are written in the `lv-words/` files. If a translation into one of them is not possible, it is
simply left out.

Translations into **other languages** go to `lv2<target>-translations/` (such as
[`lv2liv-translations/`](lv2liv-translations/) for Livonian), with the same directory structure as `lv-words/`.
Their files contain only additions to the existing entries. Base-language translations may be put there
too. Each `lv2<target>-translations/` directory has its own licence file, `LICENSE` (or `LICENSE-<licence>` files), inside it: whoever adds translations
puts there the licence under which they are shared. The Livonian ones are under CC BY-SA 4.0 and, where only
liv4ever has them, CC BY-NC-SA 4.0 (not for commercial use): see [lv2liv-translations/README.md](lv2liv-translations/README.md).

To write or correct an entry by hand, see the short guide: [yaml-format-for-people.md](yaml-format-for-people.md).

## Releases

The release is a database file in the SQLite format. The version is the date and time (to the minute). `m5` at the end of a file name is
the version of the data model ([data-model-sql.md](data-model-sql.md)).

A release may also (or only) have `dictionary_<previous>_to_<new>_m5.sql`, the changes since the revision before it. To update the
previous `dictionary_m5.sqlite`:

```sh
sqlite3 -bail dictionary_m5.sqlite < dictionary_<previous>_to_<new>_m5.sql
```

The latest/newest file is always at
`https://github.com/sergejskozlovics/lv-words-and-forms/releases/latest/download/dictionary_m5.sqlite`.

## Releasing the database

Usually, this process is performed by me :)

However, you may use pull requests to offer changes to data (or, you may use the corresponding links at vardnica.eu), and, perhaps, your suggestions will be included in the next release. 

The scripts are:

The script lists `lv-forms/`, the other forms folders and the `lv2*-translations/` folders and asks which of
them to put into the database (`lv-words/` always is; `--include=all` does not ask). The database then carries the
sources and licences of what it took.

```sh
tools/release.js             # makes dictionary_m5.sqlite and publishes it as a GitHub release
tools/release.js --dry-run   # makes it, sends nothing
tools/release.js --release=db     # publishes only the database
tools/release.js --release=diff   # publishes only the diff (the "latest" link stays at the last database)
```
Node.js 22.13 or newer is required; run `npm install` once in `tools/`. The scripts that make the database are in `tools/db/`;
[vardnica.eu](https://vardnica.eu) uses them too.

## ☕ Support this work

I am a computer scientist with a genuine and deep interest in the Latvian language.

I have spent a lot of my personal time and effort building and maintaining this dictionary and the underlying datasets. Yes, AI helped a lot, but a lot of my personal knowledge of Latvian has also been invested in this project. Besides, I pay for the hosting and the domain, and I use my personal resources to deploy and maintain the datasets and to develop the web page.

If you find this project useful and wish to support it, you are welcome to "buy me a coffee". Thank you!

<a href="https://buymeacoffee.com/sergejs"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy me a coffee" height="50"></a>

