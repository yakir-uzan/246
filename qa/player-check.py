from recording import record
from audio_state import check_track
import subprocess as sp, time, re, os, xml.etree.ElementTree as ET
from PIL import Image
import numpy as np
from io import BytesIO
def adb(*args): return sp.check_output(['adb',*args],timeout=40)
def ui():
    adb('shell','uiautomator','dump','/sdcard/qa.xml')
    return ET.fromstring(adb('shell','cat','/sdcard/qa.xml'))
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
def capture(tag):
    start=time.monotonic()
    data=adb('exec-out','screencap','-p')
    print('capture',tag,start,time.monotonic(),flush=True)
    with open('qa-results/'+tag+'.png','wb') as out:
        out.write(data)
    return data

def failure_evidence(tag):
    # Observe recovery without allowing later frames to replace the failed sample.
    for n in range(6):
        capture(f'{tag}-after-{n}')
        time.sleep(.16)
    for service in ('media.codec','media_session','SurfaceFlinger','audio'):
        with open(f'qa-results/{tag}-{service}.txt','wb') as out:
            sp.run(['adb','shell','dumpsys',service],stdout=out,timeout=12)

def screenshot(tag,full=False):
    data=capture(tag)
    im=Image.open(BytesIO(data)).convert('RGB')
    a=np.array(im)
    # Actual fixture is saturated cyan/magenta/green bars, unlike the black UI.
    rgb=a.astype('int16'); sat=rgb.max(2)-rgb.min(2)
    mask=(sat>105)&(rgb.max(2)>150)
    rows=mask.mean(1)
    strong=np.where(rows>.22)[0]
    if len(strong)<=im.width*.20:
        try:
            failure_evidence(tag)
        except Exception as exc:
            print('Failure diagnostic unavailable',repr(exc),flush=True)
    assert len(strong)>im.width*.20,('missing rendered video',tag,len(strong),im.size)
    extent=(strong[-1]-strong[0])/im.height
    if full: assert extent>.45,('not fullscreen',extent)
    else: assert extent<.45,('expanded before requested',extent)
    mid=int(np.median(strong)); half=int(im.width*.18)
    return a[mid-half:mid+half]

def change(a,b):
    assert a.shape==b.shape, (a.shape,b.shape)
    return np.mean(np.abs(a.astype('int16')-b.astype('int16')))

def moving(tag,full=False,samples=1,delay=4):
    # Retain every original endpoint comparison and require motion between samples.
    prev=screenshot(tag+'-0',full)
    for i in range(samples):
        initial=prev
        for n in range(1,2*delay+1):
            time.sleep(.5)
            key=f'{tag}-{i+1}' if n==2*delay else f'{tag}-{i}-mid-{n}'
            current=screenshot(key,full)
            assert change(prev,current)>1, ('frozen video',key)
            prev=current
        assert change(initial,prev)>1, ('frozen interval',tag,i)

def session(tag):
    # Follow the same process and ExoPlayer even if the system log buffer rolls over.
    assert int(adb('shell','pidof','com.uystudio.app246.qa').strip())==pid
    assert monitor.poll() is None,'ExoPlayer log stream stopped'
    with open('qa-results/player-events.txt',errors='replace') as events:
        log=events.read()
    layers=adb('shell','dumpsys','SurfaceFlinger','--list').decode(errors='replace')
    with open('qa-results/session-'+tag+'.txt','w') as out:
        out.write(log+'\n'+layers)
    ids=re.findall(r'ExoPlayerImpl: Init (\w+)',log)
    assert len(ids)==1 and 'ExoPlayerImpl: Release' not in log,log
    print('ExoPlayer',tag,ids[0],flush=True)
    return ids[0]

def wait_label(label,timeout=30):
    end=time.monotonic()+timeout
    while time.monotonic()<end:
        try:
            pos=label_center(ui(),label)
            if pos: return pos
        except (ET.ParseError,sp.CalledProcessError):
            pass
        time.sleep(.5)
    raise AssertionError(('missing control',label))

def press(label):
    adb('shell','input','tap',*map(str,wait_label(label)))

def control(label):
    # Discover the hit target from the actual accessible view, then reveal and tap
    # together so an expensive UI dump cannot consume the visibility timeout.
    for i in range(3):
        time.sleep(4)
        x,y=wait_label('הצגת הכפתורים',10)
        adb('shell','input','tap',str(x),str(y))
        time.sleep(.15)
        target=label_center(dump_ui('controls-'+label+str(i)),label)
        if target:
            time.sleep(4)
            x,y=wait_label('הצגת הכפתורים',10)
            X,Y=target
            adb('shell',f'input tap {x} {y}; sleep .2; input tap {X} {Y}')
            return
    raise AssertionError(('control not found',label))

def launch(case):
    pkg='com.uystudio.app246.qa'
    adb('shell','am','force-stop',pkg)
    adb('shell','am','start','-W','-n',pkg+'/.MainActivity')
    press('QA '+case+' '+os.environ['APK_SHA'][:12])
    if case!='empty': press('שידור חי')

def requests():
    with open('qa-results/http.log') as f:
        return re.findall(r'GET /([a-z]+(?:[0-9]+\.ts|\.m3u8)) HTTP/\S+" 200',f.read())

def audio(tag, expected, track=None):
    dump=adb('shell','dumpsys','audio').decode(errors='replace')
    now=time.monotonic()
    with open('qa-results/track-'+tag+'.txt','w') as out:
        out.write(f'{now=} {pid=} {expected=}\n'+dump)
    current=check_track(dump,pid,expected,track)
    print('AudioTrack',tag,now,pid,current,expected,flush=True)
    return current

print('Testing',os.environ['GITHUB_SHA'])
launch('stable')
pid=int(adb('shell','pidof','com.uystudio.app246.qa').strip())
with open('qa-results/player-events.txt','wb') as events:
    monitor=sp.Popen(['adb','logcat',f'--pid={pid}','-s','ExoPlayerImpl:I'],stdout=events)
time.sleep(8)
with record('inline'):
    moving('inline')
    track=audio('playing','started')
    original=session('inline')
    control('השהיה')
    wait_label('ניגון')
    paused=screenshot('paused')
    audio('paused','paused',track)
    since=time.monotonic()
    for i in range(1,4):
        time.sleep(max(0,since+3*i-time.monotonic()))
        audio('paused-'+str(i),'paused',track)
        assert change(paused,screenshot('paused-'+str(i)))<.5,'paused image changed'
    assert change(paused,screenshot('still'))<.5, 'pause did not hold'
    press('ניגון')
    time.sleep(.5)
    moving('resume-early',delay=4)
    audio('resumed','started',track)
    assert session('resumed')==original
    moving('resumed',samples=3)
    audio('resume-held','started',track)
control('הגדלה למסך מלא')
time.sleep(4)
assert wait_label('סגירת השידור')[1] < Image.open(BytesIO(adb('exec-out','screencap','-p'))).height * .18, 'player did not move to top'
for accel in ('9.8:0:0','-9.8:0:0'):
    adb('emu','sensor','set','acceleration',accel)
    time.sleep(6)
    im=Image.open(BytesIO(adb('exec-out','screencap','-p')))
    if im.width>im.height: break
else: raise AssertionError('fullscreen did not rotate')
with record('landscape'):
    moving('full',True)
adb('shell','input','keyevent','4')
adb('emu','sensor','set','acceleration','0:9.8:0')
time.sleep(6)
with record('returned'):
    moving('returned',samples=6,delay=5)
assert session('returned')==original
monitor.terminate()
monitor.wait(timeout=5)
history=requests()
assert history.count('live.m3u8')==1 and history.count('live0.ts')==1,history
assert all(n.startswith('live') for n in history),history
print('PASS stable, pause, fullscreen, back and 30 seconds of motion without reload')
launch('audio')
start=time.monotonic()
while 'backup.m3u8' not in requests():
    assert time.monotonic()-start<45,requests()
    time.sleep(.5)
history=requests()
assert history.index('audio0.ts')<history.index('backup.m3u8'),history
assert time.monotonic()-start>=18,'premature fallback'
time.sleep(7)
with record('backup'):
    moving('backup',delay=6)
print('PASS audio-only source followed by moving backup')
launch('empty')
wait_label('לא נמצא שידור למשחק')
with record('empty'):
    before=requests()
    time.sleep(5)
    capture('empty')
    tree=dump_ui('empty')
    assert label_center(tree,'לא נמצא שידור למשחק')
    assert not any('שידור חי' in (n.get('text','')+n.get('content-desc','')) for n in tree.iter('node'))
    assert requests()==before
print('PASS no source, no play affordance')
