# Latvian words and forms

The data of the dictionary Vārdnīca.

- `lv-words/` — one YAML file for each sense of a word.
- `lv-forms/` — inflection tables. Sources and licence: [lv-forms/NOTICE.md](lv-forms/NOTICE.md).

The application expects this repository next to its own, as `../lv-words-and-forms`.

## Releasing the database

```sh
./release.js             # makes dictionary.sqlite and publishes it as a GitHub release
./release.js --dry-run   # makes it, sends nothing
```

The version is the date and time. Commit and push the data first. It needs Node.js 22.13 or newer
and the application repository next to this one. The newest file is always at
`https://github.com/sergejskozlovics/lv-words-and-forms/releases/latest/download/dictionary.sqlite`.
