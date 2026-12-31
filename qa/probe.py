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

def launch(case, instrumented=False):
    pkg='com.uystudio.app246.qa'
    adb('shell','am','force-stop',pkg)
    if instrumented:
        adb('shell','am','instrument','qa.surface/.SurfaceObserver')
    else:
        adb('shell','am','start','-W','-n',pkg+'/.MainActivity')
    press('QA '+case+' '+os.environ['APK_SHA'][:12])
    if case!='empty': press('שידור חי')

from pathlib import Path
import traceback
out=Path('qa-results')
errors=[]

def require(ok, reason):
    if not ok:
        print('FAIL',reason)
        errors.append(reason)

def frame(a):
    rgb=a.astype('int16')
    high=rgb.max(2)
    rows=((high-rgb.min(2)>105)&(high>150)).mean(1)>.22
    return int(rows.sum())

def audio(tag,paused):
    global track
    text=adb('shell','dumpsys','audio').decode(errors='replace')
    (out/(tag+'.txt')).write_text(text)
    if case=='native':
        # MediaPlayer registers a MediaPlayer configuration, not the app's AudioTrack.
        m=re.findall(r'^\s*AudioPlaybackConfiguration piid:(\d+) .*?type:android\.media\.MediaPlayer u/pid:\d+/'+str(pid)+r' state:(\w+)',text,re.M)
        if track is None and len(m)==1: track=m[0][0]
        require(m==[(track,'paused' if paused else 'started')],(tag,'MediaPlayer',m))
        return
    try:
        track=check_track(text,pid,'paused' if paused else 'started',track)
    except AssertionError as e:
        require(False,(tag,'AudioTrack',str(e)))

def copy_log():
    # Preserve timestamps and scope the cursor to this process, independent of recording phases.
    return adb('logcat','-d',f'--pid={pid}','-v','monotonic','-s','CaptureProbe:I').decode(errors='replace')

def sample(phase,count,paused=False,shade=False):
    tag=case+'-'+phase
    audio(tag,paused)
    (out/(tag+'-layers.txt')).write_bytes(adb('shell','dumpsys','SurfaceFlinger','--list'))
    prev=None
    for i in range(count):
        name=tag+'-'+str(i)
        start=time.monotonic()
        data=adb('exec-out','screencap','-p')
        end=time.monotonic()
        (out/(name+'.png')).write_bytes(data)
        a=np.array(Image.open(BytesIO(data)).convert('RGB'))
        rows=frame(a)
        print('capture',name,start,end,rows)
        timings.append((name,start,end))
        require(a.shape[1]*.20<rows<a.shape[0]*.45,(name,'missing or incorrectly sized video',rows))
        crop=a[top:top+height].astype('int16')
        if prev is not None:
            delta=np.abs(crop-prev).mean()
            require(delta<.5 if paused else delta>1,(name,'frame delta',delta))
        prev=crop
        if case=='native':
            before=copy_log()
            key('C')
            time.sleep(.3)
            after=copy_log()
            events=after[len(before):] if after.startswith(before) else ''
            copies=re.findall(r'copy=(\d+) rows=(\d+) playing=(\w+) alpha=(\d+) position=(\d+)',events)
            print('PixelCopy',name,time.monotonic(),copies[-1:])
            require(len(copies)==1 and copies[-1][0]=='0' and int(copies[-1][1])>64 and
                    copies[-1][2]==str(not paused).lower() and int(copies[-1][3])==(89 if shade else 0),
                    (name,'direct surface read',copies[-1:]))
        time.sleep(.55)
    audio(tag+'-end',paused)

def key(k): adb('shell','input','keyevent','KEYCODE_'+k)

def overlay(visible):
    if case=='native':
        key('O')
    else:
        label='הצגת הכפתורים' if visible else 'הסתרת הכפתורים'
        wait_label(label)
        adb('shell','input','tap','62',str(top+height//2))
        wait_label('הסתרת הכפתורים' if visible else 'הצגת הכפתורים')
    time.sleep(.5)

def analyze(path):
    # SurfaceFlinger can hold the last recorded frame throughout a pause. Use PTS, not FPS.
    pts=sp.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries',
        'frame=best_effort_timestamp_time','-of','csv=p=0',str(path)]).decode()
    times=[float(x.split(',')[0]) for x in pts.splitlines() if x and x[0].isdigit()]
    proc=sp.Popen(['ffmpeg','-loglevel','error','-i',str(path),'-vf','scale=320:640,setpts=N/(25*TB)',
                   '-vsync','0','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE)
    rows=[]
    while True:
        raw=proc.stdout.read(320*640*3)
        if not raw: break
        rows.append(frame(np.frombuffer(raw,dtype=np.uint8).reshape(640,320,3)))
    assert proc.wait()==0 and len(rows)==len(times) and times, 'invalid recording'
    require(min(rows)>64 and max(rows)<288,(case,'missing picture in recording',min(rows),max(rows)))
    np.savetxt(path.with_suffix('.csv'),np.c_[np.array(times)-times[0],rows],fmt='%.4f,%d',header='relative_pts,strong_rows')
    # Bounds include recorder startup uncertainty. Do not equate the two clocks exactly.
    for name,start,end in timings:
        lo,hi=start-ready,end-launched
        a=max(0,np.searchsorted(times,lo+times[0],side='right')-1)
        b=max(a+1,np.searchsorted(times,hi+times[0],side='right'))
        span=rows[a:b]
        print('record range',name,round(lo,3),round(hi,3),min(span),max(span))
        require(min(span)>64 and max(span)<288,(name,'recording missing video',min(span),max(span)))
    require(times[-1]-times[0]>=timings[-1][1]-ready-1,'recording truncated')

def run():
    global pid,track,top,height,launched,ready,timings
    timings=[]
    track=None
    for i in range(3):
        a=time.monotonic()
        boot=float(adb('shell','cat','/proc/uptime').split()[0])
        print('clock',case,a,boot,time.monotonic(),flush=True)
    pkg='qa.capture' if case=='native' else 'com.uystudio.app246.qa'
    offset=(out/'http.log').stat().st_size
    if case=='native':
        adb('shell','am','start','-W','-n',pkg+'/.Probe')
    else:
        launch('stable', case=='observed')
    time.sleep(8)
    pid=int(adb('shell','pidof',pkg).strip())
    height=180
    top=230 if case=='native' else wait_label('הצגת הכפתורים')[1]-height//2
    sample('before-record',3)
    timings=[]
    path=out/(case+'.mp4')
    remote='/sdcard/'+case+'.mp4'
    launched=time.monotonic()
    proc=sp.Popen(['adb','shell','echo $$ > /data/local/tmp/capture.pid; exec screenrecord --time-limit 160 '+remote])
    try:
        time.sleep(1.5)
        ready=time.monotonic()
        print('recorder start bounds',case,launched,ready)
        require(proc.poll() is None,'screenrecord unavailable')
        sample('playing',7)
        if case=='native':
            key('P')
            key('O')
        else:
            control('השהיה')
            wait_label('ניגון')
        time.sleep(.7)
        pause_start=time.monotonic()
        sample('paused-visible',5,True,True)
        overlay(False)
        sample('paused-hidden',5,True)
        overlay(True)
        sample('paused-restored',4,True,True)
        require(time.monotonic()-pause_start>=9,'pause too short')
        def still(name):
            return np.asarray(Image.open(out/(case+'-'+name+'.png')).convert('RGB'))[top:top+height].astype('int16')
        require(np.abs(still('paused-visible-0')-still('paused-restored-3')).mean()<.5,'pause frame changed')
        audio(case+'-pause-end',True)
        if case=='native':
            key('O')
            key('P')
        else:
            press('ניגון')
        time.sleep(.8)
        sample('resumed',16)
        print('completed pause and resume',case)
    finally:
        if proc.poll() is None:
            adb('shell','kill -INT $(cat /data/local/tmp/capture.pid)')
        proc.wait(timeout=15)
        adb('pull',remote,str(path))
    analyze(path)
    sample('after-record',3)
    if case in ('app','observed'):
        history=(out/'http.log').read_bytes()[offset:].decode()
        require(history.count('GET /live.m3u8 ')==1 and history.count('GET /live0.ts ')==1
                and 'GET /backup' not in history,'source restarted or changed')
        log=adb('logcat','-d',f'--pid={pid}','-s','ExoPlayerImpl:I').decode(errors='replace')
        (out/(case+'-player.txt')).write_text(log)
        require(log.count('ExoPlayerImpl: Init ')==1 and 'ExoPlayerImpl: Release' not in log,
                'expected one uninterrupted player')

if __name__=='__main__':
    for case in ['app','native','observed']:
        print('CASE',case,flush=True)
        try:
            run()
        except Exception:
            traceback.print_exc()
            errors.append(case+' incomplete')
        finally:
            (out/(case+'-read.txt')).write_bytes(adb('logcat','-d','-s','SurfaceRead:I','CaptureProbe:I'))
            adb('shell','am','force-stop','qa.capture' if case=='native' else 'com.uystudio.app246.qa')
    print('Strict capture result',errors)
    if errors: raise SystemExit(1)
