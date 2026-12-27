import subprocess as sp, time, re, os, xml.etree.ElementTree as ET
from PIL import Image
import numpy as np
from io import BytesIO
def adb(*args): return sp.check_output(['adb',*args],timeout=40)
def ui():
    adb('shell','uiautomator','dump','/sdcard/qa.xml')
    return ET.fromstring(adb('shell','cat','/sdcard/qa.xml'))
def tap(label):
    nodes=[n for n in ui().iter('node') if n.get('content-desc')==label or n.get('text')==label]
    assert len(nodes)==1,(label,len(nodes))
    x,y,X,Y=map(int,re.findall(r'\d+',nodes[0].get('bounds')))
    adb('shell','input','tap',str((x+X)//2),str((y+Y)//2))
def screenshot(tag,full=False):
    data=adb('exec-out','screencap','-p')
    open('qa-results/'+tag+'.png','wb').write(data)
    im=Image.open(BytesIO(data)).convert('RGB')
    a=np.array(im)
    # Actual fixture is saturated cyan/magenta/green bars, unlike the black UI.
    rgb=a.astype('int16'); sat=rgb.max(2)-rgb.min(2)
    mask=(sat>105)&(rgb.max(2)>150)
    rows=mask.mean(1)
    strong=np.where(rows>.22)[0]
    assert len(strong)>im.width*.20,('missing rendered video',tag,len(strong),im.size)
    extent=(strong[-1]-strong[0])/im.height
    if full: assert extent>.45,('not fullscreen',extent)
    else: assert extent<.65,('expanded before requested',extent)
    return a
def diff(a,b):
    assert a.shape==b.shape
    assert np.mean(np.abs(a.astype('int16')-b.astype('int16')))>1.0,'video pixels unchanged'
def reveal(full=False):
    im=Image.open(BytesIO(adb('exec-out','screencap','-p')))
    y=im.height//2 if full else int(im.width*.48)
    adb('shell','input','tap',str(im.width//2),str(y))
os.makedirs('qa-results',exist_ok=True)
adb('shell','am','start','-W','-a','android.intent.action.VIEW','-d','app246://qa-player','com.uystudio.app246')
for _ in range(12):
    try: tap('QA PLAY'); break
    except Exception: time.sleep(3)
else: raise RuntimeError('QA route never opened')
time.sleep(8)
a=screenshot('inline-start')
time.sleep(6)
b=screenshot('inline-progress');diff(a,b)
# Player controls fade; tap once to reveal the app-owned controls.
reveal(); time.sleep(.5);tap('הגדלה למסך מלא')
# Emulate the physical sensor rotation; fullscreen follows the sensor.
adb('emu','sensor','set','acceleration','9.8:0:0')
time.sleep(5);c=screenshot('fullscreen-start',True)
assert c.shape[1]>c.shape[0], ('fullscreen did not rotate', c.shape)
time.sleep(6);d=screenshot('fullscreen-progress',True);diff(c,d)
# Back shrinks the player and must retain the current source.
adb('shell','input','keyevent','4')
adb('emu','sensor','set','acceleration','0:9.8:0')
time.sleep(5);e=screenshot('inline-return')
time.sleep(12);f=screenshot('inline-stable');diff(e,f)
texts=' '.join(n.get('text','') for n in ui().iter('node'))
assert 'QA original media failures=0' in texts,texts
assert 'QA MATCH INLINE 0' in texts,texts
print('PASS: original fixture moving pixels inline/fullscreen/inline, zero player failures after >40s')
