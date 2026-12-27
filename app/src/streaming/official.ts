import type { Game } from '../api/types';

export type OfficialSource = { name: string; label: string; url: string; note: string };

/** Official provider pages, not claims that the current video is playing or available in every territory.
 * Competition IDs verified from the app's game data. Keep links to the broadcasters' own sites;
 * never extract a protected video or work around login, subscription or region restrictions. */
export function officialSource(g: Pick<Game, 'id' | 'sportId' | 'competitionId' | 'statusGroup' | 'startTime'>): OfficialSource | undefined {
  if (g.sportId !== 1 || g.statusGroup !== 3) return;
  // This specific derby was announced as a live video for Hibs Global
  // subscribers. The official viewing guide leaves login/region checks intact.
  if (g.competitionId === 61 && g.id === 4741573 && Date.parse(g.startTime) === Date.parse('2026-12-27T12:00:00Z')) return {
    name: 'Hibs TV', label: 'אפשרויות צפייה רשמיות ב־Hibs TV',
    url: 'https://www.hibernianfc.co.uk/news/2026/december/23/how-to-watch--hearts--a-/',
    note: 'המועדון הודיע על שידור למנויי Hibs Global מחוץ לבריטניה; אין הטמעה ישירה מאומתת.',
  };
  // The league awarded Belgian domestic media rights to DAZN. Its service
  // controls entitlement and regional availability; this is not a direct feed.
  // https://www.proleague.be/nieuws/pro-league-wijst-mediarechten-toe-aan-dazn
  if (g.competitionId === 98) return {
    name: 'DAZN', label: 'בדיקת זמינות אצל DAZN',
    url: 'https://www.dazn.com/',
    note: 'משדר רשמי בבלגיה; לא אומת שידור זמין בישראל. ייתכן שנדרש מנוי.',
  };
  if (g.competitionId === 475) return {
    name: 'AIS PLAY', label: 'בדיקת זמינות אצל AIS PLAY',
    url: 'https://www.ais.th/en/consumers/entertainment/sport/thai-league-1',
    note: 'מידע רשמי מהמשדר בתאילנד; לא אומתה זמינות בישראל.',
  };
  // A-Leagues international distribution: YouTube in territories without a separate license.
  // https://aleagues.com.au/more/where-to-watch-aleagues-overseas/
  if (g.competitionId === 151) return {
    name: 'A-Leagues', label: 'YouTube הרשמי של הליגה',
    url: 'https://www.youtube.com/channel/UCzRogd_oK3bzKvAW-4aLuPQ/streams',
    note: 'ערוץ השידורים של הליגה; זמינות תלויה במדינה.',
  };
  // BRI Super League: Vidio's official competition schedule.
  // https://www.vidio.com/blog/bri-super-league-2026-27-pekan-ke-17/
  if (g.competitionId === 5431) {
    // The schedule linked this specific fixture to Indosiar. Do not reuse the channel as an exact fixture for other games.
    const exact = g.id === 4808640 && Date.parse(g.startTime) === Date.parse('2026-12-27T08:30:00Z');
    return { name: 'Vidio', label: exact ? 'פתיחת Indosiar ב־Vidio' : 'לוח השידורים של Vidio',
      url: exact ? 'https://www.vidio.com/live/205' : 'https://www.vidio.com/schedule/sports/football/354473-liga-1',
      note: 'המשדר הרשמי; ייתכנו מנוי והגבלת אזור.' };
  }
}
