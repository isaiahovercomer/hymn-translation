import json
import pathlib
import subprocess
import sys
sys.path.insert(0, str(pathlib.Path('scripts').resolve()))
from build_data import normalize_editorial_text
from build_rhyme_general import strip_forbidden

sample = '什麼 借著 借着 藉着 透過 因着 為着'
expected = '甚麼 藉著 藉著 藉著 透過 因着 為着'
assert normalize_editorial_text(sample) == expected
assert strip_forbidden({'word': sample})['word'] == expected
for p in pathlib.Path('data/rhyme_general').glob('*.json'):
    assert not any(w in p.read_text() for w in ('什麼', '借著', '借着', '藉着')), p
for p in pathlib.Path('data/hymn').glob('*.json'):
    data = json.loads(p.read_text())
    for ann in data.get('ann', []):
        assert not any(w in (ann.get('note') or '') for w in ('什麼', '借著', '借着', '藉着')), p
changed = subprocess.check_output(['git','diff','--name-only','origin/main','--','data/hymn'], text=True).splitlines()
for name in changed:
    old = json.loads(subprocess.check_output(['git','show',f'origin/main:{name}']))
    new = json.loads(pathlib.Path(name).read_text())
    for obj in (old, new):
        for ann in obj.get('ann', []): ann.pop('note', None)
    assert old == new, name
print('editorial: normalization, generated data and original lyrics passed')
