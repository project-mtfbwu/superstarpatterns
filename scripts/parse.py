import re, json, sys
src, out = sys.argv[1], sys.argv[2]
L = open(src, encoding='utf-8').read().split('\n')
link = re.compile(r'\[([^\]]+)\]\(([^)]+)\)')
def ytid(u):
    m = re.search(r'[?&]v=([\w-]{11})', u); return m.group(1) if m else None
modes, fm, cur, curfm = [], [], None, None
for ln in L:
    m = re.match(r'^### (\d+)\. (.+?) — (.+)$', ln)
    if m and not ln.startswith('### FM'):
        cur = {'num': int(m.group(1)), 'when': m.group(2), 'name': m.group(3), 'refs': []}; modes.append(cur); curfm=None; continue
    m = re.match(r'^### FM (\d+)\. (.+)$', ln)
    if m:
        curfm = {'num': int(m.group(1)), 'name': m.group(2), 'tracks': []}; fm.append(curfm); cur=None; continue
    if cur:
        for k, key in (('State','state'),('Immediate action','action'),('Soundtrack','soundtrack')):
            m = re.match(r'^\*\*%s:\*\* (.+?)\s*$' % k, ln)
            if m: cur[key] = m.group(1)
    if ln.startswith('| ') and not ln.startswith('| ID') and not ln.startswith('|---'):
        cells = [c.strip() for c in ln.strip().strip('|').split(' | ')]
        links = link.findall(ln)
        vid = next((u for t,u in links if 'watch' in u), None)
        srch = next((u for t,u in links if 'results' in u), None)
        if cur and len(cells) >= 5:
            cur['refs'].append({'id': cells[0], 'title': cells[1], 'scene': cells[2], 'yt': ytid(vid) if vid else None, 'search': srch, 'status': cells[-1]})
        elif curfm and len(cells) >= 4:
            curfm['tracks'].append({'id': cells[0], 'title': cells[1], 'yt': ytid(vid) if vid else None, 'search': srch, 'status': cells[-1]})
json.dump({'modes': modes, 'fm': fm}, open(out,'w',encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(modes), sum(len(m['refs']) for m in modes), len(fm), sum(len(f['tracks']) for f in fm))
for m in modes: print(m['num'], m['when'], '|', m['name'], '|', m.get('soundtrack'), len(m['refs']))
