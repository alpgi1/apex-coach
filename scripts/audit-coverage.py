"""Cross-check scope against the original Turkish audit. Use --write after editing the notes."""
from pathlib import Path
from collections import Counter
import csv
import json
import io
import re
import sys

root = Path(__file__).resolve().parents[1]
old = root / 'docs/audit'
report = root / 'docs/uygulama'
audit = (old / 'README.md').read_text(encoding='utf-8')
rows = list(csv.DictReader((old / 'bulgular.csv').read_text(encoding='utf-8-sig').splitlines()))
ids = [f'{i:02}' for i in range(1, 49)]
assert [r['No'] for r in rows] == ids
assert Counter(r['Öncelik'] for r in rows) == {'P0': 10, 'P1': 34, 'P2': 4}
notes = [line.split('|') for line in (report / 'kapsam.txt').read_text().splitlines() if line]
assert [n[0] for n in notes] == ids, 'Missing, repeated or unordered finding'
states = dict(T='Temel test geçti', K='Kısmi', S='Platform kararı')
for r, (number, phase, state, path, work, next_step) in zip(rows, notes, strict=True):
    assert state in states and phase in list('01234') and (root / path).is_file(), (number, path)
    assert work and next_step and r['Düzeltme ve kabul']
    r.update(Aşama=phase, Durum=states[state], Uygulama=work, Kalan=next_step, Dosya=path)
fixtures = json.loads((old/'olcum-ornekleri.json').read_text())['cases']
assert len(fixtures) == len({f['name'] for f in fixtures}) == 15
assert all(f['input'] and f['expected'] for f in fixtures)
scenarios = []
for prefix, heading, size in [('Y','Yayın öncesi test matrisi',13),('K','Koç için karar testleri',9)]:
    lines = audit.split('## '+heading)[1].split('\n##')[0].splitlines()
    table = [line.strip('|').split('|') for line in lines if line.startswith('|')][2:]
    assert len(table) == size
    for i, (task, expected) in enumerate(table,1):
        scenarios.append((f'{prefix}{i:02}', task.strip(), expected.strip()))
ideas = re.findall(r'^### ([1-4]) · (.+)$', audit, re.M)
assert len(ideas) == 4
for i, idea in ideas:
    scenarios.append(('D0'+i,idea,'Kullanıcı doğrulamasını tamamla.'))
checks = [line.split('|') for line in (report/'senaryolar.txt').read_text().splitlines() if line]
assert [r[0] for r in checks] == [s[0] for s in scenarios]
matrix = [dict(Kod=key, Senaryo=task, Kabul=expected, Durum=note)
          for (key,task,expected),(_,note) in zip(scenarios,checks,strict=True)]
assert all(r['Durum'] for r in matrix)

def export(name, data):
    path = report / name
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=data[0].keys(), lineterminator='\n')
    writer.writeheader()
    writer.writerows(data)
    if '--write' in sys.argv:
        path.write_text(out.getvalue(),encoding='utf-8-sig')
    assert path.read_text(encoding='utf-8-sig') == out.getvalue(), f'{name} is stale. Run with --write.'

export('kontrol.csv', rows)
export('senaryolar.csv', matrix)
print('48/48 findings, 15/15 metric examples, 13/13 release scenarios, 9/9 coach rules, 4/4 experiments')
print('Scope only. See separate test runs for behaviour.', dict(Counter(r['Durum'] for r in rows)))

# Offline movement review sheet. Source data is stored as one JSON object per row.
# Keep manual decisions separate from the generated inventory.
storage = root / 'src/services/storage'
seed_src = (storage/'defaultExercises.ts').read_text()
guide_src = (storage/'instructionsMigration.ts').read_text()
seeds = [json.loads(line.strip().rstrip(',')) for line in
         seed_src.split('export const DEFAULT_EXERCISES: ExerciseSeed[] = [')[1].split('];')[0].splitlines()
         if line.strip()]
guides = dict(json.loads('{'+line.strip().rstrip(',')+'}').popitem()
              for line in guide_src.splitlines() if line.strip().startswith('"'))
version = re.search(r'contentVersion\s*=\s*(\d+)', guide_src)[1]
assert len(seeds)==len(guides)==len({s['id'] for s in seeds})==190
covers = {}
names = []
for line in (root/'src/constants/photos.ts').read_text().splitlines():
    case = re.match(r"^\s*case '(.+)':", line)
    if case:
        names.append(case[1])
    photo = re.match(r'^\s*return Photos\.(\w+);', line)
    if photo:
        for name in names:
            covers[name] = photo[1]
        names.clear()
thumb = (root/'src/components/workout/ExerciseThumbnail.tsx').read_text()
assert set(covers)==set(re.findall(r"'([^']+)'", thumb.split('const hasPhoto = new Set([')[1].split(']);')[0]))
sources = {name.lower().replace('side ',''):url for name,url in re.findall(
    r'\[([^\]]+)\]\((https://www.pexels.com/photo/\d+/)\)', (root/'assets/forma/README.md').read_text())}
kind_names = {'body':'Vücut ağırlığı','strength':'Dış yük','timed':'Süre','assisted':'Destek',
              'cardio':'Kardiyo','carry':'Taşıma'}
patterns = {'standard':'Standart','paired':'Çift ekipman','single':'Tek ekipman',
            'alternating':'Dönüşümlü','pairedSides':'Çift ekipman, ayrı taraflar','sides':'Ayrı taraflar'}
inventory = []
for s in seeds:
    g = guides[s['id']]
    assert g['name']==s['name'] and g['text'].strip() and g['title'].strip(), s['id']
    photo = covers.get(s['name'])
    if photo:
        assert (root/'assets/forma'/(photo+'.jpg')).is_file()
    inventory.append({'Kimlik':s['id'],'Türkçe':g['title'],'Ad':s['name'],'Ekipman':s['equipment'],
                      'Ölçüm':kind_names[s['measurement']],'Giriş':patterns[s['loadPattern']],
                      'Görsel':photo+'.jpg' if photo else 'Simge','Fotoğraf kaynağı':sources[photo] if photo else '',
                      'İçerik sürümü':version,'Yönerge':g['text'],'İnceleme':'Uzman onayı bekliyor'})
export('hareketler.csv', inventory)
print(f'190/190 offline guides, {len(covers)} movement covers, {len(set(covers.values()))} unique photo sources')

