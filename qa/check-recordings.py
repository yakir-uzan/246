"""Require visible video in every decoded video frame, including held pause frames."""
from pathlib import Path
import subprocess as sp
import numpy as np
def frame(rgb):
    r,g,b = rgb.transpose(2,0,1)
    hi = np.maximum(np.maximum(r,g),b)
    lo = np.minimum(np.minimum(r,g),b)
    return int((((hi-lo>105)&(hi>150)).mean(1)>.22).sum())

def check(path):
    name=path.stem
    full=name=='landscape'
    w,h=(640,320) if full else (320,640)
    pts=sp.check_output(['ffprobe','-v','error','-select_streams','v','-show_entries',
        'frame=best_effort_timestamp_time','-of','csv=p=0',str(path)]).decode()
    times=[float(x.split(',')[0]) for x in pts.splitlines() if x and x[0].isdigit()]
    proc=sp.Popen(['ffmpeg','-loglevel','error','-i',str(path),'-vf',f'scale={w}:{h},setpts=N/(25*TB)',
                   '-vsync','0','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE)
    rows=[]
    while True:
        raw=proc.stdout.read(w*h*3)
        if not raw: break
        rows.append(frame(np.frombuffer(raw,dtype=np.uint8).reshape(h,w,3)))
    assert proc.wait()==0 and len(rows)==len(times) and times, ('invalid clip',name)
    np.savetxt(path.with_suffix('.csv'),np.c_[np.array(times)-times[0],rows],fmt='%.4f,%d',header='relative_pts,strong_rows')
    start,ready,end=map(float,path.with_suffix('.times').read_text().split())
    print(name,len(rows),min(rows),max(rows),times[-1]-times[0])
    if name=='empty':
        assert max(rows)<=w*.2,'unexpected picture in empty case'
        return
    assert times[-1]-times[0]>=end-ready-1,('truncated clip',name)
    assert min(rows)>w*.2,(name,'missing video',rows.index(min(rows)))
    assert min(rows)>h*.45 if full else max(rows)<h*.45,(name,'wrong size')

if __name__=='__main__':
    failed=[]
    for name in ('inline','landscape','returned','backup','empty'):
        try: check(Path('qa-results')/(name+'.mp4'))
        except Exception as e: failed.append((name,repr(e)))
    if failed: raise AssertionError(failed)
