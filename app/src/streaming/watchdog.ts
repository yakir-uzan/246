// Count only continuous foreground playback time. Backgrounding, user pause,
// and OS suspension are not media failures.
export type PlaybackSample = {
  now: number;
  time: number;
  active: boolean;
  paused: boolean;
  rendered: boolean;
  error: boolean;
};
export function playbackWatchdog() {
  let previous: PlaybackSample | undefined;
  let waiting = 0, stagnant = 0;
  return (sample: PlaybackSample): boolean => {
    const before = previous;
    previous = sample;
    if (!sample.active || sample.paused) {
      waiting = stagnant = 0;
      return false;
    }
    if (sample.error) return true;
    if (!before || !before.active || before.paused ||
        sample.now < before.now || sample.now - before.now > 2000) {
      waiting = stagnant = 0;
      return false;
    }
    const elapsed = sample.now - before.now;
    if (!sample.rendered) {
      waiting += elapsed;
      return waiting >= 25_000;
    }
    waiting = 0;
    // Once a real frame is rendered, advancing playback resets the stall timer.
    if (!before.rendered || sample.time !== before.time) stagnant = 0;
    else stagnant += elapsed;
    return stagnant >= 20_000;
  };
}
