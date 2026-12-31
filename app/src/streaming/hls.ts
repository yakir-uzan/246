// Fixed origins and numeric event paths only. Never persist segment URLs or tokens.
export const datedFeed = (url: string) =>
  /^https:\/\/cdn\.neuronmatrixz1\.xyz\/v\/\d{18}\/index\.css$/.test(url);

export function allowedFeed(page: string, url: string) {
  if (page === 'fivebet777.tv') return datedFeed(url) || /^https:\/\/tetz\.kalimajuju09\.lol\/stream\/\d{1,16}\.m3u8$/.test(url);
  return ['1nextbet7.tv','nextbet7.tv','hamalsport.tv'].includes(page)
    && /^https:\/\/offf\.1anonsports\.online\/x\/\d{1,16}\.m3u8$/.test(url);
}

// Accept only live transport-stream playlists with local, relative segment names.
export function livePlaylist(text: string, url = '') {
  const lines = text.trim().split(/\r?\n/);
  if (lines[0] !== '#EXTM3U' || !lines.some(l => /^#EXT-X-TARGETDURATION:[1-9]\d*$/.test(l))) return false;
  let count = 0, pending = false;
  for (const line of lines.slice(1)) {
    if (!line) continue;
    if (/^#EXTINF:\d+(?:\.\d+)?,/.test(line)) {
      if (pending || !(parseFloat(line.slice(8)) > 0)) return false;
      pending = true;
    } else if (line.startsWith('#')) {
      if (/ENDLIST|URI\s*=|#EXT-X-(?:KEY|STREAM-INF|PLAYLIST-TYPE:VOD)/i.test(line)) return false;
    } else {
      const local = /^[\w-]+\.(?:jpeg|ts)(?:\?[^\s#]+)?$/.test(line);
      const dated = datedFeed(url) && /^\d{4}(?:\/\d{2}){5}-\d{5}\.jpeg$/.test(line);
      if (!pending || !(local || dated)) return false;
      pending = false;
      count++;
    }
  }
  return count > 0 && !pending;
}
