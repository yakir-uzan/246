"""Join device PixelCopy observations and host captures with explicit time uncertainty."""
from pathlib import Path
from collections import Counter
import re, json
import numpy as np
from PIL import Image
from probe import frame

def intervals(values):
    return dict(Counter(int(b-a) for a,b in zip(values, values[1:])))

def summarize(out):
    log=(out/'test.log').read_text()
    clocks=[tuple(map(float,x.split()[2:])) for x in log.splitlines() if x.startswith('clock observed ')]
    lo,boot,hi=min(clocks,key=lambda x:x[2]-x[0])
    offset=(lo+hi)/2-boot
    uncertainty=(hi-lo)/2+.011
    dump=(out/'observed-read.txt').read_text()
    copies=[]
    for line in dump.splitlines():
        match=re.search(r'SurfaceRead\s*:\s*sample (\d+) (\d+) (\d+) (\d+) ([\d.]+) (true|false) (\d+)',line)
        if match:
            a,b,status,rows,alpha,shown,view=match.groups()
            copies.append((int(a)/1000+offset,int(b)/1000+offset,int(status),int(rows),float(alpha),shown,view))
    with (out/'surface.csv').open('w') as dest:
        print('start,end,status,rows,alpha,shown,view',file=dest)
        for row in copies: print(*row,sep=',',file=dest)
    gfx=[float(l.split()[0]) for l in (out/'emulator.log').read_text().splitlines() if 'invalid color buffer' in l]
    result={'clock_uncertainty_s':uncertainty,'captures':{},'recordings':{}}
    missing=[]
    for line in log.splitlines():
        if not line.startswith('capture '): continue
        _,tag,a,b,*_=line.split()
        a,b=float(a),float(b)
        rows=frame(np.asarray(Image.open(out/(tag+'.png')).convert('RGB')))
        item={'rows':rows,'graphics_errors':sum(a<=g<=b for g in gfx)}
        if tag.startswith('observed-'):
            matches=[c for c in copies if a-uncertainty<=c[1] and c[0]<=b+uncertainty]
            item['overlapping_reads']=matches
            if not matches: missing.append(tag)
        result['captures'][tag]=item
    for name in ('app','native','observed'):
        path=out/(name+'.csv')
        if not path.exists(): continue
        rows=np.loadtxt(path,delimiter=',',ndmin=2)[:,1]
        bad=np.where(rows<=64)[0].tolist()
        result['recordings'][name]={'frames':len(rows),'bad':bad,'gap_histogram':intervals(bad)}
    tags=[x for x in result['captures'] if x.startswith('observed-')]
    assert tags,'missing instrumented captures'
    start,end=[float(next(l for l in log.splitlines() if l.startswith('capture '+tag+' ')).split()[k])
               for tag,k in [(tags[0],2),(tags[-1],3)]]
    active=[c for c in copies if start<=c[0]<=end]
    invalid=[c for c in active if c[2]!=0 or c[3]<=32 or c[4]!=1 or c[5]!='true']
    result.update(samples=len(active),invalid=invalid,unpaired=missing)
    (out/'comparison.json').write_text(json.dumps(result,indent=2))
    print(result['recordings'],'surface samples',len(active),'invalid',len(invalid),'unpaired',missing)
    assert len(result['recordings'])==3 and len(active)>=30 and not invalid
    assert len({x[-1] for x in active})==1,'surface replaced'
    assert all(any(t.startswith('observed-'+phase) and t not in missing for t in tags)
               for phase in ['playing','paused-visible','paused-hidden','paused-restored','resumed'])
    assert all(x['overlapping_reads'] for k,x in result['captures'].items()
               if k.startswith('observed-') and x['rows']<=64),'black capture has no paired sample'

if __name__=='__main__':summarize(Path('qa-results'))
