const five = 'https://fivebet777.tv/';
const keys: Record<string,string> = {
  s1:'sport-1', s2:'sport-2', s3:'sport-3', s4:'sport-4', s5:'sport-5',
  g5:'sport-5-gold', p5:'sport5-plus', l5:'sport5-live', st:'sport5-star',
  on:'one-sport1', // FiveBet's ONE 2 tile has shown Sport 5. Use the two other providers.
};
export function channelSources(id: string) {
  const list: {url:string; channel:string}[] = [];
  if (Object.hasOwn(keys,id)) list.push({url:five,channel:keys[id]!});
  const channel = id === 'm5' ? 'sport-5-max' : id === 'on' ? 'One-1' : id === 'o2' ? 'one-2' : '';
  if (channel) for (const url of ['https://1nextbet7.tv/', 'https://hamalsport.tv/']) list.push({url,channel});
  return list;
}

// Providers replace the document address with history.pushState after accepting a station.
export function stationPage(url: string, channel?: string) {
  if (!channel || !/^[a-zA-Z0-9-]+$/.test(channel)) return;
  if (url === five) return url + 'canli-izle/' + channel;
  if (url === 'https://1nextbet7.tv/' || url === 'https://hamalsport.tv/') return url + 'kanal-izle/' + channel;
}

export function channelEntry(url: string, channel?: string) {
  return url === five && channel === 'sport-5' ? stationPage(url, channel)! : url;
}

// Select only the provider's exact channel tile, never the default programme.
export function selectChannel(url:string, channel:string, observe:string) {
  if (!/^[a-zA-Z0-9-]+$/.test(channel)) throw Error('Invalid channel');
  return `(function(){
    var page=location.href.split('#')[0];
    var direct=page===${JSON.stringify(stationPage(url,channel) ?? '')};
    if(!direct&&page!==${JSON.stringify(url)})return;
    var tile=document.querySelector('div.single-channel[data-channel="true"][data-stream="${channel}"]');
    if(!tile&&document.readyState!=="complete")return;
    if(!tile){window.ReactNativeWebView.postMessage('media-error');return}
    if(window.__selected246)return;
    if(direct&&tile.classList.contains('active')){
      window.__selected246=true;
      (function(){${observe}})();
      return;
    }
    if(document.readyState==="loading")return;
    window.__selected246=true;
    var old=document.querySelector('video'), source=old&&old.currentSrc;
    var frames=[].slice.call(document.querySelectorAll('iframe')).map(function(x){return [x,x.getAttribute('src')]});
    tile.click();
    if(document.readyState==='interactive'&&tile.classList&&!tile.classList.contains('active')){
      window.__selected246=false;
      return;
    }
    var timer=setInterval(function(){
      if(!tile.classList.contains('active'))return;
      var video=document.querySelector('video');
      var changedFrame=[].some.call(document.querySelectorAll('iframe'),function(f){
        var r=f.getBoundingClientRect(),src=f.getAttribute('src');
        return src&&src!=='about:blank'&&r.width>=150&&r.height>=120&&!frames.some(function(old){return old[0]===f&&old[1]===src})
      });
      var station=${JSON.stringify(stationPage(url,channel) ?? '')};
      var here=location.href.split('#')[0];
      if(station&&here!==station&&here!==${JSON.stringify(url)})return;
      var accepted=station&&here===station;
      if(accepted||changedFrame||video&&video.currentSrc&&(video!==old||video.currentSrc!==source)){
        clearInterval(timer);
        ${observe}
      }
    },250)
  })();true;`;
}

// Fail over immediately within a round, then back off before repeating the list.
export function retryDelay(count: number, round: number) {
  return count > 0 ? Math.min(60000, 5000 * 2 ** Math.min(round, 4)) : null;
}

// Android WebView may report the sender's origin without the document path.
export function channelMessage(url: string, channel: string, sender: string) {
  const station = stationPage(url,channel);
  if (!station) return false;
  const page = sender.split('#')[0];
  return page === url.slice(0,-1) || page === url || page === station;
}

// Only offer a station explicitly listed for this live game and configured in the player.
export function listedChannel<T extends {id:string}>(live: boolean, listed: readonly T[]) {
  return live ? listed.find(c => channelSources(c.id).length > 0) : undefined;
}
