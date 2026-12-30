#!/usr/bin/env python3
"""Whole-dictionary consistency checker for the Latvian dictionary dataset.

Usage (from anywhere):   python3 agent-skills/check_dictionary.py [PROJECT_ROOT] [--info]
PROJECT_ROOT defaults to the parent directory of this script. Needs PyYAML.
Exit code 1 if any ERROR is found. WARN/INFO lines are advisory.
See agent-skills/03-check-dictionary.md for what each check means and how to fix it.
"""
import os, re, sys, glob, unicodedata, collections
import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = next((a for a in sys.argv[1:] if not a.startswith('--')), os.path.dirname(HERE))
USAGE = set(yaml.safe_load(open(os.path.join(HERE, 'usage-types.yaml'), encoding='utf-8')))
SHOW_INFO = '--info' in sys.argv
N = lambda s: unicodedata.normalize('NFC', str(s))

ORDER = ['entry','sense','gloss','part_of_speech','extra_info','base_form','proper_noun','gender',
         'declension','conjugation','next_word_hint','tags','usage','description','en','ru','lt','et','ltg','uk','be','de','fr','pl','sv','examples',
         'collocations','idioms','see','see_also','confused_with','references','inflections']
POS = {'noun','verb','adjective','adverb','interjection','numeral','participle','substantivized adjective','nominalized adjective','attributive noun','attributive genitive','other','pronoun','particle',
       'conjunction','preposition','phrase'}
TAGS = {'common-gender','plural-only','singular-only','ai','unsure','sk','proscribed','vulgar','rude','compound','homonym','TODO','indeclinable'}
LANGS = ('lv','en','ru')                                        # required in every text block
BLOCK = set(LANGS) | {'lt','et','ltg','uk','be','de','fr','pl','sv'}   # allowed in a text block
msgs = collections.defaultdict(list)
def say(level, stem, text): msgs[level].append(f'{level} {stem}: {text}')

def load(path):
    try: return yaml.safe_load(open(path, encoding='utf-8'))
    except Exception as e: return e

# ---------- load all entries
files = {}                      # stem -> path
data = {}                       # stem -> dict
for p in sorted(glob.glob(os.path.join(ROOT, 'lv-words', '*', '*.yaml'))):
    stem = N(os.path.basename(p)[:-5]); files[stem] = p
    d = load(p)
    if not isinstance(d, dict): say('ERROR', stem, f'YAML does not parse / not a mapping ({d})'); continue
    data[stem] = d
by_entry = collections.defaultdict(list)
for stem, d in data.items(): by_entry[N(d.get('entry', ''))].append(stem)

# ---------- per-entry checks
for stem, d in data.items():
    e = N(d.get('entry', ''))
    letter = os.path.basename(os.path.dirname(files[stem]))
    if unicodedata.normalize('NFC', stem[0]).lower() != unicodedata.normalize('NFC', letter): say('ERROR', stem, f'file is in folder {letter!r}, expected first letter folder')
    # file name <-> entry
    exp = e
    if 'sense' in d: exp += f"[{d['sense']}]"
    elif re.search(r'\[proper\]$', stem): exp += '[proper]'
    if stem != exp: say('ERROR', stem, f'file name does not match entry/meaning (expected {exp}.yaml)')
    # key order / unknown keys
    keys = list(d.keys())
    unk = [k for k in keys if k not in ORDER]
    if unk: say('ERROR', stem, f'unknown keys {unk}')
    known = [k for k in keys if k in ORDER]
    if known != sorted(known, key=ORDER.index): say('WARN', stem, 'keys are not in the canonical order')
    pos = d.get('part_of_speech')
    if pos not in POS: say('ERROR', stem, f'part_of_speech {pos!r} not one of {sorted(POS)}')
    # meaning pair
    if 'gloss' in d and 'sense' not in d: say('ERROR', stem, 'gloss without sense')
    if 'sense' in d and 'gloss' not in d: say('INFO', stem, 'sense without gloss')
    if 'sense' in d and not isinstance(d['sense'], int): say('ERROR', stem, 'sense must be an integer')
    # translations
    for k in ('en', 'ru'):
        v = d.get(k)
        if not v and d.get('see'): continue          # pure pointer entries (variant / proscribed / "see X") may lack translations
        if not v or not isinstance(v, list) or not all(isinstance(x, str) and x.strip() for x in v):
            say('ERROR', stem, f'{k} must be a non-empty list of strings')
        elif len(set(v)) != len(v): say('WARN', stem, f'duplicate values in {k}')
    for k in ('lt', 'et', 'ltg', 'uk', 'be', 'de', 'fr', 'pl', 'sv'):          # optional extra languages: only when sure
        if k not in d: continue
        v = d[k]
        if not isinstance(v, list) or not v or not all(isinstance(x, str) and x.strip() for x in v): say('ERROR', stem, f'{k} must be a non-empty list of strings (omit the key when unsure)')
        elif len(set(v)) != len(v): say('WARN', stem, f'duplicate values in {k}')
    # grammar
    tags = d.get('tags') or []
    for t in tags:
        if t not in TAGS: say('ERROR', stem, f'unknown tag {t!r}')
    if 'common-gender' in (d.get('tags') or []) and d.get('gender') != 'common': say('WARN', stem, 'common-gender tag requires gender: common')
    if pos in ('noun', 'substantivized adjective'):
        if 'gender' not in d and 'common-gender' not in tags:
            say('INFO' if (d.get('proper_noun') or d.get('extra_info') or 'plural-only' in tags) else 'ERROR', stem, 'noun without gender')
        if d.get('gender') not in (None, 'masculine', 'feminine', 'common'): say('ERROR', stem, f'bad gender {d.get("gender")!r}')
        if 'declension' not in d and not d.get('extra_info') and 'plural-only' not in tags: say('INFO', stem, 'noun without declension')
        dec = d.get('declension')
        if dec is not None and dec not in (1,2,3,4,5,6): say('ERROR', stem, f'bad declension {dec!r}')
        if dec and not d.get('proper_noun') and ' ' not in e and 'plural-only' not in tags:
            g = d.get('gender')
            if g == 'masculine' and e.endswith('is') and not e.endswith('ais') and dec != 2: say('WARN', stem, 'masculine -is usually declension 2')
            if g == 'masculine' and re.search(r'[sš]$', e) and not e.endswith('is') and not e.endswith('us') and dec not in (1,): say('INFO', stem, 'masculine -s/-š usually declension 1')
            if g == 'masculine' and e.endswith('us') and dec != 3: say('INFO', stem, 'masculine -us usually declension 3')
            if g == 'feminine' and e.endswith('a') and dec != 4: say('WARN', stem, 'feminine -a usually declension 4')
            if g == 'feminine' and e.endswith('e') and dec != 5: say('WARN', stem, 'feminine -e usually declension 5')
    nh = d.get('next_word_hint')
    if nh is not None and not (isinstance(nh, str) and re.fullmatch(r'((no|par|uz|pret|pēc|bez|ar|pie|aiz|ap|pār|līdz) )?(ko|kam|kā|kur|kas|kad)\?( ((no|par|uz|pret|pēc|bez|ar|pie|aiz|ap|pār|līdz) )?(ko|kam|kā)\?| / ((no|par|uz|pret|pēc|bez|ar|pie|aiz|ap|pār|līdz) )?(ko|kam|kā)\?)*', nh)): say('WARN', stem, f'next_word_hint {nh!r} should look like "ko?", "kam? ko?", "par ko?", "ko? / kā?"')
    cj = d.get('conjugation')
    if cj is not None and not (cj in (1,2,3,'irregular') or (isinstance(cj,str) and re.fullmatch(r'[123](,[123])+', cj))): say('ERROR', stem, f'bad conjugation {cj!r} (use 1, 2, 3, "irregular" or a list string such as "2,3")')
    if pos == 'verb' and 'conjugation' not in d and not d.get('extra_info'): say('WARN', stem, 'verb without conjugation')
    if pos == 'adjective' and ('gender' in d or 'declension' in d): say('WARN', stem, 'adjective should not carry gender/declension')
    if 'plural-only' in tags and 'singular-only' in tags: say('ERROR', stem, 'plural-only and singular-only together')
    # text blocks
    if 'usage' in d and not (isinstance(d['usage'], str) and d['usage'] in USAGE): say('ERROR', stem, f'usage {d["usage"]!r} is not a key of usage-types.yaml')
    for k in ('description', 'extra_info'):
        if k in d and (not isinstance(d[k], dict) or not set(LANGS) <= set(d[k]) <= BLOCK):
            say('ERROR', stem, f'{k} needs lv/en/ru keys, and only known languages')
    for k in ('examples', 'collocations', 'idioms'):
        for item in d.get(k) or []:
            if not isinstance(item, dict) or not set(LANGS) <= set(item) <= BLOCK: say('ERROR', stem, f'{k} item needs lv/en/ru, and only known languages: {item}')
    forms = d.get('inflections')
    if forms is not None:
        if not isinstance(forms, str): say('ERROR', stem, 'inflections must be one file name: split the word into senses')
        elif not os.path.exists(os.path.join(ROOT, 'lv-forms', letter, forms)): say('ERROR', stem, f'there is no lv-forms/{letter}/{forms}')
    for ex in d.get('examples') or []:
        if isinstance(ex, dict) and 'lv' in ex and e.lower()[:max(3, len(e) - 3)] not in N(ex['lv']).lower(): say('INFO', stem, f'example may not contain the headword: {ex["lv"]}')
    if 'proscribed' in tags and not d.get('see'): say('WARN', stem, 'proscribed word should have `see` pointing to the recommended word')
    if 'vulgar' in tags and 'vulgar' not in ' '.join(d.get('en') or []).lower() and 'vulgar' not in str(d.get('usage') or ''): say('INFO', stem, 'vulgar tag but no "(vulgar)" mark in translations/usage')

# ---------- multi-meaning families
fam = collections.defaultdict(list)
for stem, d in data.items():
    if 'sense' in d: fam[N(d['entry'])].append(d['sense'])
for e, idx in fam.items():
    if sorted(idx) != list(range(1, len(idx) + 1)): say('ERROR', e, f'meaning indexes {sorted(idx)} are not 1..n without gaps')
    if len(idx) < 2: say('ERROR', e, 'only one [N] meaning file; use a plain file name or add the other meanings')
    if e in data: say('ERROR', e, 'both a plain file and [N] files exist for this entry')
    ds = [data[s].get('gloss') for s in by_entry[e] if 'sense' in data[s]]
    ds = [g for g in ds if g]
    if len(set(ds)) != len(ds): say('WARN', e, 'two meanings share the same gloss')
    # senses of the same part of speech must have neighbouring numbers
    seq = [data[s].get('part_of_speech') for s in sorted((s for s in by_entry[e] if 'sense' in data[s]), key=lambda s: data[s]['sense'])]
    runs = [p for i, p in enumerate(seq) if i == 0 or p != seq[i - 1]]
    if len(runs) != len(set(runs)): say('ERROR', e, f'senses of the same part of speech are not neighbours (order by sense: {seq}); renumber so equal parts of speech are adjacent')
# case-only collisions on case-insensitive filesystems
low = collections.defaultdict(list)
for stem in files: low[stem.lower()].append(stem)
for k, v in low.items():
    if len(v) > 1 and not all(re.search(r'\[proper\]$', s) or s == min(v, key=len) for s in v): say('ERROR', k, f'names differ only by case: {v}')

# ---------- see / see_also
inbound = collections.defaultdict(set)
for stem, d in data.items():
    for k in ('see', 'see_also', 'confused_with'):
        v = d.get(k)
        if v is None: continue
        if not isinstance(v, list): say('ERROR', stem, f'{k} must be a list'); continue
        for x in v:
            if not isinstance(x, str): say('ERROR', stem, f'{k} item is not a string: {x!r}'); continue
            t = N(re.sub(r'\s*\([^)]*\)', '', x)).strip()
            if t == stem or t == N(d['entry']): say('ERROR', stem, f'{k} points to itself'); continue
            if t in files: inbound[t].add((stem, k)); continue
            if t in by_entry:
                if all(re.search(r'\[\d+\]$', s) for s in by_entry[t]):
                    say('ERROR', stem, f'{k} -> {t!r} is ambiguous: it has meanings {sorted(by_entry[t])}; use e.g. "{sorted(by_entry[t])[0]}"')
                continue
            say('ERROR', stem, f'{k} -> {t!r} does not exist (no entry/file with this name)')
# base_form: the dictionary form this entry is a form of (must exist)
for stem, d in data.items():
    bf = d.get('base_form')
    if bf is None: continue
    if not isinstance(bf, str) or not bf.strip(): say('ERROR', stem, 'base_form must be a non-empty string'); continue
    t = N(bf).strip()
    if t not in files and t not in by_entry: say('ERROR', stem, f'base_form -> {t!r} does not exist (no entry/file with this name)')
# back references (advisory)
for t, srcs in inbound.items():
    for (s, k) in srcs:
        if k == 'see_also' and t in data:
            back = [N(re.sub(r'\s*\([^)]*\)', '', x)).strip() for x in (data[t].get('see_also') or []) + (data[t].get('see') or [])]
            fam_s = {s, N(data[s]['entry'])}
            if not fam_s & set(back): say('INFO', t, f'no back reference to {s} (which lists it in see_also)')

# ---------- other word folders must not overlap
for folder in ('excluded-words',):
    p = os.path.join(ROOT, folder)
    if not os.path.isdir(p): continue
    for f in os.listdir(p):
        if f.endswith('.yaml'):
            s = N(f[:-5])
            if s in files or any(s.lower() == k.lower() for k in files): say('ERROR', s, f'exists both in {folder}/ and lv-words/')
            d = load(os.path.join(p, f))

# ---------- report
order = ['ERROR', 'WARN'] + (['INFO'] if SHOW_INFO else [])
for lv in order:
    for m in msgs[lv]: print(m)
print(f"\nentries: {len(data)}   ERROR: {len(msgs['ERROR'])}   WARN: {len(msgs['WARN'])}   INFO: {len(msgs['INFO'])}" + ('' if SHOW_INFO else '  (use --info to list)'))
sys.exit(1 if msgs['ERROR'] else 0)
