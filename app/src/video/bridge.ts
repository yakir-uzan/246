/** The script that joins our buttons to the player of each site. The site's page, its player and its advertisements stay as they are; only its own button bar is hidden, because ours does the same work. */
export type Tick = { k: 'tick'; t: number; d: number; on: boolean; ad: boolean; wait: boolean; /** The film or the advertisement may be seen now: it is moving, and from this moment it is heard too. */ pic: boolean };
/** The qualities the site has for this film, and the one that plays. */
export type Quality = { k: 'quality'; list: string[]; at: number };
/** gone: this film will not play here at all, so there is no use in trying it again. */
export type Fault = { k: 'error'; gone?: boolean; /** What YouTube's page knows about the reason. */ why?: string; /** YouTube's own error number. */ code?: number };
/** How YouTube's player stands, about once a second: its documented state, the time, and whether it is muted. */
export type Tube = { k: 'tube'; s: number; t: number; m: boolean };
export type Said = Tick | Quality | Fault | Tube;
export function heard(data: string): Said | null {
  try { const m = JSON.parse(data) as Said; return m.k === 'tick' || m.k === 'error' || (m.k === 'tube' && typeof m.t === 'number') || (m.k === 'quality' && Array.isArray(m.list)) ? m : null; } catch { return null; }
}
const SAY = `var say=function(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o))};`;

/** All three sites use the same open player (Video.js): one video element inside .video-js. */
export const SITE_JS = `(function(){if(window.app246)return;${SAY}
// hid: our picture still covers the page. Until it lifts nothing here may be heard: not the film, not an advertisement, not what the site starts by itself while it is still loading. This stands first, before the site's own code.
var hid=true,loud=false,hushed=[],hush=function(v){if(hid&&!v.muted){loud=true;if(hushed.indexOf(v)<0)hushed.push(v);v.muted=true}};
var start=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){hush(this);return start.apply(this,arguments)};
['play','playing','volumechange'].forEach(function(n){document.addEventListener(n,function(e){if(e.target&&e.target.play)hush(e.target)},true)});
// rtl-ok: fills the whole frame on all four sides, over the site's own CSS; no direction involved
var css=document.createElement('style');css.textContent='.video-js .vjs-control-bar,.video-js .vjs-big-play-button,.video-js .vjs-poster{opacity:0!important;pointer-events:none!important}html,body{background:#000!important}.app246-fill{position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;width:100%!important;height:100%!important;max-width:none!important;padding:0!important;margin:0!important;transform:none!important;z-index:2147483000!important}.app246-fill>video{width:100%!important;height:100%!important;object-fit:contain!important}.app246-wide .app246-fill>video{object-fit:cover!important}';
var main=function(){return document.querySelector('.video-js video')||document.querySelector('video')};
var box=function(){var v=main();return v&&(v.closest('.video-js')||v.parentElement)};
var ad=function(){var v=main(),b=box();if(!v)return false;if(b&&/vjs-ad-(playing|loading)/.test(b.className))return true;return others().length>0};
// The film's qualities: the site's own list of files, or the levels written in its stream. A change keeps the place and does not start the advertisements again.
var qs=[],qAt=0,qFor='',hold=null;
var tellQ=function(){say({k:'quality',list:qs.map(function(q){return q.n}),at:qAt})};
var findQ=function(){var v=main(),b=box(),p=b&&b.player,cs=(p&&p.currentSrc&&p.currentSrc())||v.currentSrc;if(!cs||qFor)return;qFor=cs;
var one=function(){qs=[{n:v.videoHeight?v.videoHeight+'p':'רגילה'}];qAt=0;tellQ()};
var l=(p&&p.currentSources?p.currentSources():[]).filter(function(x){return x.res});
if(l.length>1){l.sort(function(a,b){return a.res-b.res});qs=l.map(function(x){return {n:x.res+'p',u:x.src}});qs.forEach(function(q,i){if(q.u===v.currentSrc)qAt=i});tellQ();return}
if(!/\\.m3u8/.test(cs)){one();return}
fetch(cs).then(function(r){return r.text()}).then(function(t){var a=t.split(/\\r?\\n/),o=[];a.forEach(function(x,i){var w=/BANDWIDTH=(\\d+)/.exec(x),h=/RESOLUTION=\\d+x(\\d+)/.exec(x);if(/^#EXT-X-STREAM-INF/.test(x)&&w&&a[i+1])o.push({w:+w[1],h:h&&+h[1],u:new URL(a[i+1],cs).href})});
if(o.length<2){one();return}o.sort(function(a,b){return a.w-b.w});var names=o.length===3?['נמוכה','בינונית','גבוהה']:o.length===2?['נמוכה','גבוהה']:null;
qs=[{n:'אוטומטית',u:cs}].concat(o.map(function(x,i){return {n:x.h?x.h+'p':names?names[i]:Math.round(x.w/1000)+'k',u:x.u,w:x.w}}));qAt=0;tellQ()}).catch(one)};
var setQ=function(i){var v=main(),q=qs[i],b=box(),k=b&&b.player&&b.player.tech_,h=k&&(k.vhs||k.hls);if(!q||!q.u||i===qAt)return;
if(/^blob:/.test(v.currentSrc)&&h&&h.representations){h.representations().forEach(function(r){r.enabled(!q.w||r.bandwidth===q.w)})}
else{var on=!v.paused;hold=v.currentTime;var back=function(){v.removeEventListener('loadedmetadata',back);v.currentTime=hold;if(on){var r=v.play();r&&r.catch&&r.catch(function(){})}};var there=function(){v.removeEventListener('seeked',there);hold=null};v.addEventListener('loadedmetadata',back);v.addEventListener('seeked',there);v.src=q.u;v.load()}
qAt=i;tellQ()};
// The film has to run for a moment first: one site starts it and only then cuts to an advertisement. An advertisement inside a frame of its own cannot be seen from here, so it is given a moment to appear.
var moved=0,kind=0;var moving=function(a){var run=[].slice.call(document.querySelectorAll('video')).some(function(x){return !x.paused&&x.readyState>2&&x.currentTime>.25&&x.clientWidth>120&&(a||x===main())});
if(a&&run)return true;var k=a?1:run?2:0;if(k!==kind){kind=k;moved=Date.now()}var b=box(),up=b&&/vjs-ad-playing/.test(b.className);return k>0&&Date.now()-moved>(a?(up&&document.querySelectorAll('video').length<2?250:2500):900)};
var want=false,since=Date.now(),failed=false,rate=1,muted=false;
// One site lets the film run on behind its advertisement: only what is seen is heard.
var others=function(){return [].filter.call(document.querySelectorAll('video'),function(x){return x!==main()&&!x.paused&&!x.ended&&x.readyState>1&&x.clientWidth>120&&x.clientHeight>60})};
var quiet=function(){var v=main();return muted||hid||(!!v&&!v.paused&&others().length>0)};
var play=function(){want=true;var v=main(),b=box();if(!v)return;if(!v.currentSrc||v.currentTime===0){var p=b&&b.querySelector('.vjs-big-play-button');if(p)p.click()}
setTimeout(function(){var v=main();if(want&&v&&v.paused&&!ad()){var r=v.play();r&&r.catch&&r.catch(function(){})}},900)};
window.app246=function(c,x){if(c==='wide'){document.documentElement.classList.toggle('app246-wide',!!x);return}var v=main();if(!v||ad())return;if(c==='play'){play()}else if(c==='pause'){want=false;v.pause()}else if(c==='seek'){v.currentTime=Math.max(0,Math.min(x,(v.duration||x)-.25))}else if(c==='rate'){rate=x;v.playbackRate=x}else if(c==='quality'){setQ(x)}else if(c==='mute'){muted=!!x;v.muted=quiet()}};
var go=setInterval(function(){var v=main(),b=box();if(document.readyState!=='complete')since=Date.now();if(!v||!b||(!v.closest('.video-js')&&document.readyState!=='complete'))return;clearInterval(go);document.head.appendChild(css);b.classList.add('app246-fill');for(var e=b.parentElement;e&&e!==document.body;e=e.parentElement){e.style.setProperty('transform','none','important');e.style.setProperty('filter','none','important')}v.setAttribute('playsinline','');if(!v.muted)loud=true;v.muted=quiet();play()},250);
// The picture and the sound begin together. A film that ran silently behind the cover goes back to its beginning first, and only then is it shown and heard.
var rising=false,show=function(){if(!hid)return;hid=false;hushed.forEach(function(x){if(x!==main())x.muted=false});var v=main();if(v)v.muted=quiet();beat()};
var rise=function(a){if(rising)return;rising=true;var v=main();if(a||!v||v.currentTime>4){show();return}var once=function(){v.removeEventListener('seeked',once);show()};v.addEventListener('seeked',once);setTimeout(once,700);v.currentTime=0};
var beat=function(){var v=main(),a=ad(),p=moving(a);if(p&&hid&&want)rise(a);if(v&&!hid&&v.muted!==quiet())v.muted=quiet();
// Our silence passed on to the advertisement: each one gets its sound back, once, when it is seen.
if(!hid&&loud)others().forEach(function(x){if(x.app246!==x.currentSrc){x.app246=x.currentSrc;x.muted=false;if(!x.volume)x.volume=v&&v.volume||1}});
if(v&&v.readyState>1&&!a){if(v.playbackRate!==rate)v.playbackRate=rate;if(!v.paused&&v.currentTime>.2)findQ()}
var ok=v&&(v.readyState>1||a);if(ok)since=Date.now();if(!failed&&want&&!ok&&Date.now()-since>25000){failed=true;say({k:'error'})}
say({k:'tick',pic:!hid,t:hold!==null?hold:v?v.currentTime||0:0,d:v&&isFinite(v.duration)?v.duration||0:0,on:!!v&&!v.paused&&!v.ended,ad:a,wait:!v||(want&&!a&&v.readyState<3&&!v.ended)})};setInterval(beat,300);
// While covered it is looked at more often, so the cover lifts at once.
var soon=setInterval(function(){if(!hid)clearInterval(soon);else if(moving(ad()))beat()},60)})();true;`;

/** YouTube asks an app to introduce itself with its own id as the page address. Used for official live broadcasts only. */
export const ME = 'https://com.uystudio.app246';
export const youtubePage = (id: string) => `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,#p{margin:0;width:100%;height:100%;background:#000;overflow:hidden;border:0}</style><div id="p"></div>
<script>${SAY}var timer,tube,at=-1,bad=function(gone,why,code){clearTimeout(timer);say({k:'error',gone:!!gone,why:why,code:code})},arm=function(why){clearTimeout(timer);timer=setTimeout(function(){
// Waiting while nobody looks is not a failure: the count begins again when the page is seen.
if(typeof document!=='undefined'&&document.hidden){arm(why);return}bad(false,why)},20000)};arm('NO_START');
var tell=function(){try{var t=tube.getCurrentTime();say({k:'tube',s:at,t:typeof t==='number'?t:0,m:!!tube.isMuted()})}catch(e){}};
function onYouTubeIframeAPIReady(){new YT.Player('p',{videoId:'${id}',width:'100%',height:'100%',playerVars:{playsinline:1,autoplay:1,rel:0,fs:0,hl:'he',origin:'${ME}'},events:{onReady:function(e){clearTimeout(timer);tube=e.target;tube.playVideo();if(tube.getCurrentTime)setInterval(tell,1000)},onStateChange:function(e){clearTimeout(timer);at=e.data;if(e.data===0)bad(true,'STREAM_ENDED');else if(e.data===3)arm('BUFFERING_TIMEOUT')},onError:function(e){bad(e.data!==5,undefined,e.data)}}})}</script><script src="https://www.youtube.com/iframe_api"></script>`;
