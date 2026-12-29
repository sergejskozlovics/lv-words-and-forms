# Latvian words and forms

The data of the dictionary [Vārdnīca.eu](https://vardnica.eu).

## ☕ Support this work

I have spent a lot of my personal time and effort building these datasets. Yes, AI helped a lot, but
a lot of my personal knowledge of Latvian has been invested into this project. If the data are useful
to you, you are welcome to buy me a coffee. Thank you!

<a href="https://buymeacoffee.com/sergejs"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy me a coffee" height="50"></a>

Disclaimer: the data may be incorrect! 

- `lv-words/` — one YAML file for each sense of a word. Source: Sergejs' prompts, AI, Sergejs' knowledge, and Sergejs' hard work to define word senses, fix inflections, etc.
  Licence: public domain, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). CC0 does not require
  attribution, but a mention of Sergejs' work is appreciated.
- `lv-forms/` — inflection tables. Sources and licence: [lv-forms/NOTICE.md](lv-forms/NOTICE.md).

The application expects this repository next to its own, as `../lv-words-and-forms`.

## Releasing the database

Usually, this process is performed by me :)
However, you may use pull requests to offer changes to data (or, you may use the corresponding links at vardnica.eu), and, perhaps, your suggestions will be included in the next release.

```sh
./release.js             # makes dictionary.sqlite and publishes it as a GitHub release
./release.js --dry-run   # makes it, sends nothing
```

The version is the date and time. Commit and push the data first. It needs Node.js 22.13 or newer
and the application repository next to this one. The newest file is always at
`https://github.com/sergejskozlovics/lv-words-and-forms/releases/latest/download/dictionary.sqlite`.
