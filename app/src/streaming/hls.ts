// Fixed origins and numeric event paths only. Never persist segment URLs or tokens.
export function allowedFeed(page: string, url: string) {
  if (page === 'fivebet777.tv') return /^https:\/\/tetz\.kalimajuju09\.lol\/stream\/\d{1,16}\.m3u8$/.test(url);
  return ['1nextbet7.tv','nextbet7.tv','hamalsport.tv'].includes(page)
    && /^https:\/\/offf\.1anonsports\.online\/x\/\d{1,16}\.m3u8$/.test(url);
}

// Accept only live transport-stream playlists with local, relative segment names.
export function livePlaylist(text: string) {
  const lines = text.trim().split(/\r?\n/);
  if (lines[0] !== '#EXTM3U' || !lines.some(l => /^#EXT-X-TARGETDURATION:\d+$/.test(l))) return false;
  let count = 0, pending = false;
  for (const line of lines.slice(1)) {
    if (!line) continue;
    if (/^#EXTINF:\d+(?:\.\d+)?,/.test(line)) {
      if (pending) return false;
      pending = true;
    } else if (line.startsWith('#')) {
      if (/ENDLIST|URI\s*=|#EXT-X-(?:KEY|STREAM-INF|PLAYLIST-TYPE:VOD)/i.test(line)) return false;
    } else {
      if (!pending || !/^[\w-]+\.(?:jpeg|ts)(?:\?[^\s#]+)?$/.test(line)) return false;
      pending = false;
      count++;
    }
  }
  return count > 0 && !pending;
}
