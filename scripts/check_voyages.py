#!/usr/bin/env python3
"""Checks that every voyage is complete, so nothing is forgotten.
Runs in the pre-commit hook and in GitHub Actions (Static checks). Run by hand:
    python3 scripts/check_voyages.py
For every voyages/<page>.html (English) it checks:
  1. the Czech twin cs/voyages/<page>.html exists (and the other way round),
  2. no template placeholders are left (__VOYAGE_ID__, __PAGE__, ✏️),
  3. the file starts with <!doctype html> (template comments removed),
  4. both pages use the same data-track (the voyage ID from /admin),
  5. voyages.html and cs/voyages.html each have a card with that data-track,
     linking to /voyages/<page> and /cs/voyages/<page>.
Crew pages (cs/voyages/*-posadka-*.html) are skipped.
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
errors = []


def track(path):
    m = re.search(r'id="voyage-map"[^>]*data-track="([^"]+)"', open(path, encoding='utf-8').read())
    return m.group(1) if m else None


def pages(folder):
    return {os.path.basename(p)[:-5] for p in glob.glob(f'{folder}/*.html') if '-posadka-' not in p}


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
    ids = {}
    for lang, path in (('en', f'voyages/{name}.html'), ('cs', f'cs/voyages/{name}.html')):
        if not os.path.exists(path):
            continue
        text = open(path, encoding='utf-8').read()
        for mark in ('__VOYAGE_ID__', '__PAGE__', '✏️'):
            if mark in text:
                errors.append(f'{path}: template placeholder {mark} still there')
        if not text.lstrip().lower().startswith('<!doctype html>'):
            errors.append(f'{path}: must start with <!doctype html> (delete the template comment above it)')
        ids[lang] = track(path)
        if not ids[lang]:
            errors.append(f'{path}: no data-track on the map (the voyage ID from /admin)')
    if ids.get('en') and ids.get('cs') and ids['en'] != ids['cs']:
        errors.append(f'{name}: data-track differs between EN ({ids["en"]}) and CZ ({ids["cs"]})')
    vid = ids.get('en') or ids.get('cs')
    for lang, html in overview.items():
        file = 'voyages.html' if lang == 'en' else 'cs/voyages.html'
        link = ('/voyages/' if lang == 'en' else '/cs/voyages/') + name
        cards = re.findall(r'<article class="voyage-card" data-track="([^"]+)">(.*?)</article>', html, re.S)
        linked = [(t, body) for t, body in cards if f'href="{link}"' in body]
        if not linked:
            errors.append(f'{file}: no card linking to {link} (copy docs/voyage-templates/card-{lang}.html)')
        elif vid and linked[0][0] != vid:
            errors.append(f'{file}: card for {link} has data-track="{linked[0][0]}", the page uses "{vid}" (use the voyage ID from /admin)')

if errors:
    print('Voyage check failed:')
    for e in errors:
        print('  - ' + e)
    sys.exit(1)
print(f'Voyage check OK: {len(en)} voyage(s), EN + CZ, cards and IDs match.')
