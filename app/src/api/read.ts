import { load } from './client';
import { inHebrew } from './words';

/** One answer of the service that is not in the main list of questions. */
export async function read<A>(path: string, query: string): Promise<A> {
  const text = await (await load(`https://webws.365scores.com/web/${path}/?appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&userCountryId=6&${query}`)).text();
  return (text ? JSON.parse(inHebrew(text)) : {}) as A;
}
