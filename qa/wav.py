import wave
import numpy as np

with wave.open('qa-results/audio.wav') as f:
    assert f.getsampwidth()==2
    r=f.getframerate()
    samples=np.frombuffer(f.readframes(f.getnframes()),dtype=np.int16).reshape(-1,f.getnchannels())[:,0]
peaks=[]
for i in range(0,len(samples)-r,r):
    x=samples[i:i+r].astype(float)
    peaks.append(int(np.argmax(abs(np.fft.rfft(x)))) if np.sqrt(np.mean(x*x))>100 else 0)
print('Dominant frequency per second',peaks)
cursor=0
for hz,minimum in [(1000,30),(600,10),(1400,5)]:
    hits=[i for i,v in enumerate(peaks) if i>=cursor and abs(v-hz)<5]
    assert len(hits)>=minimum,(hz,hits)
    if hz==1000:
        assert any(b-a>=5 for a,b in zip(hits,hits[1:])), 'no sustained pause in primary tone'
    cursor=hits[-1]+1
