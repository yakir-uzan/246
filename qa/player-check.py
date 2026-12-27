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
    clickable=[n for n in nodes if n.get('clickable')=='true']
    candidates=clickable or nodes
    bounds={n.get('bounds') for n in candidates}
    assert len(bounds)==1,(label,len(nodes),bounds)
    x,y,X,Y=map(int,re.findall(r'\d+',bounds.pop()))
    adb('shell','input','tap',str((x+X)//2),str((y+Y)//2))
def dump_ui(tag):
    tree=ui()
    open('qa-results/'+tag+'.xml','wb').write(ET.tostring(tree))
    print(tag,[(n.get('text'),n.get('content-desc'),n.get('bounds')) for n in tree.iter('node') if n.get('text') or n.get('content-desc')],flush=True)
    return tree
def label_center(tree,label):
    nodes=[n for n in tree.iter('node') if n.get('content-desc')==label or n.get('text')==label]
    nodes=[n for n in nodes if n.get('clickable')=='true'] or nodes
    bounds={n.get('bounds') for n in nodes}
    if len(bounds)!=1: return None
    x,y,X,Y=map(int,re.findall(r'\d+',bounds.pop()))
    return ((x+X)//2,(y+Y)//2)
def inline(tree): return any(n.get('text','').startswith('QA MATCH INLINE') for n in tree.iter('node'))
def capture_audio_state(tag):
    try:
        data=sp.check_output(['pactl','list','short','sink-inputs'],timeout=10)
        print(tag,'Pulse sink inputs:',data.decode(),flush=True)
        open('qa-results/'+tag+'-sink-inputs.txt','wb').write(data)
    except Exception as e: print('Pulse diagnostics',repr(e),flush=True)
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
print(adb('shell','am','start','-W','-n','com.uystudio.app246/.MainActivity').decode(),flush=True)
for attempt in range(12):
    try: tap('QA PLAY'); break
    except Exception as exc:
        print('launch retry',attempt,repr(exc),flush=True)
        try:
            open('qa-results/launch-%02d.png'%attempt,'wb').write(adb('exec-out','screencap','-p'))
            xml=adb('shell','cat','/sdcard/qa.xml')
            open('qa-results/launch-%02d.xml'%attempt,'wb').write(xml)
            print('UI:', ' '.join(n.get('text','')+' '+n.get('content-desc','') for n in ET.fromstring(xml).iter('node'))[:1200],flush=True)
        except Exception as diag: print('diagnostics error',repr(diag),flush=True)
        time.sleep(3)
else: raise RuntimeError('QA fixture never became accessible')
time.sleep(8)
a=screenshot('inline-start')
time.sleep(6)
b=screenshot('inline-progress');diff(a,b)
capture_audio_state('inline')
# Wait until controls actually hide, then learn exact button bounds from a visible UI.
# A slower UI dump may outlast the 3.2s overlay; replay the verified reveal+button tap
# as a single adb command after confirming overlay has hidden again.
for attempt in range(3):
    time.sleep(4)
    before=dump_ui('controls-hidden-%d'%attempt)
    assert inline(before), 'player changed size before user requested fullscreen'
    reveal_at=label_center(before,'הצגת הכפתורים')
    assert reveal_at is not None, 'missing hidden-controls overlay'
    adb('shell','input','tap',*map(str,reveal_at))
    time.sleep(.15)
    controls=dump_ui('controls-visible-%d'%attempt)
    grow=label_center(controls,'הגדלה למסך מלא')
    if not grow:
        print('fullscreen control not visible yet; retry',flush=True)
        continue
    # Do not tap stale hidden controls. Re-show controls and immediately click the known button.
    time.sleep(4)
    hidden=dump_ui('before-fullscreen-%d'%attempt)
    assert inline(hidden), 'unexpected transition before click'
    assert label_center(hidden,'הצגת הכפתורים') is not None, 'hidden overlay not available'
    x,y=reveal_at;gx,gy=grow
    print('Revealing at',reveal_at,'then immediately tapping confirmed grow button at',grow,flush=True)
    adb('shell',f'input tap {x} {y}; sleep .20; input tap {gx} {gy}')
    time.sleep(.4)
    after=dump_ui('after-fullscreen-%d'%attempt)
    if not inline(after):
        print('PASS: user fullscreen action removed match header',flush=True)
        break
else: raise AssertionError('fullscreen tap never changed actual app size state')
# Rotate only after app mode is verified. Try physical x-axis sensor in both directions.
for accel in ('9.8:0:0','-9.8:0:0'):
    print(adb('emu','sensor','set','acceleration',accel).decode(),flush=True)
    print(adb('emu','sensor','get','acceleration').decode(),flush=True)
    time.sleep(6)
    im=Image.open(BytesIO(adb('exec-out','screencap','-p')))
    if im.width>im.height: break
else: raise AssertionError('app full mode verified but physical landscape did not rotate')
c=screenshot('fullscreen-start',True)
capture_audio_state('fullscreen')
time.sleep(6);d=screenshot('fullscreen-progress',True);diff(c,d)
# Back shrinks the player and must retain the current source.
adb('shell','input','keyevent','4')
adb('emu','sensor','set','acceleration','0:9.8:0')
time.sleep(5);assert inline(dump_ui('after-back')),'back did not restore inline mode'
e=screenshot('inline-return')
time.sleep(12);f=screenshot('inline-stable');diff(e,f)
texts=' '.join(n.get('text','') for n in ui().iter('node'))
assert 'QA original media failures=0' in texts,texts
assert 'QA MATCH INLINE 0' in texts,texts
print('PASS: original fixture moving pixels inline/fullscreen/inline, zero player failures after >40s')
