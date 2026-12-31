"""Read current API 35 playback configurations, excluding historical log lines."""
import re

TRACK = re.compile(r'^\s*AudioPlaybackConfiguration piid:(\d+) .*?type:android\.media\.AudioTrack u/pid:\d+/(\d+) state:(\w+) ', re.M)


def check_track(dump, pid, expected, track=None):
    states = {int(i):s for i,p,s in TRACK.findall(dump) if int(p)==pid}
    active = [i for i,s in states.items() if s=='started']
    if track is None:
        assert len(active)==1, states
        track = active[0]
    assert states.get(track)==expected, (track, expected, states)
    assert active == ([track] if expected=='started' else []), states
    return track
