import type { Pick } from '../store/picks';

/** What the search offers before a word is typed. */
export type Kind = 'team' | 'league' | 'player';
export type Found = Pick & { kind: Kind };
const t = (id: number, name: string, color: string, sport = 1): Found => ({ kind: 'team', id, name, sport, color });
const l = (id: number, name: string, sport = 1): Found => ({ kind: 'league', id, name, sport });
const p = (id: number, name: string, sport = 1): Found => ({ kind: 'player', id, name, sport });
export const POPULAR: { title: string; items: Found[] }[] = [
  { title: 'הקבוצות הפופולריות ביותר', items: [t(132, 'ברצלונה', '#282E60'), t(5034, 'ישראל', '#FFFFFF'), t(131, 'ריאל מדריד', '#FFFFFF'), t(562, 'מכבי חיפה', '#009900'), t(566, 'מכבי תל אביב', '#FFEE05'), t(110, "מנצ'סטר סיטי", '#ABD1F5')] },
  { title: 'הליגות הפופולריות ביותר', items: [l(42, 'ליגת העל'), l(7, 'פרמייר ליג'), l(572, 'ליגת האלופות'), l(103, 'NBA', 2), l(573, 'הליגה האירופית'), l(11, 'לה ליגה')] },
  { title: 'השחקנים הפופולריים ביותר', items: [p(817, 'כריסטיאנו רונאלדו'), p(874, 'ליונל מסי'), p(64366, 'דני אבדיה', 2), p(39820, 'קיליאן אמבפה'), p(53358, "לברון ג'יימס", 2), p(53625, 'סטפן קרי', 2)] },
];
