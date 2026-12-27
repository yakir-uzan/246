import { useEffect, useRef } from 'react';

// Use the YouTube iframe API on web. Native playback stays in Player.
type Events = {
  onReady: (e: { target: { playVideo(): void } }) => void;
  onStateChange: (e: { data: number }) => void;
  onError: (e: { data: number }) => void;
};
type API = { Player: new (node: HTMLElement, config: {
  videoId: string; width: string; height: string; playerVars: { autoplay: number; playsinline: number }; events: Events;
}) => { destroy(): void } };
let loading: Promise<API> | undefined;
function load() {
  const w = window as Window & { YT?: API; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  if (!loading) loading = new Promise<API>((resolve, reject) => {
    const previous = w.onYouTubeIframeAPIReady;
    const script = document.createElement('script');
    const finish = () => {
      clearTimeout(timer);
      w.onYouTubeIframeAPIReady = previous;
      if (w.YT?.Player) resolve(w.YT);
      else { loading = undefined; script.remove(); reject(new Error('YouTube unavailable')); }
    };
    const timer = setTimeout(finish, 12000);
    w.onYouTubeIframeAPIReady = () => { finish(); previous?.(); };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = finish;
    document.head.appendChild(script);
  });
  return loading;
}

export function LiveWeb({ id, onError }: { id: string; onError: (gone: boolean) => void }) {
  const host = useRef<HTMLDivElement>(null), failed = useRef(onError);
  failed.current = onError;
  useEffect(() => {
    let stopped = false, player: { destroy(): void } | undefined;
    const fail = (gone: boolean) => { if (!stopped) failed.current(gone); };
    const arm = () => setTimeout(() => fail(false), 20000);
    let timer = arm();
    void load().then(api => {
      if (!host.current || stopped) return;
      const node = document.createElement('div');
      host.current.replaceChildren(node);
      player = new api.Player(node, { videoId: id, width: '100%', height: '100%', playerVars: { autoplay: 1, playsinline: 1 },
        events: {
          onReady: e => { clearTimeout(timer); e.target.playVideo(); },
          onError: e => fail(e.data !== 5),
          onStateChange: e => { clearTimeout(timer); if (e.data === 0) fail(true); else if (e.data === 3) timer = arm(); },
        },
      });
    }).catch(() => fail(false));
    return () => { stopped = true; clearTimeout(timer); player?.destroy(); };
  }, [id]);
  return <div ref={host} style={{ position: 'absolute', inset: 0, background: '#000' }} />;
}
