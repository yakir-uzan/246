"""Run from the QA checkout root with the fixture directory present."""
import sys
from pathlib import Path
from zipfile import ZipFile
with ZipFile(sys.argv[1]) as apk:
    assert {n.split('/')[1] for n in apk.namelist() if n.startswith('lib/') and n.endswith('.so')}=={'arm64-v8a'}
    for name in ('live','audio','backup'):
        path=Path('fixture',name+'.m3u8')
        assert apk.read('assets/qa246/'+path.name)==path.read_bytes()
        segments=[s for s in path.read_text().splitlines() if s and not s.startswith('#')]
        assert segments
        for segment in segments:
            assert segment.startswith(name) and segment.endswith('.ts') and '/' not in segment
            assert apk.read('assets/qa246/'+segment)==(path.parent/segment).read_bytes()
