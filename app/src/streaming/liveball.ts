// Only the public numeric match routes seen in the supplied links.
export function liveballSport(url: string) {
  const match = /^https:\/\/liveball\.(?:to|sx)\/(?:he\/)?(basketball\/)?match\/\d{1,12}\/?$/.exec(url);
  return match ? (match[1] ? 2 : 1) : 0;
}

export function liveballLinks(html: string, host?: 'liveball.sx' | 'liveball.to') {
  const found = new Map<string,string>();
  for (const m of html.matchAll(/<a\s[^>]{0,500}?\bhref\s*=\s*["']([^"']{1,120})["']([^>]{0,500})>([\s\S]{0,4000}?)<\/a>/gi)) {
    const href = m[1]!;
    const url = host && href.startsWith('/') ? 'https://' + host + href : href;
    if (!liveballSport(url) || (host && !url.startsWith('https://' + host + '/'))) continue;
    const label = m[0].split('>',1)[0]?.match(/(?:title|aria-label)=["']([^"']{1,200})["']/i)?.[1];
    found.set(url, (label ?? '') + ' ' + m[3]);
    if (found.size >= 500) break;
  }
  return found;
}

// Provider translations apply only within the matching competition.
export function liveballName(competition: number, slug?: string) {
  if (competition === 151) {
    if (slug === 'central-coast-mariners') return 'Сентрал Кост Маринерс';
    if (slug === 'melbourne-city') return 'Мельбурн Сити';
  }
  if (competition === 649) {
    if (slug === 'al-ettifaq') return 'Аль-Иттифак';
    if (slug === 'al-feiha') return 'Аль-Фейха';
  }
  return undefined;
}
