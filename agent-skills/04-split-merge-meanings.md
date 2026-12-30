---
name: lv-split-merge-meanings
description: Split one dictionary entry with several meanings into word[1], word[2]… files, or merge such files back into one entry, keeping forms files and all see/see_also references consistent.
---

# Skill 4 – Split one entry into several meanings (and merge back)

Read [README.md](README.md) first. Examples already in the dictionary: `grāmata[1]/[2]` (book / ledger), `burka[1]/[2]` (jar / burqa), `aplikācija[1]/[2]`, `opcija[1..3]`, `atvāržas[1..4]`.

## When to split
* The headword has clearly different meanings (different translations in en/ru, not just nuances) – `burka`: "(glass) jar" vs "burqa".
* Different parts of speech or different grammar (gender/declension/conjugation) under one spelling (`tā`, `zelt`).
* The owner asks for it. Do **not** split mere shades of one meaning; list them as translation variants instead.
When to merge: the `[N]` files are really one meaning, or only one meaning remains (a single `[1]` file is an error).

## File rules
* Files: `lv-words/<l>/<entry>[1].yaml`, `[2]`, … ; indexes contiguous from 1; the plain `<entry>.yaml` must be deleted.
* **Forms:** each sense names one file in `inflections`. If the senses conjugate or decline differently, make two files, `word{pos}[hint].yaml` (the hint is a form that differs, such as `aust{verb}[aust]` and `aust{verb}[auž]`), each with `variant: hint`, and remove the combined file. If they inflect alike, both senses name the same file.
* Every file has `entry: <entry>` (no suffix), `sense: N` (integer) and, where it helps, `gloss: "<short English gloss>"`, placed right after `entry` (schema order). Glosses must differ between meanings (`"a (glass) jar"`, `"burqa (garment)"`).
* **Neighbouring numbers for one part of speech:** order the senses so that all senses of one `part_of_speech` are adjacent (`[1]` noun, `[2]` noun, `[3]` adjective – never noun, adjective, noun). If a new sense belongs between existing ones, renumber the files after it and retarget every `word[N]` reference (`find_refs.py`). The checker reports a violation as an ERROR.
* Each file is a *complete* entry: its own part of speech, gender/declension or conjugation, tags, description, `en`, `ru`, examples, collocations, idioms.
* `[proper]` is **not** a meaning: `Romāns[proper]` (given name) and `romāns` (novel) stay two ordinary files. If a proper noun also has several meanings: `Pauls[1]`, `Pauls[2]` (both `proper_noun: true`).

## Split – procedure
1. `python3 agent-skills/find_refs.py WORD` – lists the existing file and every entry that points to the word.
2. Read the existing yaml; assign each translation, example, collocation and idiom to the meaning it belongs to. Do not lose information; if a part fits neither, keep it with the closest meaning or drop it only if wrong.
3. Write the new files in canonical order (`python3 agent-skills/dict_tools.py format FILE` normalises). Tag `sk` when done at the owner's request.
4. Cross-link the meanings: each file's `see_also` lists the sibling(s) (`"burka[2]"`) – also keep outward links (`see_also` to other words).
5. **Retarget inbound references**: every `see`/`see_also`/`confused_with` that said `WORD` must now say `WORD[N]` for the right meaning (`find_refs.py` output). Ambiguous plain targets are a checker ERROR.
6. Delete the plain file; set `inflections` in each sense and split the forms file if needed.
7. `python3 agent-skills/check_dictionary.py`.

### Worked example (burka)
Before: `burka.yaml` – "can; jar" / "банка".
After:
```yaml
# burka[1].yaml
entry: burka
sense: 1
gloss: "a (glass) jar"
part_of_speech: noun
gender: feminine
declension: 4
tags:
  - "sk"
description: {lv: …, en: …, ru: …}      # real file has the three-line mapping
en: ["jar", "pot", "glass jar"]
ru: ["банка", "стеклянная банка"]
collocations:
  - {lv: "ievārījuma burka", en: "jam jar", ru: "банка варенья"}
# burka[2].yaml  → sense: 2, gloss: "burqa (garment)", en: burqa/burka, ru: паранджа/бурка
```

## Merge – procedure
1. `find_refs.py WORD` to see all `[N]` files and inbound references.
2. Create `<entry>.yaml` combining the information (union of translations/examples/collocations; one `description`; no `sense`/`gloss`). Choose the part of speech/grammar of the main meaning; if grammar differs, you should not merge.
3. Delete all `[N]` files; give the merged entry one `inflections` file.
4. Retarget references `WORD[N]` → `WORD`; remove sibling `see_also` links to deleted files.
5. Run the checker.

## Dropping one meaning (leaving one)
Rename the remaining `[N]` to the plain file (remove `sense`, `gloss`), then continue as in "Merge" steps 3–5.

## Pitfalls
* Leaving both `word.yaml` and `word[1].yaml` – checker ERROR.
* `see_also: "grāmata"` after splitting – ambiguous reference, must be `grāmata[1]`/`[2]`.
* Case-insensitive file system: `Romāns.yaml` and `romāns.yaml` collide – use `Romāns[proper].yaml`.
* Gaps in indexes (`[1]`, `[3]`) – renumber, and renumber the references too.
