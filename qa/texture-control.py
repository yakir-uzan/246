"""Reproduce the previous control in the disposable runner if its APK expired."""
from pathlib import Path
import os, hashlib
assert os.environ['SURFACE']=='textureView'
p=Path('src/playback/engine/StreamView.tsx')
source=p.read_text()
needle="surfaceType={Platform.OS === 'android' ? 'surfaceView' : 'textureView'}"
assert source.count(needle)==1
control=source.replace(needle,'surfaceType="textureView"')
assert hashlib.sha256(control.encode()).hexdigest()=='d6886f78750b9350964afedf79761687dd82c7df92b19b4cc61c06f802c4ed0c'
p.write_text(control)
