#!/usr/bin/env python3
"""Latvian-Livonian translations from the sentence pairs of liv4ever, for import_livonian.py.

Words are brought to their headwords (Latvian by lv-forms/, Livonian by the tables of Wiktionary),
aligned by IBM model 1 in both directions, and a pair is kept when each word is the other's best.
"""
import collections
import glob
import json
import math
import os
import re
import unicodedata

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
LOADER = getattr(yaml, 'CSafeLoader', yaml.SafeLoader)
TOKEN = re.compile(r"[^\W\d_]+(?:’[^\W\d_]*)*")
MIN_TOGETHER, MIN_SCORE = 3, 0.25
KAIKKI_POS = {'noun': 'noun', 'name': 'noun', 'verb': 'verb', 'adj': 'adjective', 'adv': 'adverb', 'num': 'numeral',
              'pron': 'pronoun', 'prep': 'preposition', 'postp': 'preposition', 'conj': 'conjunction',
              'intj': 'interjection', 'particle': 'particle'}


def normal(text):
    return unicodedata.normalize('NFC', str(text)).replace("'", '’').replace('ʼ', '’').lower()


def tokens(text):
    return TOKEN.findall(normal(text))


def bare(form):
    """A Livonian form without the mark of the broken tone, which liv4ever mostly leaves out."""
    return form.replace('’', '')


def load(path):
    with open(path, encoding='utf-8') as file:
        return yaml.load(file, LOADER)


def latvian():
    """form -> {(headword, part of speech)}, and (headword, part of speech) -> entry files"""
    forms, entries, phrases = collections.defaultdict(set), collections.defaultdict(list), collections.defaultdict(list)
    for path in sorted(glob.glob(os.path.join(ROOT, 'lv-words', '*', '*.yaml'))):
        entry = load(path)
        name = os.path.basename(path)[:-5]
        key = (str(entry['entry']), entry.get('part_of_speech'))
        entries[key].append(name)
        if ' ' not in key[0]:
            forms[normal(key[0])].add(key)
        for kind in ('examples', 'collocations', 'idioms'):
            for item in entry.get(kind) or []:
                if len(tokens(item['lv'])) > 1:
                    phrases[tuple(tokens(item['lv']))].append((name, key[0], kind, item['lv']))
    for path in glob.glob(os.path.join(ROOT, 'lv-forms', '*', '*.yaml')):
        data = load(path)
        key = (str(data['entry']), data.get('part-of-speech'))
        if key not in entries:
            continue
        for table in data.get('tables') or []:
            for row in table.get('rows', []):
                if row.get('id') == 'head':
                    continue
                for value in row.get('values', []):
                    for form in str(value or '').replace('**', '').split(','):
                        words = tokens(form)
                        if words:
                            forms[words[-1]].add(key)  # the last word: "ar aci", "esmu gājis"
    return forms, entries, phrases


def livonian(path):
    """form -> {(headword as written, part of speech)}"""
    forms = collections.defaultdict(set)
    with open(path, encoding='utf-8') as file:
        for line in file:
            word = json.loads(line)
            pos = KAIKKI_POS.get(word.get('pos'))
            real = [s for s in word.get('senses', []) if not {'form-of', 'alt-of', 'obsolete', 'Salaca'} & set(s.get('tags', []))]
            if not pos or not real:
                continue
            head = next((f['form'] for f in word.get('forms', []) if 'canonical' in f.get('tags', [])), word['word'])
            forms[bare(normal(head))].add((head, pos))
            for form in word.get('forms', []):
                if {'table-tags', 'inflection-template'} & set(form.get('tags', [])):
                    continue
                words = tokens(form['form'])
                if len(words) == 1:
                    forms[bare(words[0])].add((head, pos))
    return forms


def lemma(token, forms):
    """(headword, parts of speech), or (None, None) when the form has no headword or several."""
    found = forms.get(token, ())
    heads = {head for head, _ in found}
    if len(heads) > 1:
        heads = {head for head in heads if bare(normal(head)) == bare(token)}
    if len(heads) != 1:
        return None, None
    head = heads.pop()
    return head, frozenset(pos for h, pos in found if h == head)


def model1(pairs, rounds=12):
    """t[source][target]: how likely a source word is translated by the target word."""
    t = collections.defaultdict(lambda: collections.defaultdict(lambda: 1.0))
    for _ in range(rounds):
        count, total = collections.defaultdict(float), collections.defaultdict(float)
        for source, target in pairs:
            with_null = source + ['']
            for f in target:
                norm = sum(t[e][f] for e in with_null)
                for e in with_null:
                    part = t[e][f] / norm
                    count[e, f] += part
                    total[e] += part
        t = collections.defaultdict(lambda: collections.defaultdict(float))
        for (e, f), value in count.items():
            t[e][f] = value / total[e]
    return t


def collect(folder, kaikki):
    """({file: [(score, pairs, Livonian, Latvian)]}, {(file, Latvian): [(kind, lv, liv)]}, candidates)"""
    sentences = []
    for part in ('train', 'dev', 'test'):
        with open(os.path.join(folder, part + '.json'), encoding='utf-8') as file:
            text = file.read()
        records = json.loads(text) if text.lstrip().startswith('[') else [json.loads(l) for l in text.splitlines() if l]
        for record in records:
            sentences += [(s['lv'], s['liv']) for s in record.get('sentences', [record]) if s.get('lv') and s.get('liv')]
    sentences = list(dict.fromkeys(sentences))
    lv_forms, entries, phrases = latvian()
    liv_forms = livonian(kaikki)

    known_lv, known_liv, pairs = {}, {}, []
    for lv, liv in sentences:
        left, right = [], []
        for token in tokens(lv):
            head, pos = lemma(token, lv_forms)
            key = head if head else '?' + token
            known_lv[key] = pos
            left.append(key)
        for token in map(bare, tokens(liv)):
            head, pos = lemma(token, liv_forms)
            key = head if head else '?' + token
            known_liv[key] = pos
            right.append(key)
        if left and right and len(left) <= 40 and len(right) <= 40:
            pairs.append((left, right))
    print(f'{len(sentences)} sentence pairs, {len(pairs)} used')

    forward, backward = model1(pairs), model1([(b, a) for a, b in pairs])
    together = collections.Counter((a, b) for left, right in pairs for a in set(left) for b in set(right))
    score = {(a, b): math.sqrt(forward[a][b] * backward[b][a]) for a, b in together}
    best_lv, best_liv = {}, {}
    for (a, b), value in score.items():
        if value > best_lv.get(a, (0, ''))[0]:
            best_lv[a] = (value, b)
        if value > best_liv.get(b, (0, ''))[0]:
            best_liv[b] = (value, a)

    found, candidates = collections.defaultdict(list), []
    for (a, b), value in score.items():
        if value < MIN_SCORE or together[a, b] < MIN_TOGETHER or a.startswith('?'):
            continue
        if best_lv[a][1] != b or best_liv[b][1] != a:
            continue
        names = [n for pos in known_lv[a] for n in entries.get((a, pos), [])
                 if not b.startswith('?') and pos in known_liv[b]]
        if len(names) == 1:
            found[names[0]].append((value, together[a, b], b, a))
        else:
            reason = 'Livonian headword unknown' if b.startswith('?') else 'several senses' if names else 'parts of speech differ'
            candidates.append((a, b.lstrip('?'), together[a, b], f'{value:.2f}', reason))

    matched = collections.defaultdict(list)
    for lv, liv in sentences:
        for name, head, kind, original in phrases.get(tuple(tokens(lv)), []):
            if not any(m[1] == original for m in matched[name, head]):
                matched[name, head].append((kind, original, liv))

    return found, matched, candidates
