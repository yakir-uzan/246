const five = 'https://fivebet777.tv/';
const keys: Record<string,string> = {
  s1:'sport-1', s2:'sport-2', s3:'sport-3', s4:'sport-4', s5:'sport-5',
  g5:'sport-5-gold', p5:'sport5-plus', l5:'sport5-live', st:'sport5-star',
  on:'one-sport1', o2:'one-sport2',
};
export function channelSources(id: string) {
  const list: {url:string; channel:string}[] = [];
  if (Object.hasOwn(keys,id)) list.push({url:five,channel:keys[id]!});
  const channel = id === 'm5' ? 'sport-5-max' : id === 'on' ? 'One-1' : id === 'o2' ? 'one-2' : '';
  if (channel) for (const url of ['https://1nextbet7.tv/', 'https://hamalsport.tv/']) list.push({url,channel});
  return list;
}

// Select only the provider's exact channel tile, never the default programme.
export function selectChannel(url:string, channel:string, observe:string) {
  if (!/^[a-zA-Z0-9-]+$/.test(channel)) throw Error('Invalid channel');
  return `(function(){
    if(location.href.split('#')[0]!==${JSON.stringify(url)}) return;
    var tile=document.querySelector('div.single-channel[data-channel="true"][data-stream="${channel}"]');
    if(!tile){window.ReactNativeWebView.postMessage('media-error');return}
    if(window.__selected246)return;
    window.__selected246=true;
    var old=document.querySelector('video'), source=old&&old.currentSrc;
    var frames=[].slice.call(document.querySelectorAll('iframe')).map(function(x){return [x,x.getAttribute('src')]});
    function start(){if(window.__matchView)return; ${observe}}
    if(old) old.addEventListener('loadstart',start,{once:true});
    tile.click();
    // A provider can reuse the same opaque embedded player when its station
    // changes; the outer DOM and media URL need not change. After the exact
    // click, reveal that surface, but never say a picture is playing.
    if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage('selected');
    var timer=setInterval(function(){
      var video=document.querySelector('video');
      var changedFrame=[].some.call(document.querySelectorAll('iframe'),function(f){return !frames.some(function(old){return old[0]===f&&old[1]===f.getAttribute('src')})});
      if(window.__matchView||changedFrame||video&&(video!==old||video.currentSrc!==source)){
        clearInterval(timer);start()
      }
    },250)
  })();true;`;
}

// Fail over immediately within a round, then back off before repeating the list.
export function retryDelay(count: number, round: number) {
  return count > 0 ? Math.min(60000, 5000 * 2 ** Math.min(round, 4)) : null;
}
