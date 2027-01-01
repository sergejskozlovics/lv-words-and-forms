#!/usr/bin/env python3
"""Makes ltg-forms/ and liv-forms/, inflection tables in the layout of lv-forms/.

    python3 tools/make_forms.py <ltg_..._wordforms_tei.xml.zip> <kaikki Latgalian .jsonl> <kaikki Livonian .jsonl>

Latgalian: the word forms of the Latgalian Tēzaurs, and the nouns that only Wiktionary has.
Livonian: the tables of Wiktionary, written without the apostrophe of the broken tone.
Both folders are made anew (their NOTICE.md and licence files are kept).
"""
import collections
import glob
import io
import json
import os
import re
import sys
import unicodedata
import urllib.parse
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CASES = ['nominative', 'genitive', 'partitive', 'dative', 'accusative', 'instrumental', 'illative', 'inessive',
         'elative', 'allative', 'adessive', 'ablative', 'locative', 'vocative']
PERSONS = [f'{p} person {n}' for n in ('singular', 'plural') for p in ('first', 'second', 'third')]
GENDERS = ['masculine singular', 'masculine plural', 'feminine singular', 'feminine plural']
LTG_SOURCE = ('Latgalian Tēzaurs 2026 (Winter Edition), word forms', 'http://hdl.handle.net/20.500.12574/144')
SHORT_NAMES = {LTG_SOURCE[0]: 'LTG Tēzaurs', 'English Wiktionary': 'Wiktionary'}
SHORT_URLS = {LTG_SOURCE[0]: 'https://ltg.tezaurs.lv/'}  # where the short name leads, if not to long_url
# the page that states the licence of each source
LICENCE_URLS = {LTG_SOURCE[0]: 'https://repository.clarin.lv/repository/xmlui/handle/20.500.12574/144',
                'English Wiktionary': 'https://en.wiktionary.org/wiki/Wiktionary:Copyrights'}
LTG_POS = {'Lietvārds': 'noun', 'Darbības vārds': 'verb', 'Īpašības vārds': 'adjective', 'Apstākļa vārds': 'adverb',
           'Skaitļa vārds': 'numeral', 'Vietniekvārds': 'pronoun', 'Izsauksmes vārds': 'interjection',
           'Partikula': 'particle', 'Prievārds': 'preposition', 'Saiklis': 'conjunction'}
LTG_CASE = {'Nominatīvs': 'nominative', 'Ģenitīvs': 'genitive', 'Datīvs': 'dative', 'Akuzatīvs': 'accusative',
            'Lokatīvs': 'locative', 'Vokatīvs': 'vocative'}
TENSE = {'Tagadne': 'present', 'Pagātne': 'past', 'Nākotne': 'future'}
NUMBER = {'Vienskaitlis': 'singular', 'Daudzskaitlis': 'plural'}
GENDER = {'Vīriešu': 'masculine', 'Sieviešu': 'feminine'}
KAIKKI_POS = {'noun': 'noun', 'name': 'noun', 'verb': 'verb', 'adj': 'adjective', 'adv': 'adverb', 'num': 'numeral',
              'pron': 'pronoun', 'det': 'pronoun'}


class Table:
    """The cells of one table, gathered form by form."""

    def __init__(self, kind, columns, rows, **about):
        self.kind, self.columns, self.rows, self.about = kind, columns, rows, about
        self.cells = collections.defaultdict(list)

    def add(self, row, column, form, first=False):
        cell = self.cells[row, column]
        if form not in cell:
            cell.insert(0, form) if first else cell.append(form)

    def finish(self):
        """(kind, about, columns, [(row, values)]) without empty rows and columns, or None."""
        columns = [c for c in self.columns if any((r, c) in self.cells for r in self.rows)]
        rows = [r for r in self.rows if any((r, c) in self.cells for c in columns)]
        if not rows:
            return None
        return self.kind, self.about, columns, [(r, [', '.join(self.cells.get((r, c), [])) for c in columns]) for r in rows]


class Tables:
    def __init__(self):
        self.tables = {}

    def __call__(self, kind, columns, rows, **about):
        if kind not in self.tables:
            self.tables[kind] = Table(kind, columns, rows, **about)
        return self.tables[kind]

    def finish(self, order=()):
        place = lambda t: order.index(t.kind) if t.kind in order else len(order)
        return [done for done in (t.finish() for t in sorted(self.tables.values(), key=place)) if done]


ORDER = ['base table', 'diminutive forms', 'positive degree, indefinite ending', 'positive degree, definite ending',
         'comparative degree, indefinite ending', 'comparative degree, definite ending', 'superlative degree',
         'indicative mood', 'imperative mood', 'reported mood', 'conditional mood', 'jussive mood', 'debitive mood',
         'participles', 'non-finite forms']


# ---------- writing

def scalar(value):
    text = str(value)
    plain = re.fullmatch(r"[^\W\d_](?:[^:#\"'\[\]{},*&!|>%@`\n]*[^\s:#,\[\]{}])?", text)
    if plain and text.lower() not in ('no', 'yes', 'on', 'off', 'true', 'false', 'null'):
        return text
    return json.dumps(text, ensure_ascii=False)


def render(entry):
    lines = [f'entry: {scalar(entry["entry"])}', f'part-of-speech: {entry["pos"]}']
    if entry.get('conjugation'):
        lines.append(f'conjugation: {scalar(entry["conjugation"])}')
    if entry.get('variant'):
        lines.append(f'variant: {scalar(entry["variant"])}')
    if not entry['tables']:
        lines.append('tags: [undeclinable]')
    else:
        lines.append('tables:')
    for kind, about, columns, rows in entry['tables']:
        lines.append(f'  - type: {kind}')
        lines += [f'    {k}: {v}' for k, v in about.items() if v]
        lines += ['    rows:', '      - id: head', '        values:'] + [f'          - {scalar(c)}' for c in columns]
        for row, values in rows:
            lines += [f'      - id: {row}', '        values:'] + [f'          - {scalar(v or "—")}' for v in values]
    name, url = entry['source']
    lines += ['sources:', f'  - long_name: {json.dumps(name, ensure_ascii=False)}',
              f'    short_name: {json.dumps(SHORT_NAMES[name], ensure_ascii=False)}',
              *([f'    short_url: {json.dumps(SHORT_URLS[name])}'] if name in SHORT_URLS else []),
              f'    long_url: {json.dumps(url)}',
              '    licence: "CC BY-SA 4.0"', f'    licence_url: {json.dumps(LICENCE_URLS[name])}']
    return '\n'.join(lines) + '\n'


def write_folder(folder, entries):
    base = os.path.join(ROOT, folder)
    for path in glob.glob(os.path.join(base, '*', '*.yaml')):
        os.remove(path)
    groups = collections.defaultdict(list)
    for entry in entries:
        group = groups[entry['entry'], entry['pos']]
        if not any(other['tables'] == entry['tables'] for other in group):
            group.append(entry)
    written, used = 0, set()
    for (word, pos), group in groups.items():
        forms = [list(dict.fromkeys(v for t in e['tables'] for _, values in t[3] for v in values if v)) for e in group]
        hints = set()
        for number, entry in enumerate(group):
            hint = ''
            if len(group) > 1:
                others = {f for i, fs in enumerate(forms) if i != number for f in fs}
                hint = next((f for f in forms[number] if f not in others and ',' not in f and f not in hints), str(number + 1))
                hints.add(hint)
                entry['variant'] = hint
            name = f'{word}{{{pos}}}' + (f'[{hint}]' if hint else '') + '.yaml'
            name = name.replace('/', '-')
            path = os.path.join(base, word[0].lower(), name)
            if path.lower() in used:  # "Word" and "word" are one file name on some computers
                path = path[:-len('.yaml')] + ('[proper].yaml' if word[:1].isupper() else '[common].yaml')
            assert path.lower() not in used, path
            used.add(path.lower())
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'w', encoding='utf-8') as file:
                file.write(render(entry))
            written += 1
    print(f'{folder}: {written} files')


# ---------- Latgalian Tēzaurs

def read_tei(path):
    """(lemma, what is said of it, [(form, features)]) for each entry."""
    lemma, about, forms, features, inside, form, said = None, {}, [], {}, False, None, False
    with zipfile.ZipFile(path) as archive:
        for line in io.TextIOWrapper(archive.open(archive.namelist()[0]), encoding='utf-8'):
            if '<entry' in line:
                lemma, about, forms, inside, said = None, {}, [], False, False
            elif '<orth type="lemma">' in line:
                lemma = re.search(r'>([^<]*)<', line).group(1)
            elif '<form type="inflection">' in line:
                inside, features, form = True, {}, None
            elif inside and '<orth>' in line:
                form = re.search(r'>([^<]*)<', line).group(1)
            elif '<gram type=' in line:
                found = re.search(r'type="([^"]+)">([^<]*)<', line)
                if found and inside:
                    features[found.group(1)] = found.group(2)
                elif found and not said:  # later blocks are of words made from this one
                    about[found.group(1)] = found.group(2)
            elif '</gramGrp>' in line and about and not inside:
                said = True
            elif inside and '</form>' in line:
                inside = False
                if form:
                    forms.append((form, features))
            elif '</entry>' in line and lemma:
                yield lemma, about, forms


def ltg_tables(pos, about, forms):
    tables = Tables()
    negative = all(f.get('Noliegums') == 'Jā' for _, f in forms)  # a negated word: keep its forms
    for form, f in forms:
        if f.get('Valodas normēšana') == 'Nevēlams' or (f.get('Noliegums') == 'Jā' and not negative):
            continue
        form = unicodedata.normalize('NFC', form)
        first = f.get('Valodas normēšana') == 'Ieteicams'
        case, number = LTG_CASE.get(f.get('Locījums')), NUMBER.get(f.get('Skaitlis'))
        gender = GENDER.get(f.get('Dzimte'))
        column = f'{gender} {number}' if gender and number else None
        if pos == 'verb':
            ltg_verb(tables, f, form, first, case, number, column)
        elif pos == 'noun':
            if case and number:
                diminutive = f.get('Deminutīvs') == 'Jā' and about.get('Deminutīvs') != 'Jā'
                table = tables('diminutive forms' if diminutive else 'base table', ['singular', 'plural'], CASES,
                               gender=GENDER.get(f.get('Dzimte') or about.get('Dzimte')),
                               declension=about.get('Deklinācija') if about.get('Deklinācija', '').isdigit() else None)
                table.add(case, number, form, first)
        elif pos == 'adverb':
            degree = {'Pārākā': 'comparative degree', 'Vispārākā': 'superlative degree'}.get(f.get('Pakāpe'), 'positive degree')
            tables('base table', ['positive degree', 'comparative degree', 'superlative degree'], ['form']).add('form', degree, form, first)
        elif case:
            if pos == 'adjective':
                degree = {'Pārākā': 'comparative', 'Vispārākā': 'superlative'}.get(f.get('Pakāpe'), 'positive')
                ending = 'definite' if f.get('Noteiktība') == 'Noteiktā' else 'indefinite'
                kind = 'superlative degree' if degree == 'superlative' else f'{degree} degree, {ending} ending'
                if column:
                    tables(kind, GENDERS, CASES).add(case, column, form, first)
            else:
                tables('base table', GENDERS + ['singular', 'plural', 'form'], CASES).add(case, column or number or 'form', form, first)
    return tables.finish(ORDER)


def ltg_verb(tables, f, form, first, case, number, column):
    mood, tense = f.get('Izteiksme'), TENSE.get(f.get('Laiks'))
    person = {'1': 'first', '2': 'second', '3': 'third'}.get(f.get('Persona'))
    persons = [f'{person} person {n}' for n in ([number] if number else ['singular', 'plural'])] if person else []
    if mood == 'Īstenības' and tense:
        table = tables('indicative mood', ['present', 'past', 'future'], PERSONS)
        for row in persons:
            table.add(row, tense, form, first)
    elif mood == 'Pavēles':
        table = tables('imperative mood', ['imperative'], PERSONS)
        for row in persons:
            table.add(row, 'imperative', form, first)
    elif mood == 'Vēlējuma':
        table = tables('conditional mood', ['present'], PERSONS)
        if person:
            for row in persons:
                table.add(row, 'present', form, first)
        else:  # one form for the persons that have none of their own
            for row in PERSONS:
                if not table.cells.get((row, 'present')):
                    table.add(row, 'present', form)
    elif mood == 'Atstāstījuma' and tense:
        table = tables('reported mood', ['indeclinable'] + GENDERS, ['present', 'future'])
        if column:
            table.add(tense, column, form, first)
        elif number:
            for gender in ('masculine', 'feminine'):
                table.add(tense, f'{gender} {number}', form)
        else:
            table.add(tense, 'indeclinable', form, first)
    elif mood == 'Vajadzības':
        tables('debitive mood', ['form'], ['present']).add('present', 'form', form, first)
    elif mood in ('Nenoteiksme', 'Supīns'):
        tables('non-finite forms', ['form'], ['infinitive', 'supine']).add(
            'infinitive' if mood == 'Nenoteiksme' else 'supine', 'form', form, first)
    elif mood == 'Divdabis' and case == 'nominative' and column:
        if f.get('Pakāpe') in ('Pārākā', 'Vispārākā') or f.get('Noteiktība') == 'Noteiktā':
            return
        voice = f.get('Kārta')
        row = ('partly declinable' if voice == 'Nepiemīt' else
               f'{tense} {"active" if voice == "Darāmā" else "passive"}' if tense and voice else None)
        if row:
            rows = ['present active', 'partly declinable', 'past active', 'present passive', 'past passive']
            tables('participles', GENDERS, rows).add(row, column, form, first)


def latgalian(tei):
    for lemma, about, forms in read_tei(tei):
        pos = LTG_POS.get(about.get('Vārdšķira'), 'other')
        if pos == 'verb' and all(f.get('Vārdšķira') == 'Īpašības vārds' for _, f in forms):
            pos = 'adjective'  # a participle listed as a word of its own
        yield {'entry': unicodedata.normalize('NFC', lemma), 'pos': pos, 'tables': ltg_tables(pos, about, forms),
               'conjugation': about.get('Konjugācija') if pos == 'verb' and about.get('Konjugācija', '').isdigit() else None,
               'source': LTG_SOURCE}


# ---------- Wiktionary

def plain(text):
    """Without the apostrophe that marks the broken tone, and without the marks of the table (!, ²)."""
    text = re.sub(r'[!¹²³]', '', text)
    return re.sub(r"(?<=[^\W\d_])['’ʼ]", '', unicodedata.normalize('NFC', text))


def wiktionary_tables(pos, word, clean):
    tables, about = Tables(), {}
    for template in word.get('inflection_templates', []):
        number = template.get('args', {}).get('1', '')
        if number.isdigit():
            about['conjugation' if pos == 'verb' else 'declension'] = int(number)
    for item in word.get('forms', []):
        tags = set(item.get('tags', []))
        if item.get('source') not in ('declension', 'conjugation', 'inflection') or tags & {'table-tags', 'inflection-template', 'class'}:
            continue
        form = clean(item['form']).strip()
        if form in ('', '-', '—', '–') or 'dialectal' in tags:
            continue
        number = 'singular' if 'singular' in tags else 'plural' if 'plural' in tags else None
        if pos != 'verb':
            case = next((c for c in CASES if c in tags), None)
            if case and number and not tags & {'definite', 'masculine', 'feminine'}:
                tables('base table', ['singular', 'plural'], CASES, declension=about.get('declension')).add(case, number, form)
            continue
        if tags & {'negative', 'perfect', 'future'}:
            continue
        person = next((p.split('-')[0] for p in ('first-person', 'second-person', 'third-person') if p in tags), None)
        row = f'{person} person {number}' if person and number else None
        if 'imperative' in tags and row:
            tables('imperative mood', ['imperative'], PERSONS).add(row, 'imperative', form)
        elif 'jussive' in tags and row:
            tables('jussive mood', ['form'], PERSONS).add(row, 'form', form)
        elif 'conditional' in tags and row:
            tables('conditional mood', ['form'], PERSONS).add(row, 'form', form)
        elif 'indicative' in tags and row and tags & {'present', 'past'}:
            tables('indicative mood', ['present', 'past'], PERSONS).add(row, 'past' if 'past' in tags else 'present', form)
        else:
            kinds = [('abessive supine', {'abessive', 'supine'}), ('supine', {'supine'}), ('infinitive', {'infinitive'}),
                     ('gerund', {'gerund'}), ('active participle', {'active', 'participle'}),
                     ('passive participle', {'passive', 'participle'})]
            kind = next((name for name, needed in kinds if needed <= tags), None)
            if kind:
                tables('non-finite forms', ['form'], [name for name, _ in kinds]).add(kind, 'form', form)
    return tables.finish(ORDER)


def wiktionary(path, language, clean):
    with open(path, encoding='utf-8') as file:
        for line in file:
            word = json.loads(line)
            pos = KAIKKI_POS.get(word.get('pos'))
            real = [s for s in word.get('senses', []) if not {'form-of', 'alt-of', 'obsolete', 'Salaca'} & set(s.get('tags', []))]
            if not pos or not real:
                continue
            head = next((f['form'] for f in word.get('forms', []) if 'canonical' in f.get('tags', [])), word['word'])
            tables = wiktionary_tables(pos, word, clean)
            if tables:
                url = f"https://en.wiktionary.org/wiki/{urllib.parse.quote(word['word'].replace(' ', '_'))}#{language}"
                yield {'entry': clean(head), 'pos': pos, 'tables': tables, 'source': ('English Wiktionary', url)}


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    tei, ltg_wiktionary, liv_wiktionary = sys.argv[1:]
    ltg = list(latgalian(tei))
    have = {(e['entry'].lower(), e['pos']) for e in ltg}
    nfc = lambda text: unicodedata.normalize('NFC', text)
    ltg += [e for e in wiktionary(ltg_wiktionary, 'Latgalian', nfc)
            if e['pos'] in ('noun', 'pronoun', 'numeral') and (e['entry'].lower(), e['pos']) not in have]
    write_folder('ltg-forms', ltg)
    write_folder('liv-forms', wiktionary(liv_wiktionary, 'Livonian', plain))


if __name__ == '__main__':
    main()
