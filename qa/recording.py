from contextlib import contextmanager
from pathlib import Path
import subprocess as sp
import time

@contextmanager
def record(name):
    # Separate clips avoid Android screenrecord's fixed orientation across rotation.
    path=Path('qa-results')/(name+'.mp4')
    remote='/sdcard/'+path.name
    start=time.monotonic()
    proc=sp.Popen(['adb','shell','echo $$ > /data/local/tmp/record.pid; exec screenrecord --time-limit 165 '+remote])
    try:
        time.sleep(1.5)
        assert proc.poll() is None,'recorder did not start'
        ready=time.monotonic()
        print('record',name,start,ready,flush=True)
        yield
    finally:
        end=time.monotonic()
        if proc.poll() is None:
            sp.run(['adb','shell','kill -INT $(cat /data/local/tmp/record.pid)'],check=True,timeout=10)
        proc.wait(timeout=18)
        sp.run(['adb','pull',remote,str(path)],check=True,timeout=45)
        path.with_suffix('.times').write_text(f'{start} {ready} {end}\n')
