"""QEMU WAV covers rendered samples only. Pause timing is checked via Android AudioTrack."""
import wave
from pathlib import Path
import numpy as np

EXPECTED = ((1000, 30), (600, 10), (1400, 5))


def tone(block):
    # One second of 16-bit PCM gives 1 Hz bins. Reject DC, weak signals and broadband noise.
    x = block.astype(float) - block.mean()
    rms = np.sqrt(np.mean(x*x))
    if rms <= 10:
        return 0
    power = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
    total = power.sum()
    for hz, _ in EXPECTED:
        if power[hz-5:hz+6].sum() > .70 * total:
            return hz
    return 0


def verify(peaks):
    cursor = 0
    counts = {}
    for hz, minimum in EXPECTED:
        hits = [i for i,v in enumerate(peaks) if i >= cursor and v == hz]
        assert len(hits) >= minimum, (hz, hits, peaks)
        counts[hz] = len(hits)
        cursor = hits[-1]+1
    return counts


def analyze(path):
    with wave.open(str(path)) as f:
        assert f.getsampwidth() == 2 and f.getframerate() >= 8000
        r = f.getframerate()
        peaks = [tone(np.frombuffer(f.readframes(r),dtype='<i2')[::f.getnchannels()])
                 for _ in range(f.getnframes()//r)]
    print('Identified tones per second', peaks)
    return verify(peaks)


if __name__ == '__main__':
    counts = analyze('qa-results/audio.wav')
    print('Verified tone seconds', counts)
    Path('qa-results/tones.txt').write_text(str(counts)+'\n')
