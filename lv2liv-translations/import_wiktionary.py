#!/usr/bin/env python3
"""Livonian translations from Wiktionary, for import_livonian.py.

Wiktionary gives English glosses, so a Livonian word is matched with the Latvian entries of the same
part of speech that have the gloss among their `en` translations. A match is kept only when it is
not ambiguous.
"""
import collections
import glob
import json
import os
import re
import urllib.parse

import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
LOADER = getattr(yaml, 'CSafeLoader', yaml.SafeLoader)
POS = {'noun': 'noun', 'name': 'noun', 'verb': 'verb', 'adj': 'adjective', 'adv': 'adverb', 'num': 'numeral',
       'pron': 'pronoun', 'prep': 'preposition', 'postp': 'preposition', 'conj': 'conjunction',
       'intj': 'interjection', 'particle': 'particle'}
NOT_A_MEANING = re.compile(r'\b(form|spelling|plural|synonym|letter|abbreviation|genitive|partitive|participle) of\b', re.I)
LAST = re.compile(r'poetic|figurative|rare|colloquial|proscribed|cant|nautical|children')
OLD = {'obsolete', 'archaic', 'form-of', 'alt-of', 'Salaca', 'dialectal', 'rare'}


def normal(term, proper):
    term = re.sub(r'\([^)]*\)', ' ', term)
    term = re.sub(r'\s+', ' ', term).strip(' .!?')
    term = re.sub(r'^(to|a|an|the) ', '', term)
    return term if proper else term.lower()


def latvian():
    """(part of speech, proper noun?, English) -> {file name: (place in the `en` list, headword)}"""
    index = collections.defaultdict(dict)
    for path in glob.glob(os.path.join(HERE, '..', 'lv-words', '*', '*.yaml')):
        with open(path, encoding='utf-8') as file:
            entry = yaml.load(file, LOADER)
        proper = bool(entry.get('proper_noun'))
        for place, english in enumerate(entry.get('en') or []):
            key = (entry.get('part_of_speech'), proper, normal(str(english), proper))
            index[key].setdefault(os.path.basename(path)[:-5], (place, str(entry['entry'])))
    return index


def match(senses_terms, index, pos, proper):
    """The Latvian entries that a sense means, as {file name: (rank, headword, English)}."""
    found = collections.defaultdict(list)
    for term in senses_terms:
        for name, (place, headword) in index.get((pos, proper, term), {}).items():
            found[name].append((place, term, headword))
    first = collections.Counter(term for hits in found.values() for place, term, _ in hits if place == 0)
    result = {}
    for name, hits in found.items():
        place, term, headword = min(hits)
        only_primary = any(p == 0 and first[t] == 1 for p, t, _ in hits)  # the one word meaning mainly this
        if len(hits) >= 2 and place == 0 or only_primary:
            result[name] = ((-len(hits), place), headword, term)
    return result


def label(sense):
    """What Wiktionary says about the use of the word in this sense, such as "poetic"."""
    raw = (sense.get('raw_glosses') or [''])[-1]
    found = re.match(r'\(([^()]*)\)', raw)
    if found:
        return found.group(1)
    return ', '.join(tag for tag in sense.get('tags', []) if LAST.match(tag))


def collect(path):
    """{file name: {Livonian: (rank, headword, English, page, label)}}"""
    index = latvian()
    translations = collections.defaultdict(dict)  # file name -> {Livonian: (rank, headword, English, page)}
    with open(path, encoding='utf-8') as file:
        for line in file:
            word = json.loads(line)
            pos = POS.get(word.get('pos'))
            if not pos:
                continue
            livonian = next((f['form'] for f in word.get('forms', []) if 'canonical' in f.get('tags', [])), word['word'])
            proper = word['pos'] == 'name'
            for sense in word.get('senses', []):
                gloss = (sense.get('glosses') or [''])[-1]
                if OLD & set(sense.get('tags', [])) or NOT_A_MEANING.search(gloss):
                    continue
                terms = {normal(t, proper) for t in re.split(r'[,;]', re.sub(r'\([^)]*\)', ' ', gloss))} - {''}
                for name, (rank, headword, english) in match(terms, index, pos, proper).items():
                    page = f"https://en.wiktionary.org/wiki/{urllib.parse.quote(word['word'].replace(' ', '_'))}#Livonian"
                    note = label(sense)
                    ranked = (bool(LAST.search(note)), *rank)  # the everyday words come first
                    old = translations[name].get(livonian)
                    if not old or ranked < old[0]:
                        translations[name][livonian] = (ranked, headword, english, page, note)

    return translations
