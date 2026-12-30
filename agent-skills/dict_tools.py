#!/usr/bin/env python3
"""Maintenance helpers for the Latvian dictionary (Python 3 + PyYAML).

  python3 agent-skills/dict_tools.py format  FILE...        rewrite yaml files in canonical key order / quoting
  python3 agent-skills/dict_tools.py clean-refs [ROOT]      drop see/see_also that point to words that do not exist
  python3 agent-skills/dict_tools.py rebuild [ROOT]         regenerate lv-words.yaml, sk.md, plural-only/singular-only/common-gender lists
Run `check_dictionary.py` afterwards.
"""
import os, sys, glob, re, unicodedata, yaml
ORDER = ['entry','sense','gloss','part_of_speech','extra_info','base_form','proper_noun','gender',
         'declension','conjugation','next_word_hint','tags','usage','description','en','ru','lt','et','ltg','uk','be','de','fr','pl','sv','examples',
         'collocations','idioms','see','see_also','confused_with','references','inflections']
BLOCK = ['lv', 'en', 'ru', 'lt', 'et', 'ltg', 'uk', 'be', 'de', 'fr', 'pl', 'sv']   # languages inside description, examples ...
A = 'aābcčdeēfgģhiījkķlļmnņoprsštuūvzž'
key = lambda w: [A.index(c) if c in A else 99 for c in w.lower()]
N = lambda s: unicodedata.normalize('NFC', str(s))

def q(v): return '"' + str(v).replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n') + '"'
def pairs(x):
    """The languages of a text block, all of them, in the usual order. Nothing is ever dropped."""
    unknown = [l for l in x if l not in BLOCK]
    if unknown: raise ValueError(f'unknown languages {unknown}')
    return [(l, x[l]) for l in BLOCK if l in x]

def dump(x):
    unknown = [k for k in x if k not in ORDER]
    if unknown: raise ValueError(f'unknown keys {unknown}; the file is left as it is')
    e = x['entry']
    if isinstance(e, bool): e = '"yes"' if e else '"no"'      # YAML reads bare yes/no as booleans: always quote them
    else:
        try: plain = yaml.safe_load(f'entry: {e}') == {'entry': e}
        except yaml.YAMLError: plain = False
        if not plain: e = q(e)
    out = [f"entry: {e}\n"]
    for k in ORDER[1:]:
        if k not in x: continue
        v = x[k]
        if k in ('en', 'ru', 'lt', 'et', 'ltg', 'uk', 'be', 'de', 'fr', 'pl', 'sv', 'see', 'see_also', 'confused_with', 'references', 'tags'):
            if v: out.append(f"{k}:\n" + ''.join(f"  - {q(i)}\n" for i in v))
        elif k in ('collocations', 'idioms'):
            out.append(f"{k}:\n" + ''.join('  - {' + ', '.join(f'{l}: {q(s)}' for l, s in pairs(i)) + '}\n' for i in v))
        elif k == 'examples':
            out.append("examples:\n" + ''.join('  - ' + '    '.join(f'{l}: {q(s)}\n' for l, s in pairs(i)) for i in v))
        elif k in ('description', 'extra_info'):
            out.append(f"{k}:\n" + ''.join(f"  {l}: {q(s)}\n" for l, s in pairs(v)))
        elif k in ('inflections', 'gloss', 'next_word_hint', 'usage', 'base_form'): out.append(f"{k}: {q(v)}\n")
        else: out.append(f"{k}: {str(v).lower() if isinstance(v, bool) else v}\n")
    return ''.join(out)

def root_arg(i=2): return sys.argv[i] if len(sys.argv) > i else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def entries(root):
    for p in glob.glob(os.path.join(root, 'lv-words', '*', '*.yaml')):
        yield N(os.path.basename(p)[:-5]), p, yaml.safe_load(open(p, encoding='utf-8'))

def cmd_format():
    for f in sys.argv[2:]:
        x = yaml.safe_load(open(f, encoding='utf-8')); open(f, 'w', encoding='utf-8').write(dump(x)); print('formatted', f)

def cmd_clean_refs():
    root = root_arg(); found = list(entries(root))
    existing = {s for s, _, _ in found} | {N(d['entry']) for _, _, d in found}
    target = lambda x: N(re.sub(r'\s*\([^)]*\)', '', str(x))).strip()
    n = 0
    for st, p, d in found:
        ch = False
        for k in ('see', 'see_also', 'confused_with'):
            if d.get(k):
                nv = [x for x in d[k] if target(x) in existing]
                if nv != d[k]:
                    ch = True
                    if nv: d[k] = nv
                    else: del d[k]
        if ch: open(p, 'w', encoding='utf-8').write(dump(d)); n += 1
    print('files changed:', n)

def write_list(root, fn, title, desc, items):
    items = sorted(items, key=key)
    open(os.path.join(root, fn), 'w', encoding='utf-8').write(f"# {title}\n\n{desc}\n\nTotal: {len(items)}\n\n" + ''.join(f'- {i}\n' for i in items))

def cmd_rebuild():
    root = root_arg(); ents = sorted(entries(root), key=lambda t: key(t[0]))
    tagged = lambda t: [s for s, _, d in ents if t in (d.get('tags') or [])]
    write_list(root, 'common-gender-words.md', 'Common-gender words', 'Nouns used for both women and men (`common-gender` tag).', tagged('common-gender'))
    write_list(root, 'singular-only-words.md', 'Singular-only words (tikai vsk.)', 'Nouns that have only singular forms.', tagged('singular-only'))
    write_list(root, 'plural-only-words.md', 'Plural-only words (tikai dsk.)', 'Nouns that have only plural forms.', tagged('plural-only'))
    out = []
    for st, p, d in ents:
        s = f"- entry: {d['entry']}\n"
        if 'sense' in d: s += f"  sense: {d['sense']}\n"
        s += f"  part_of_speech: {d.get('part_of_speech')}\n"
        if d.get('proper_noun'): s += "  proper_noun: true\n"
        if d.get('gender'): s += f"  gender: {d['gender']}\n"
        if d.get('declension'): s += f"  declension: {d['declension']}\n"
        if d.get('tags'): s += f"  tags: [{', '.join(d['tags'])}]\n"
        out.append(s)
    open(os.path.join(root, 'lv-words.yaml'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    sk = [(st, p) for st, p, d in ents if 'sk' in (d.get('tags') or [])]
    txt = f'# Words added or fixed at my request (tag `sk`)\n\nTotal: {len(sk)}\n'
    for st, p in sk: txt += f"\n## {st}\n\n`lv-words/{os.path.basename(os.path.dirname(p))}/{os.path.basename(p)}`\n\n```yaml\n{open(p, encoding='utf-8').read().rstrip()}\n```\n"
    open(os.path.join(root, 'sk.md'), 'w', encoding='utf-8').write(txt)
    print('rebuilt: lv-words.yaml, sk.md, 3 tag lists (', len(ents), 'entries )')

cmds = {'format': cmd_format, 'clean-refs': cmd_clean_refs, 'rebuild': cmd_rebuild}
if len(sys.argv) < 2 or sys.argv[1] not in cmds: print(__doc__); sys.exit(2)
cmds[sys.argv[1]]()
