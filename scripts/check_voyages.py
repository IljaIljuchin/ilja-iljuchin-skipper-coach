#!/usr/bin/env python3
"""Checks that every voyage is complete and that no secret link is in the public repository.
Runs in the pre-commit hook and in GitHub Actions (Static checks). Run by hand:
    python3 scripts/check_voyages.py
For every voyages/<page>.html (English) it checks:
  1. the Czech twin cs/voyages/<page>.html exists (and the other way round),
  2. no template placeholders are left (__PAGE__, ✏️),
  3. the file starts with <!doctype html> (template comments removed),
  4. the map has data-page="<page>" (the file name, the public page name),
  5. voyages.html and cs/voyages.html each have a card with data-page="<page>",
     linking to /voyages/<page> and /cs/voyages/<page>.
Secrets: the voyage ID (tracking link), weather key and crew key live only in /admin.
No HTML, JS or Markdown file may contain data-track, a /tracking/<ID> or /crew/<ID> link,
or a crew page file (*-posadka-*).
"""
import glob
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
errors = []


def page_attr(path):
    m = re.search(r'id="voyage-map"[^>]*data-page="([^"]+)"', open(path, encoding='utf-8').read())
    return m.group(1) if m else None


def pages(folder):
    return {os.path.basename(p)[:-5] for p in glob.glob(f'{folder}/*.html')}


en, cs = pages('voyages'), pages('cs/voyages')
for name in sorted(en - cs):
    errors.append(f'voyages/{name}.html: Czech page cs/voyages/{name}.html is missing (copy docs/voyage-templates/voyage-cs.html)')
for name in sorted(cs - en):
    errors.append(f'cs/voyages/{name}.html: English page voyages/{name}.html is missing (copy docs/voyage-templates/voyage-en.html)')

overview = {
    'en': open('voyages.html', encoding='utf-8').read(),
    'cs': open('cs/voyages.html', encoding='utf-8').read(),
}
for name in sorted(en | cs):
    for path in (f'voyages/{name}.html', f'cs/voyages/{name}.html'):
        if not os.path.exists(path):
            continue
        text = open(path, encoding='utf-8').read()
        for mark in ('__PAGE__', '✏️'):
            if mark in text:
                errors.append(f'{path}: template placeholder {mark} still there')
        if not text.lstrip().lower().startswith('<!doctype html>'):
            errors.append(f'{path}: must start with <!doctype html> (delete the template comment above it)')
        found = page_attr(path)
        if found != name:
            errors.append(f'{path}: the map needs data-page="{name}" (the file name), found {found!r}')
    for lang, html in overview.items():
        file = 'voyages.html' if lang == 'en' else 'cs/voyages.html'
        link = ('/voyages/' if lang == 'en' else '/cs/voyages/') + name
        cards = re.findall(r'<article class="voyage-card" data-page="([^"]+)">(.*?)</article>', html, re.S)
        linked = [(p, body) for p, body in cards if f'href="{link}"' in body]
        if not linked:
            errors.append(f'{file}: no card linking to {link} (copy docs/voyage-templates/card-{lang}.html)')
        elif linked[0][0] != name:
            errors.append(f'{file}: card for {link} has data-page="{linked[0][0]}", it must be "{name}"')

# Secret links never go into the public repository.
files = subprocess.run(['git', 'ls-files', '-co', '--exclude-standard'], capture_output=True, text=True).stdout.split()
SECRET = [
    (re.compile(r'data-track\s*='), 'data-track (the voyage ID is secret; use data-page="<page>")'),
    (re.compile(r'/tracking/(?!<|__|\[|\'|"|:)[a-z0-9-]*[0-9a-f]{6}'), 'a tracking link with a voyage ID'),
    (re.compile(r'/crew/(?!<|__|\[|\'|"|:)[a-z0-9-]*[0-9a-f]{6}'), 'a crew link with a voyage ID'),
]
for f in files:
    if '-posadka-' in f:
        errors.append(f'{f}: crew pages live in /admin (Crew page), never as a file in the repository')
    if not f.endswith(('.html', '.js', '.mjs', '.md', '.json')) or f.startswith(('node_modules/', 'tests/node_modules/')) or not os.path.exists(f):
        continue
    if f == 'scripts/check_voyages.py':
        continue
    text = open(f, encoding='utf-8', errors='ignore').read()
    for rx, what in SECRET:
        m = rx.search(text)
        if m:
            line = text.count('\n', 0, m.start()) + 1
            errors.append(f'{f}:{line}: {what}: {m.group(0)}')

if errors:
    print('Voyage check failed:')
    for e in errors:
        print('  - ' + e)
    sys.exit(1)
print(f'Voyage check OK: {len(en)} voyage(s), EN + CZ, cards match, no secret links.')
