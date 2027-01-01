// Android can report a negative offset after the live window moves past a paused frame.
export function resumeStream(player: { currentTime: number; duration: number; play(): void }, live: boolean, pausedByUser: boolean) {
  if (pausedByUser) return;
  if (live && player.currentTime < 0 && Number.isFinite(player.duration) && player.duration > 0)
    try { player.currentTime = Math.max(0, player.duration - 5); } catch { /* Some live windows cannot seek. Still request play. */ }
  player.play();
}
