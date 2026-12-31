"""The three pre-record samples stay in logcat even when the recording clock resets."""
import io
from unittest.mock import patch
from PIL import Image
import probe as p

img=io.BytesIO()
Image.new('RGB',(320,640),'black').save(img,'PNG')
p.case='native'
p.pid=42
p.top,p.height=230,180
history=['old copy=0 rows=180 playing=false alpha=89 position=100\n']*3
p.timings=[]
def adb(*args):
    if args[0]=='logcat': return ''.join(history).encode()
    return img.getvalue()

def event(key):
    history.extend(['new copy=0 rows=180 playing=false alpha=89 position=100\n']*count)

with patch.object(p,'adb',adb),patch.object(p,'key',event),patch.object(p,'audio'), \
     patch.object(p,'frame',return_value=180),patch.object(p.time,'sleep'), \
     patch.object(p.Path,'write_bytes'):
    for count in (1,0,2,1):
        p.timings=[]
        p.errors=[]
        p.sample('paused',1,True,True)
        assert len(p.errors)==(0 if count==1 else 1)
print('PASS fresh PixelCopy, stale and duplicate negative controls')
