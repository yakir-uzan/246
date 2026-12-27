/** The pictures an answer will need on the screen, found anywhere inside it. */
export type Found = { teams: Set<number>; faces: Set<number>; /** Competition -> its country. */ leagues: Map<number, number | undefined>; flags: Set<number>; urls: Set<string> };
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown): x is number => typeof x === 'number' && x > 0;

export function found(answer: unknown): Found {
  const out: Found = { teams: new Set(), faces: new Set(), leagues: new Map(), flags: new Set(), urls: new Set() };
  const one = (key: string, x: unknown, leaders: boolean) => {
    if (!isObj(x) || !num(x.id)) return;
    if (key === 'competitors' || key === 'competitor' || key === 'homeCompetitor' || key === 'awayCompetitor') out.teams.add(x.id);
    else if (key === 'athletes' || (key === 'entity' && leaders)) out.faces.add(x.id);
    else if (key === 'entity') out.teams.add(x.id);
    else if (key === 'competitions') out.leagues.set(x.id, num(x.countryId) ? x.countryId : undefined);
  };
  const walk = (x: unknown, leaders: boolean) => {
    if (Array.isArray(x)) { for (const y of x) walk(y, leaders); return; }
    if (!isObj(x)) return;
    for (const [k, v] of Object.entries(x)) {
      if (k === 'athleteId' && num(v)) out.faces.add(v);
      else if ((k === 'nationalityId' || k === 'nationalId') && num(v)) out.flags.add(v);
      else if ((k === 'image' || k === 'heatMap') && typeof v === 'string' && v.startsWith('https://')) out.urls.add(v);
      else if (typeof v === 'object' && v !== null) { for (const y of Array.isArray(v) ? v : [v]) one(k, y, leaders); walk(v, leaders || k === 'athletesStats'); }
    }
  };
  walk(answer, false);
  return out;
}
/** Nothing at all came back. The service sometimes says this about a thing it answered a minute ago. */
export const hollow = (d: unknown): boolean => d === null || d === undefined || (Array.isArray(d) ? d.length === 0 : typeof d === 'object' && Object.keys(d).length === 0);
/** The countries of the competitions named at the top of an answer. */
export function lands(answer: unknown): [number, number][] {
  if (!isObj(answer)) return [];
  const list = Array.isArray(answer.competitions) ? answer.competitions : 'hasStandings' in answer ? [answer] : [];
  return list.flatMap((c: unknown): [number, number][] => (isObj(c) && num(c.id) && num(c.countryId) ? [[c.id, c.countryId]] : []));
}
