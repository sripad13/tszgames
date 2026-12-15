"""Write the shared football header into each game page.

The header lives once in shared/header-football.html with a {{REF}} placeholder.
Each game page keeps its own ref value. Run this after editing the template:

    python3 tools/sync-headers.py

Pages must contain the markers <!-- tsz-header:start --> and <!-- tsz-header:end -->.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEMPLATE = (ROOT / 'shared' / 'header-football.html').read_text(encoding='utf-8')
GAMES = {
    'save-manchester-united/index.html': 'savemufc',
    'pl-with-chelsea/index.html': 'xabi',
    'ucl-win-arsenal/index.html': 'arsenal',
}
START, END = '<!-- tsz-header:start -->', '<!-- tsz-header:end -->'


def sync(path: pathlib.Path, ref: str) -> bool:
    html = path.read_text(encoding='utf-8')
    block = START + '\n' + TEMPLATE.replace('{{REF}}', ref) + END
    pattern = re.compile(re.escape(START) + r'.*?' + re.escape(END), re.S)
    if pattern.search(html):
        new = pattern.sub(lambda _: block, html, count=1)
    else:
        # first run: wrap the existing header markup in the markers
        pat = re.compile(r'<div class="tsz">.*?id="tszBurger".*?</button>', re.S)
        m = pat.search(html)
        if not m:
            sys.exit(f'header not found in {path}')
        new = html[:m.start()] + block + html[m.end():]
    if new != html:
        path.write_text(new, encoding='utf-8')
        return True
    return False


if __name__ == '__main__':
    for rel, ref in GAMES.items():
        changed = sync(ROOT / rel, ref)
        print(('updated ' if changed else 'unchanged ') + rel)
