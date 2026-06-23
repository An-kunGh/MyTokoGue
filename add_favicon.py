from pathlib import Path
import re

root = Path('public')
if not root.exists():
    raise SystemExit('public folder not found')

html_files = list(root.rglob('*.html'))
pattern = re.compile(r'(<title>.*?</title>)', re.IGNORECASE | re.DOTALL)
icon_tag = '\n  <link rel="icon" href="/assets/LogoMTG.png" type="image/png">'
added = []
for path in html_files:
    text = path.read_text(encoding='utf-8')
    if re.search(r'rel\s*=\s*["\']?icon["\']?', text, re.IGNORECASE):
        continue
    match = pattern.search(text)
    if not match:
        print('SKIP no title in', path)
        continue
    insert_pos = match.end(1)
    text = text[:insert_pos] + icon_tag + text[insert_pos:]
    path.write_text(text, encoding='utf-8')
    added.append(path)

print(f'Updated {len(added)} files')
for p in added:
    print(p)
