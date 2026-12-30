#!/usr/bin/env python3
"""List every entry that points at a word through `see` / `see_also`, and show where the word lives.

Usage: python3 agent-skills/find_refs.py WORD [PROJECT_ROOT]
WORD may be a plain entry ("grāmata"), a file stem ("grāmata[2]") or a proper-noun stem ("Romāns[proper]").
Use it before splitting, merging, renaming, moving to excluded-words or deleting an entry.
"""
import os, re, sys, glob, unicodedata, yaml
N = lambda s: unicodedata.normalize('NFC', str(s))
word = N(sys.argv[1])
root = sys.argv[2] if len(sys.argv) > 2 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
base = re.sub(r'\[[^\]]*\]$', '', word)
print(f'--- files for "{base}":')
for folder in ('lv-words', 'excluded-words'):
    for p in glob.glob(os.path.join(root, folder, '**', '*.yaml'), recursive=True):
        st = N(os.path.basename(p)[:-5])
        if re.sub(r'\[[^\]]*\]$', '', st).lower() == base.lower(): print(f'  {folder}/{os.path.relpath(p, os.path.join(root, folder))}')
print('--- inbound see / see_also:')
for p in sorted(glob.glob(os.path.join(root, 'lv-words', '*', '*.yaml'))):
    d = yaml.safe_load(open(p, encoding='utf-8')) or {}
    for k in ('see', 'see_also', 'confused_with'):
        for x in d.get(k) or []:
            t = N(re.sub(r'\s*\([^)]*\)', '', str(x))).strip()
            if t == word or re.sub(r'\[[^\]]*\]$', '', t) == base and ('[' not in word):
                print(f'  {os.path.basename(p)[:-5]}  {k}: {x}')
