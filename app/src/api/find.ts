import type { SearchAnswer } from './types';
import { joined } from '../lib/joined';
import { read } from './read';

const once = (q: string, n: number) => read<SearchAnswer>('search', `query=${encodeURIComponent(q)}&filter=all&t=${Date.now()}${n}`);
/** About one answer in ten comes without its main results, and the service then keeps it for a day. So: always fresh, and always two. */
export async function find(q: string): Promise<SearchAnswer> {
  const got = (await Promise.allSettled([once(q, 1), once(q, 2)])).flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!got[0]) throw new Error('search');
  return joined(got[0], got[1] ?? {});
}
