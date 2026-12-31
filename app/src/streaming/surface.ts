// A visible player is enough to hand control to the provider. It isn't proof of playback.
export const watchSurface = `(function(){
  if(window.surfaceWatch246)return;
  window.surfaceWatch246=true;
  var timer=setInterval(function(){
    var nodes=document.querySelectorAll('video,iframe,.vjs-big-play-button,.jw-display-icon-container,.plyr__control--overlaid,.fp-play,button[aria-label="Play" i],button[aria-label="Play video" i],button[aria-label="ניגון"]');
    for(var i=0;i<nodes.length;i++){
      var el=nodes[i],r=el.getBoundingClientRect(),style=window.getComputedStyle(el);
      if(el.hidden||style.visibility==='hidden'||style.display==='none'||style.opacity==='0'||r.bottom<=0||r.right<=0||r.top>=window.innerHeight||r.left>=window.innerWidth)continue;
      var media=el.tagName==='VIDEO'||el.tagName==='IFRAME';
      if(r.width<(media?150:20)||r.height<(media?80:20))continue;
      if(el.tagName==='IFRAME'&&(!el.src||el.src==='about:blank'))continue;
      clearInterval(timer);
      window.ReactNativeWebView.postMessage('surface');
      return;
    }
  },200);
})();true;`;
