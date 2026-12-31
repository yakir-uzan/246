import numpy as np
from wav import tone, verify
from audio_state import check_track


def reject(fn,*args):
    try:
        fn(*args)
    except AssertionError:
        return
    raise AssertionError('negative control passed')


t = np.arange(48000)/48000
def sine(hz, rms=68.4):
    return np.rint(1500 + rms*np.sqrt(2)*np.sin(2*np.pi*hz*t)).astype('<i2')


for hz in (600,1000,1400):
    assert tone(sine(hz)) == hz
    assert tone(sine(hz, 7)) == 0
for data in (np.zeros_like(t), np.ones_like(t)*500, sine(1100), sine(1000)+sine(900),
             np.random.default_rng(246).normal(0, 100, len(t))):
    assert tone(data)==0
ok = [1000]*77+[600]*20+[1400]*13
assert verify(ok)=={1000:77,600:20,1400:13}
reject(verify,ok[::-1])
reject(verify,ok[:-9])
reject(verify,[0]*120)

def row(state, pid=42, track=8):
    return f'  AudioPlaybackConfiguration piid:{track} deviceId:2 type:android.media.AudioTrack u/pid:10125/{pid} state:{state} attr:media\n'


other=row('started',43,9)
track=check_track(other+row('started'),42,'started')
assert check_track(other+row('paused'),42,'paused',track)==8
assert check_track(row('started'),42,'started',track)==8
for dump in (other, 'history '+row('paused'), row('started'), row('paused',42,9),
             row('paused')+row('started',42,10)):
    reject(check_track,dump,42,'paused',track)
reject(check_track,row('paused'),42,'started',track)
print('PASS tone and AudioTrack positive/negative controls')
