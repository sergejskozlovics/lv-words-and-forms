#!/usr/bin/env python3

"""Show an lv-forms/ yaml file as HTML tables in the default browser.

usage: python3 tools/show_forms.py FILE.yaml [--lang lv]
--lang picks the language of table, row and column names (from inflection-types.yaml) and of the part of speech (from parts_of_speech.yaml); default: en.
"""
import argparse, html, pathlib, re, tempfile, webbrowser
import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
NAMES_FILE = ROOT / 'agent-skills' / 'inflection-types.yaml'
POS_FILE = ROOT / 'agent-skills' / 'parts_of_speech.yaml'  # names of parts of speech
# table types in which equal cells below each other are shown as one tall cell
MERGE_ROWS = {'reported mood'}
# compound tenses: column ids like 'present perfect, masculine' are shown as two header rows (tense over gender)
PERFECT = re.compile(r'^(present|past|future) perfect, (masculine|feminine)$')
# columns like 'masculine singular' are shown as number over gender (singular: masculine, feminine; plural: ...)
GENDER_NUMBER = re.compile(r'^(masculine|feminine) (singular|plural)$')
TENSE_NAMES = {'present': 'perfect present', 'past': 'perfect past', 'future': 'perfect future'}
CSS = """
:root { color-scheme: light dark }
body { font: 15px/1.4 system-ui, sans-serif; margin: 2rem }
table { border-collapse: collapse; margin: 0 0 2rem }
.title { font-size: 1.1rem; text-align: center }
td[rowspan] { vertical-align: middle }
th, td { border: 1px solid #8886; padding: .3rem .7rem; text-align: left; vertical-align: top }
th { background: #8882 }
th.col { text-align: center }
b { color: #d9480f }
"""


def render(path, lang):
    data = yaml.safe_load(path.read_text(encoding='utf8'))
    names = yaml.safe_load(NAMES_FILE.read_text(encoding='utf8')) if NAMES_FILE.exists() else {}
    pos_names = yaml.safe_load(POS_FILE.read_text(encoding='utf8')) if POS_FILE.exists() else {}

    def raw_name(key):
        return str(names.get(key, {}).get(lang, key))

    def name(key):
        return html.escape(raw_name(key))

    def cell(value):
        return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', html.escape(str(value)))

    title = html.escape(str(data['entry']) + (' [%s]' % data['variant'] if 'variant' in data else ''))
    pos = str(data.get('part-of-speech', ''))
    info = [pos_names.get(pos, {}).get(lang, pos)]
    info += ['%s: %s' % (raw_name(k), ', '.join(map(raw_name, str(data[k]).split(', '))) if k == 'gender' else data[k])
             for k in ('gender', 'declension', 'conjugation') if k in data]
    info += data.get('tags', [])
    out = ['<!DOCTYPE html>', '<meta charset="utf-8">', '<title>%s</title>' % title,
           '<style>%s</style>' % CSS, '<h1>%s</h1>' % title, '<p>%s</p>' % html.escape(', '.join(info))]
    for table in data.get('tables', []):
        head, *rows = table['rows']
        caption = name(table['type'])
        if 'conjugation' in table:
            caption += ' (%s %s)' % (name('conjugation'), html.escape(str(table['conjugation'])))
        # nouns carry their gender and declension in each table
        own = [name(str(table['gender']))] if 'gender' in table else []
        own += ['%s %s' % (name('declension'), html.escape(str(table['declension'])))] if 'declension' in table else []
        if own:
            caption += ' (%s)' % ', '.join(own)
        out.append('<table>')
        out.append('<tr><th class="title" colspan="%d">%s</th></tr>' % (len(head['values']) + 1, caption))
        # two-level header: list of (upper id, lower id) per column, the upper header is merged over equal neighbours
        columns = None
        order = list(range(len(head['values'])))
        for pattern in (PERFECT, GENDER_NUMBER):
            parsed = [pattern.match(v) for v in head['values']]
            if parsed and all(parsed):
                if pattern is PERFECT:  # tense over gender
                    columns = [(TENSE_NAMES[m.group(1)], m.group(2)) for m in parsed]
                else:  # singular / plural over masculine / feminine: reorder the columns
                    order = sorted(order, key=lambda i: (parsed[i].group(2) != 'singular', parsed[i].group(1) != 'masculine'))
                    columns = [(parsed[i].group(2), parsed[i].group(1)) for i in order]
                break
        if columns:
            groups = []  # [upper id, number of columns]
            for upper, _ in columns:
                if groups and groups[-1][0] == upper:
                    groups[-1][1] += 1
                else:
                    groups.append([upper, 1])
            out.append('<tr><th rowspan="2"></th>%s</tr>' % ''.join(
                '<th class="col" colspan="%d">%s</th>' % (n, name(g)) for g, n in groups))
            out.append('<tr>%s</tr>' % ''.join('<th class="col">%s</th>' % name(lower) for _, lower in columns))
        else:
            out.append('<tr><th></th>%s</tr>' % ''.join('<th class="col">%s</th>' % name(v) for v in head['values']))
        rows = [dict(row, values=[row['values'][i] for i in order]) for row in rows]
        merge = table['type'] in MERGE_ROWS
        for i, row in enumerate(rows):
            cells = []
            for col, v in enumerate(row['values']):
                if merge and i and rows[i - 1]['values'][col] == v:
                    continue  # covered by the tall cell above
                span = 1
                while merge and i + span < len(rows) and rows[i + span]['values'][col] == v:
                    span += 1
                attr = ' rowspan="%d"' % span if span > 1 else ''
                cells.append('<td%s>%s</td>' % (attr, cell(v)))
            out.append('<tr><th>%s</th>%s</tr>' % (name(row['id']), ''.join(cells)))
        out.append('</table>')
    return '\n'.join(out) + '\n'


def main():
    ap = argparse.ArgumentParser(description='Show an inflection yaml file in the browser.')
    ap.add_argument('file', type=pathlib.Path)
    ap.add_argument('--lang', default='en', help='lv en ru lt et ltg uk be de fr pl sv')
    args = ap.parse_args()
    if not args.file.is_file():
        ap.error('no such file: %s' % args.file)
    page = render(args.file, args.lang)
    with tempfile.NamedTemporaryFile('w', encoding='utf8', suffix='.html', delete=False) as f:
        f.write(page)
    webbrowser.open(pathlib.Path(f.name).as_uri())
    print(f.name)


if __name__ == '__main__':
    main()
