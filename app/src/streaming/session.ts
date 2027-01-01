import type { EventLink } from './events';

export type Viewing = { source: EventLink; tried: string[]; attempt: number };
export const watch = (source: EventLink): Viewing => ({ source, tried: [], attempt: 0 });

export function advance(current: Viewing, options: EventLink[], permanent: boolean): Viewing | null {
  if (!permanent && current.attempt === 0) return { ...current, attempt: 1 };
  const tried = [...current.tried, current.source.url];
  const source = options.find(o => !tried.includes(o.url));
  return source ? { source, tried, attempt: 0 } : null;
}

// Only the selected event can become the top-level document. Keep provider frames isolated.
export function navigation(event: string, url: string, top = true) {
  if (!top) return url === 'about:blank' || url.startsWith('https://');
  return url === event || url.startsWith(event + '#');
}

// Opaque embedded pages can play in a native fullscreen surface without
// reporting frames. Never advance from such a surface on a missing signal.
export function providerSignal(message: string, visible: boolean, confirmed: boolean) {
  switch (message) {
    case 'selected': case 'surface': case 'tap': return 'surface';
    case 'playing': case 'playing-muted': return 'picture';
    case 'media-error': return 'failure';
    case 'stalled': return !visible || confirmed ? 'failure' : 'ignore';
    default: return 'ignore';
  }
}

// The provider owns the page and the media. Only request play on a visible video,
// never extract a stream, click links, dismiss overlays or inspect other frames.
export const observePlayer = `(function(){
  if(window.__matchView)return;
  window.__matchView=true;
  if(window.__selected246&&document.documentElement){
    document.documentElement.style.touchAction='pan-x pinch-zoom';
  }
  var target=null,started=false,requested=false,previous=-1,stall=0,surface=false;
  function send(status){window.ReactNativeWebView.postMessage(status)}
  function find(){
    var best=null,area=0,items=document.querySelectorAll('video');
    for(var i=0;i<items.length;i++){
      var v=items[i],r=v.getBoundingClientRect();
      if(r.width<150||r.height<80||v.ended||v.hidden)continue;
      if(r.width*r.height>area){best=v;area=r.width*r.height}
    }
    return best
  }
  function play(v){
    function rejected(error){
      if(v!==target||started||!v.paused)return;
      if(error&&error.name==='NotAllowedError'&&!v.muted){
        v.muted=true;
        v.controls=true;
        play(v);
      }else send('tap');
    }
    try{var result=v.play();if(result)result.catch(rejected)}catch(error){rejected(error)}
  }
  window.control246=function(paused,muted,fill){
    if(!target)return;
    // Preserve the provider’s fullscreen button when it uses native controls.
    target.muted=muted;
    target.style.objectFit=fill?'cover':'contain';
    if(paused&&!target.paused)target.pause();
    if(!paused&&target.paused)play(target);
  };
  // Channel pages can move the same player after selection, rotation or fullscreen.
  function centerChannel(el){
    if(!window.__selected246||document.hidden||document.fullscreenElement||document.webkitFullscreenElement)return;
    var r=el.getBoundingClientRect();
    if(Math.abs(r.top+(r.height-window.innerHeight)/2)>3){
      el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    }
  }
  function poll(){
    var v=find();
    if(!v){
      // A cross-origin embedded player is opaque to the parent document. Show
      // its own surface without claiming that a video frame has rendered.
      if(!surface||window.__selected246){
        var frames=document.querySelectorAll('iframe');
        for(var i=0;i<frames.length;i++){
          var f=frames[i],r=f.getBoundingClientRect();
          if(!f.hidden&&r.width>=150&&r.height>=80){
            centerChannel(f);
            if(!surface){surface=true;send('surface')}
            break;
          }
        }
      }
      // Native fullscreen can detach the inline video; lack of a DOM node
      // does not prove that playback stopped. Resume polling on return.
      stall=0;
      return
    }
    centerChannel(v);
    if(target!==v){
      target=v;started=false;previous=-1;stall=0;requested=false;
      if(!window.__selected246)v.scrollIntoView({block:'center',inline:'nearest'});
    }
    if(v.error){clearInterval(timer);send('media-error');return}
    if(!v.paused)requested=true;
    if(!requested&&v.paused&&(v.currentSrc||v.src||v.srcObject)){
      requested=true;
      v.playsInline=true;
      play(v);
    }
    if(v.paused||document.hidden||document.fullscreenElement||document.webkitFullscreenElement||v.seeking){stall=0;return}
    if(v.readyState>=2&&v.videoWidth>0&&v.videoHeight>0&&previous>=0&&v.currentTime>previous){
      if(!started)send(v.muted?'playing-muted':'playing');
      started=true;stall=0;
    }else if(++stall===40){
      // An unconfirmed channel stays visible during a slow start. Keep its alignment alive.
      if(!window.__selected246||started)clearInterval(timer);
      send('stalled');
    }
    previous=v.currentTime
  }
  var timer=setInterval(poll,500);poll()
})();true;`;
