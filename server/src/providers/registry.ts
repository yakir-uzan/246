import type { Adapter } from './types.ts';

/** The providers the server may ask, in order of preference. Empty until stage 5, when they are connected one by one. */
export const ADAPTERS: readonly Adapter[] = [];

export function licensed(a: Adapter, now: number): boolean {
  if (!a.licence.holder.trim()) return false;
  if (!a.licence.until) return true;
  const end = Date.parse(a.licence.until);
  return Number.isFinite(end) && end >= now;
}
