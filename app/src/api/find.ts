import { load } from './client';
import type { SearchAnswer } from './types';
import { joined } from '../lib/joined';
import { inHebrew } from './words';

const once = async (q: string, n: number): Promise<SearchAnswer> => {
  const text = await (await load(`https://webws.365scores.com/web/search/?appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&userCountryId=6&query=${encodeURIComponent(q)}&filter=all&t=${Date.now()}${n}`)).text();
  return text ? (JSON.parse(inHebrew(text)) as SearchAnswer) : {};
};
/** About one answer in ten comes without its main results, and the service then keeps it for a day. So: always fresh, and always two. */
export async function find(q: string): Promise<SearchAnswer> {
  const got = (await Promise.allSettled([once(q, 1), once(q, 2)])).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!got[0]) throw new Error('search');
  return joined(got[0], got[1] ?? {});
}
