/** The script that joins our buttons to the player of each site. The site's page, its player and its advertisements stay as they are; only its own button bar is hidden, because ours does the same work. */
export type Tick = { k: 'tick'; t: number; d: number; on: boolean; ad: boolean; wait: boolean };
export type Said = Tick | { k: 'error' };
export function heard(data: string): Said | null {
  try { const m = JSON.parse(data) as Said; return m.k === 'tick' || m.k === 'error' ? m : null; } catch { return null; }
}
const SAY = `var say=function(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o))};`;

/** All three sites use the same open player (Video.js): one video element inside .video-js. */
export const SITE_JS = `(function(){if(window.app246)return;${SAY}
// rtl-ok: fills the whole frame on all four sides, over the site's own CSS; no direction involved
var css=document.createElement('style');css.textContent='.video-js .vjs-control-bar,.video-js .vjs-big-play-button{opacity:0!important;pointer-events:none!important}html,body{background:#000!important}.app246-fill{position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;width:100%!important;height:100%!important;max-width:none!important;padding:0!important;margin:0!important;transform:none!important;z-index:2147483000!important}.app246-fill>video{width:100%!important;height:100%!important;object-fit:contain!important}';
var main=function(){return document.querySelector('.video-js video')||document.querySelector('video')};
var box=function(){var v=main();return v&&(v.closest('.video-js')||v.parentElement)};
var ad=function(){var v=main(),b=box();if(!v)return false;if(b&&/vjs-ad-(playing|loading)/.test(b.className))return true;return [].some.call(document.querySelectorAll('video'),function(x){return x!==v&&!x.paused&&!x.ended&&x.readyState>1&&x.clientWidth>120&&x.clientHeight>60})};
var want=false,since=Date.now(),failed=false,rate=1,muted=false;
var play=function(){want=true;var v=main(),b=box();if(!v)return;if(!v.currentSrc||v.currentTime===0){var p=b&&b.querySelector('.vjs-big-play-button');if(p)p.click()}
setTimeout(function(){var v=main();if(want&&v&&v.paused&&!ad()){var r=v.play();r&&r.catch&&r.catch(function(){})}},900)};
window.app246=function(c,x){var v=main();if(!v||ad())return;if(c==='play'){play()}else if(c==='pause'){want=false;v.pause()}else if(c==='seek'){v.currentTime=Math.max(0,Math.min(x,(v.duration||x)-.25))}else if(c==='rate'){rate=x;v.playbackRate=x}else if(c==='mute'){muted=!!x;v.muted=muted}};
var go=setInterval(function(){var v=main(),b=box();if(!v||!b)return;clearInterval(go);document.head.appendChild(css);b.classList.add('app246-fill');for(var e=b.parentElement;e&&e!==document.body;e=e.parentElement){e.style.setProperty('transform','none','important');e.style.setProperty('filter','none','important')}v.setAttribute('playsinline','');play()},250);
setInterval(function(){var v=main(),a=ad();if(v&&v.readyState>1&&!a){if(v.playbackRate!==rate)v.playbackRate=rate;if(v.muted!==muted)v.muted=muted}
var ok=v&&(v.readyState>1||a);if(ok)since=Date.now();if(!failed&&want&&!ok&&Date.now()-since>25000){failed=true;say({k:'error'})}
say({k:'tick',t:v?v.currentTime||0:0,d:v&&isFinite(v.duration)?v.duration||0:0,on:!!v&&!v.paused&&!v.ended,ad:a,wait:!v||(want&&!a&&v.readyState<3&&!v.ended)})},300)})();true;`;

/** YouTube asks an app to introduce itself with its own id as the page address. Used for official live broadcasts only. */
export const ME = 'https://com.uystudio.app246';
export const youtubePage = (id: string) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,#p{margin:0;width:100%;height:100%;background:#000;overflow:hidden;border:0}</style><div id="p"></div>
<script>${SAY}function onYouTubeIframeAPIReady(){new YT.Player('p',{videoId:'${id}',width:'100%',height:'100%',playerVars:{playsinline:1,autoplay:1,rel:0,fs:0,hl:'he',origin:'${ME}'},events:{onReady:function(e){e.target.playVideo()},onError:function(){say({k:'error'})}}})}</script><script src="https://www.youtube.com/iframe_api"></script>`;
