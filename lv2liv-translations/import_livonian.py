#!/usr/bin/env python3
"""Makes the Livonian translations of this folder (see README.md).

    python3 lv2liv-translations/import_livonian.py <kaikki.org-dictionary-Livonian.jsonl> <folder of liv4ever>

Files that say "not checked by a person" in their first line are made anew; all other files are left
as they are.
"""
import glob
import json
import os
import re
import sys
import unicodedata
import urllib.parse

import align_liv4ever
import import_wiktionary

HERE = os.path.dirname(os.path.abspath(__file__))
MARK = '# not checked by a person'
WIKTIONARY = ('English Wiktionary', 'CC BY-SA 4.0')
LIV4EVER = ('liv4ever', 'https://huggingface.co/datasets/tartuNLP/liv4ever', 'CC BY-NC-SA 4.0')


def quote(text):
    return json.dumps(text, ensure_ascii=False)


def plain(livonian):
    """Livonian text without apostrophes (the mark of the broken tone), as it is written here."""
    return re.sub(r"(?<=[^\W\d_])['’ʼ]", '', unicodedata.normalize('NFC', livonian))


def bare(word):
    """To see that two sources mean the same word."""
    return plain(re.sub(r'^\([^()]*\) ', '', word)).lower()


SHORT_NAMES = {'English Wiktionary': 'Wiktionary', 'liv4ever': 'liv4ever'}
# the page that states the licence of each source
LICENCE_URLS = {'English Wiktionary': 'https://en.wiktionary.org/wiki/Wiktionary:Copyrights', 'liv4ever': LIV4EVER[1]}


def source(name, url, licence, what):
    return [f'  - long_name: {quote(name)}', f'    short_name: {quote(SHORT_NAMES[name])}', f'    long_url: {quote(url)}', f'    licence: {quote(licence)}',
            f'    licence_url: {quote(LICENCE_URLS[name])}', f'    for: {quote(what)}']


def lines_of(headword, wiktionary, aligned, phrases, picked):
    english = {bare(livonian): (plain(livonian), item) for livonian, item in wiktionary.items()}
    texts = {bare(b): (value, n, plain(b)) for value, n, b, _ in sorted(aligned)}

    def place(key):
        in_texts, in_wiktionary = key in texts, english.get(key)
        last = bool(in_wiktionary and in_wiktionary[1][0][0])  # poetic, figurative ...
        group = 3 if last else 0 if in_texts and in_wiktionary else 1 if in_texts else 2
        return (group, -texts[key][0] if in_texts else 0, in_wiktionary[1][0] if in_wiktionary else (), key)

    notes, words, sources, from_texts = [], [], [], []
    for key in sorted({*english, *texts}, key=place)[:6]:
        if key in english:
            livonian, (_, _, term, page, label) = english[key]
            word = f'({label}) {livonian}' if label else livonian
            notes.append(f'#   {livonian} = "{term}" in Wiktionary')
            sources += source(WIKTIONARY[0], page, WIKTIONARY[1], [word])
        else:
            word = texts[key][2]
        if key in texts:
            value, n, _ = texts[key]
            notes.append(f'#   {word}: together in {n} sentence pairs of liv4ever, score {value:.2f}')
            if key not in english:  # what Wiktionary has too is credited to Wiktionary only
                from_texts.append(word)
        words.append(word)
    if picked and not words:
        notes.append(f'#   {picked}: chosen by reading the phrases below')
        words.append(picked)
        from_texts.append(picked)

    lines = [f'{MARK}; see README.md', *notes, f'entry: {quote(headword)}']
    if words:
        lines += ['liv:'] + [f'  - {quote(word)}' for word in words]
    for kind in ('examples', 'collocations', 'idioms'):
        items = [(original, liv) for k, original, liv in phrases if k == kind]
        if items:
            from_texts += [original for original, _ in items]
            lines.append(f'{kind}:')
            for original, liv in items:
                lines += [f'  - lv: {quote(original)}', f'    liv: {quote(plain(liv))}']
    if from_texts:
        sources += source(*LIV4EVER, from_texts)
    return lines + ['sources:'] + sources


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    kaikki, folder = sys.argv[1:]
    wiktionary = import_wiktionary.collect(kaikki)
    found, matched, candidates = align_liv4ever.collect(folder, kaikki)

    with open(os.path.join(HERE, 'picked.tsv'), encoding='utf-8') as file:
        picked = dict(line.rstrip('\n').split('\t') for line in file if not line.startswith('#'))

    theirs = set()
    for path in glob.glob(os.path.join(HERE, '*', '*.yaml')):
        name = os.path.basename(path)[:-5]
        with open(path, encoding='utf-8') as file:
            text = file.read()
        if text.startswith(MARK):
            os.remove(path)
        else:
            theirs.add(name)

    phrases = {name: items for (name, _), items in matched.items()}
    headwords = {name: head for name, head in matched}
    headwords.update({name: items[0][3] for name, items in found.items()})
    headwords.update({name: next(iter(words.values()))[1] for name, words in wiktionary.items()})
    for name in sorted(set(headwords) - theirs):
        path = os.path.join(HERE, name[0].lower(), name + '.yaml')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        lines = lines_of(headwords[name], wiktionary.get(name, {}), found.get(name, []), phrases.get(name, []),
                         picked.get(name))
        with open(path, 'w', encoding='utf-8') as file:
            file.write('\n'.join(lines) + '\n')

    with open(os.path.join(HERE, 'candidates.tsv'), 'w', encoding='utf-8') as file:
        file.write('lv\tliv\tsentence pairs\tscore\twhy not written\n')
        for row in sorted(candidates, key=lambda r: (-r[2], r[0])):
            file.write('\t'.join(map(str, (row[0], plain(row[1]), *row[2:]))) + '\n')
    print(f'{len(set(headwords) - theirs)} files, {len(theirs)} left as they were; {len(candidates)} candidates')


if __name__ == '__main__':
    main()
