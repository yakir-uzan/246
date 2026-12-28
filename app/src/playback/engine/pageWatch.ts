import { ME } from '../../video/bridge.ts';

/** How the film inside a page stands. */
export type PageLook = { at: number; on: boolean; wait: boolean; /** The film has a real picture size. */ pic: boolean; muted: boolean };

/**
 * Looks at the biggest film of the page once a second and tells how it stands. It only reads: it presses nothing, hides
 * nothing and changes nothing. A film inside another site's frame cannot always be read, and then nothing is told.
 */
export const WATCH_JS = `(function(){if(window.watch246)return;window.watch246=1;setInterval(function(){
var best=null,most=0;[].forEach.call(document.querySelectorAll('video'),function(v){var r=v.getBoundingClientRect(),a=r.width*r.height;if(a>most){most=a;best=v}});
if(!best||!window.ReactNativeWebView)return;
window.ReactNativeWebView.postMessage(JSON.stringify({k:'page',at:best.currentTime||0,on:!best.paused&&!best.ended,wait:!best.paused&&best.readyState<3,pic:best.videoWidth>0&&best.readyState>=2,muted:!!best.muted}))
},1000)})();true;`;

/** The page's words are not trusted: only plain numbers and yes or no are taken from them. */
export function readLook(data: string): PageLook | null {
  try {
    const m = JSON.parse(data) as Record<string, unknown>;
    return m?.k === 'page' && typeof m.at === 'number' && Number.isFinite(m.at) ? { at: m.at, on: m.on === true, wait: m.wait === true, pic: m.pic === true, muted: m.muted === true } : null;
  } catch { return null; }
}
const quoted = (u: string) => u.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** A player made for embedding expects to stand inside a page; this is that page. */
export const framePage = (url: string) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,iframe{margin:0;width:100%;height:100%;background:#000;overflow:hidden;border:0;display:block}</style><iframe src="${quoted(url)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen></iframe>`;

const hostOf = (u: string) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.hostname.replace(/^www\./, '') : null; } catch { return null; } };
/** May the page move to this address? Frames inside it are its own; the page itself stays on its site. */
export function mayGo(source: { url: string; frame: boolean }, to: string, top: boolean): boolean {
  if (to.startsWith('about:')) return true;
  const h = hostOf(to), home = hostOf(source.url);
  if (!h) return false;
  if (!top) return true;
  return source.frame ? `${to}/`.startsWith(`${ME}/`) : !!home && (h === home || h.endsWith(`.${home}`));
}
