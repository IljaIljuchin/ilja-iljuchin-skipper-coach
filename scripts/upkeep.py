#!/usr/bin/env python3
"""Site upkeep for changes made without the local pre-commit hook (e.g. edited on github.com).
Runs in GitHub Actions (.github/workflows/upkeep.yml) after every push to dev:
    python3 scripts/upkeep.py <before-sha> <after-sha>
For the files changed in that push it does what .githooks/pre-commit does locally:
  1. FAQPage JSON-LD regenerated from the visible FAQ (.githooks/faq_schema.py),
  2. footer "Last updated" stamped with the time of the last commit of the page,
  3. that page's <lastmod> in sitemap.xml set to the same day,
  4. ?v= bumped on theme.css / site.js links in every page when one of them changed,
  5. privacy PDFs regenerated when a privacy page or theme.css changed.
Every step is idempotent: when the hook already did it, nothing changes.
"""
import datetime
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, text=True, check=True).stdout


before, after = sys.argv[1], sys.argv[2]
if not before or set(before) == {'0'}:
    before = git('rev-parse', f'{after}~1').strip()
changed = [f for f in git('diff', '--name-only', '--diff-filter=AM', before, after).split('\n') if f]
pages = [f for f in changed if f.endswith('.html') and not f.startswith(('docs/', 'tests/')) and os.path.exists(f)]
done = []

for page in pages:
    subprocess.run([sys.executable, '.githooks/faq_schema.py', page], check=True)
    when = datetime.datetime.fromisoformat(git('log', '-1', '--format=%cI', after, '--', page).strip()).astimezone(datetime.timezone.utc)
    text = open(page, encoding='utf-8').read()
    m = re.search(r'<time class="last-updated" datetime="([^"]*)">', text)
    if m and m.group(1)[:10] != when.strftime('%Y-%m-%d'):
        stamp = f'<time class="last-updated" datetime="{when.strftime("%Y-%m-%dT%H:%M:%SZ")}">{when.day} {when.strftime("%B %Y")}</time>'
        text = re.sub(r'<time class="last-updated" datetime="[^"]*">[^<]*</time>', stamp, text)
        open(page, 'w', encoding='utf-8').write(text)
        done.append(f'stamped {page}')
    path = '/' + page[:-5]
    path = re.sub(r'/?index$', '', path) or '/'
    sitemap = open('sitemap.xml', encoding='utf-8').read()
    loc = re.escape(f'<loc>https://www.iljuchin.com{path}</loc>')
    new = re.sub(rf'({loc}(?:\s*<xhtml:link[^>]*/>)*\s*<lastmod>)[^<]*', lambda x: x.group(1) + when.strftime('%Y-%m-%d'), sitemap)
    if new != sitemap:
        open('sitemap.xml', 'w', encoding='utf-8').write(new)
        done.append(f'sitemap {path}')

assets = {'assets/css/theme.css', 'assets/js/site.js'}
if assets & set(changed) and '?v=' not in ''.join(l for l in git('diff', before, after, '--', '*.html').split('\n') if l.startswith('+')):
    ver = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S')
    for page in git('ls-files', '*.html').split():
        text = open(page, encoding='utf-8').read()
        new = re.sub(r'(/assets/(?:css/theme\.css|js/site\.js))(\?v=\d+)?"', rf'\g<1>?v={ver}"', text)
        if new != text:
            open(page, 'w', encoding='utf-8').write(new)
    done.append(f'?v={ver}')

pdfs = {'assets/docs/iljuchin-privacy-en.pdf', 'assets/docs/iljuchin-privacy-cs.pdf'}
if {'privacy.html', 'cs/privacy.html', 'assets/css/theme.css'} & set(changed) and not pdfs & set(changed):
    subprocess.run(['sh', 'scripts/privacy_pdf.sh'], check=True)
    done.append('privacy PDFs')

print('upkeep: ' + (', '.join(done) if done else 'nothing to do'))
