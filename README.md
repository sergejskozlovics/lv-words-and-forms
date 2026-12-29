# Latvian words and forms

The data of the dictionary [Vārdnīca.eu](https://vardnica.eu).

## ☕ Support this work

I have spent a lot of my personal time and effort building these datasets. Yes, AI helped a lot, but
a lot of my personal knowledge of Latvian has been invested into this project. If the data are useful
to you, you are welcome to buy me a coffee. Thank you!

<a href="https://buymeacoffee.com/sergejs"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy me a coffee" height="50"></a>

Disclaimer: the data may be incorrect! 

- `lv-words/` — one YAML file for each sense of a word. Source: Sergejs' prompts, AI, Sergejs' knowledge, and Sergejs' hard work to define word senses, fix inflections, etc.
  Licence: public domain, [CC0 1.0](lv-words/LICENSE). CC0 does not require
  attribution, but a mention of Sergejs' work is appreciated.
- `lv-forms/` — inflection tables. Licence: [CC BY-SA 4.0](lv-forms/LICENSE). Sources: [lv-forms/NOTICE.md](lv-forms/NOTICE.md).

## Languages

`en`, `ru`, `lt`, `et`, `ltg`, `uk`, `be`, `de`, `fr`, `pl` and `sv` are the **base target languages**: the
languages of Latvia's neighbouring countries, and some others chosen by the usage needs at the start of the
project. They are written in the `lv-words/` files. If a translation into one of them is not possible, it is
simply left out.

Translations into **other languages** go to `lv2<target>-translations/` (such as
[`lv2es-translations/`](lv2es-translations/) for Spanish), with the same directory structure as `lv-words/`.
Their files contain only additions to the existing entries. Base-language translations may be put there
too. Each `lv2<target>-translations/` directory has its own licence file, `LICENSE`, inside it: whoever adds translations
puts there the licence under which they are shared. The format is described in
[agent-skills/yaml-format-for-agents.md](agent-skills/yaml-format-for-agents.md#9-languages-and-lv2target-translations).

To write or correct an entry by hand, see the short guide: [yaml-format-for-people.md](yaml-format-for-people.md).

## Releases

The release is a database file in the SQLite format. The version is the date and time. 

The latest/newest file is always at
`https://github.com/sergejskozlovics/lv-words-and-forms/releases/latest/download/dictionary.sqlite`.

## Releasing the database

Usually, this process is performed by me :)

However, you may use pull requests to offer changes to data (or, you may use the corresponding links at vardnica.eu), and, perhaps, your suggestions will be included in the next release. 

The scripts are:

```sh
./release.js             # makes dictionary.sqlite and publishes it as a GitHub release
./release.js --dry-run   # makes it, sends nothing
```
Node.js 22.13 or newer is required.
