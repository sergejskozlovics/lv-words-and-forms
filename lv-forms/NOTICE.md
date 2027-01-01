# Sources and licence

Many inflected forms in this folder are taken from **Tēzaurs.lv 2026 (Autumn Edition)**, word forms dataset,
© Artificial Intelligence Laboratory, IMCS, University of Latvia: <http://hdl.handle.net/20.500.12574/162>.
Licence: Creative Commons Attribution-ShareAlike 4.0 International (<https://creativecommons.org/licenses/by-sa/4.0/>).

The files were changed: forms are arranged into tables, combined with forms made by rules, and marked.
Anyone who shares the forms from Tēzaurs must credit the source and use the same licence.

## `sources` in each file

Every file that has forms ends with where they are from:

```yaml
sources:
  - long_name: "Tēzaurs.lv 2026 (Autumn Edition), word forms"
    short_name: "Tēzaurs.lv"
    short_url: "https://tezaurs.lv/"
    long_url: "http://hdl.handle.net/20.500.12574/162"
    licence: "CC BY-SA 4.0"
    licence_url: "https://repository.clarin.lv/repository/xmlui/handle/20.500.12574/162"
  - long_name: "AI"
    short_name: "AI"
    licence: "CC0 1.0"                    # public domain
    licence_url: "https://creativecommons.org/publicdomain/zero/1.0/"
```

In inflection files `for` is not needed: list only the `sources`. Some files with two sources still have a `for` on one of them from earlier: it has the forms listed there,
and the other source has all the rest.

How it was found: each form was looked up among all the word forms of Tēzaurs, under whatever headword
(diminutives have their own there), without auxiliaries such as "ar". A form that is there is credited
to Tēzaurs, whether it was copied from there or made by rules and happens to agree. `AI` is the source of the forms that
Tēzaurs does not have; they are in the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). Files without forms (indeclinable words) have no `sources`.
