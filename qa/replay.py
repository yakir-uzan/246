"""Reproduce the comparison from the three original Actions zip downloads."""
import tempfile,zipfile,hashlib,io,sys,subprocess as sp
from pathlib import Path
import numpy as np
from report import intervals
from probe import frame

def inspect(folder,out):
    def artifact(id):
        return zipfile.ZipFile(folder/f'github-actions-artifact-{id}.zip')
    apk=hashlib.sha256(artifact(18333395978).read('app-release.apk')).hexdigest()
    assert apk=='75d4becce5cdf549da5474481faf5d6846246c90c48c55f90225e1c2bdd936d1'
    for api,id in ((34,18334370266),(35,18332493589)):
        z=artifact(id)
        assert z.read('apk.sha256').decode().split()[0]==apk
        assert hashlib.sha256(z.read('media.sha256')).hexdigest()=='ac2dc9a7e6c59f7d529dc74583743654d9cf07ef5c5822d681f57413555caba7'
        for file in ['inline','landscape','returned','backup']:
            if file+'.csv' in z.namelist():
                rows=np.loadtxt(io.BytesIO(z.read(file+'.csv')),delimiter=',')
                bad=np.where(rows[:,1]==0)[0]
                print(api,file,len(rows),len(bad),intervals(bad))
        if api==34:continue
        # Decode the original MP4 independently. Timestamps come from the saved ffprobe CSV.
        with tempfile.NamedTemporaryFile(suffix='.mp4') as mp4:
            mp4.write(z.read('inline.mp4'))
            mp4.flush()
            proc=sp.run(['ffmpeg','-loglevel','error','-i',mp4.name,'-vf','scale=320:640,setpts=N/(25*TB)',
                     '-vsync','0','-pix_fmt','rgb24','-f','rawvideo','-'],stdout=sp.PIPE,check=True)
        decoded=[frame(a) for a in np.frombuffer(proc.stdout,dtype=np.uint8).reshape(-1,640,320,3)]
        assert np.array_equal(np.flatnonzero(np.array(decoded)==0),bad)
        start,ready,end=map(float,z.read('inline.times').split())
        errors=[float(l.split()[0]) for l in z.read('emulator.log').decode().splitlines() if 'invalid color buffer' in l]
        gfx=np.array([t for t in errors if start<t<end])
        offset=gfx[0]-rows[bad[0],0]
        assert start<=offset<=ready
        matches=[]
        for index in bad:
            pts=rows[index,0]
            target=offset+pts
            near=gfx[np.argmin(np.abs(gfx-target))]
            matches.append([index,pts,target,near,1000*(near-target)])
        assert len(set(m[3] for m in matches))==len(matches)
        np.savetxt(out,matches,delimiter=',',fmt=['%d','%.4f','%.6f','%.6f','%.3f'],
                   header='frame,pts,estimated_host_time,nearest_graphics_error,delta_ms')
        print('offset',offset,'maximum absolute residual ms',max(abs(x[-1]) for x in matches[1:]))

if __name__=='__main__':inspect(Path(sys.argv[1]),Path(sys.argv[2]))
