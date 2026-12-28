import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Context, MakeProvider, Provider } from '../providers/contract.ts';
import { badLicence, badProvider } from './rules.ts';

/**
 * The providers the server knows: every file in adapters/ is registered by its name, and works only once it is switched
 * on. Files and switches are looked at again and again, so a provider is added, changed or stopped while the server runs.
 * A new version that does not load leaves the one that works in its place.
 */
export type Switch = { enabled: boolean; /** Between equal marks, the lower one goes first. */ order: number };
export type Loaded = { id: string; /** Changes with every new version of the file. */ rev: string; provider: Provider; order: number };
export type Listed = { id: string; state: 'on' | 'off' | 'broken' | 'unlicensed'; order: number; name?: string; version?: string; problem?: string; until?: string };
const FILE = /^([a-z][a-z0-9-]{0,30})\.ts$/;

export function readSwitches(path: string): Record<string, Switch> {
  if (!existsSync(path)) return {};
  const o = JSON.parse(readFileSync(path, 'utf8')) as unknown, out: Record<string, Switch> = {};
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('providers.json is not an object');
  for (const [k, v] of Object.entries(o as Record<string, Partial<Switch>>)) out[k] = { enabled: v?.enabled === true, order: typeof v?.order === 'number' && Number.isFinite(v.order) ? v.order : 100 };
  return out;
}
export function setSwitch(path: string, id: string, to: Partial<Switch>): void {
  const all = readSwitches(path);
  all[id] = { enabled: false, order: 100, ...all[id], ...to };
  writeFileSync(`${path}.new`, `${JSON.stringify(all, null, 2)}\n`, { mode: 0o600 }); renameSync(`${path}.new`, path);
}
/** PROVIDER_MY_TV_API_KEY for the setting API_KEY of "my-tv". One provider cannot ask for the settings of another. */
export const context = (id: string, env: NodeJS.ProcessEnv, now: () => number): Context => ({ now, setting: (n) => (/^[A-Z][A-Z0-9_]*$/.test(n) ? env[`PROVIDER_${id.toUpperCase().replace(/-/g, '_')}_${n}`]?.trim() || undefined : undefined) });
export async function load(file: string, id: string, rev: string, ctx: Context): Promise<Provider> {
  const m = (await import(`${pathToFileURL(file).href}?v=${encodeURIComponent(rev)}`)) as { default?: MakeProvider };
  if (typeof m.default !== 'function') throw new Error('the file must export by default a function that makes the provider');
  const p = m.default(ctx), bad = badProvider(p, id);
  if (bad) throw new Error(bad);
  return p;
}

export class Registry {
  private dir: string; private file: string; private env: NodeJS.ProcessEnv; private now: () => number; private say: (id: string, what: string, problem?: string) => void;
  private on = new Map<string, Loaded>(); private tried = new Map<string, { rev: string; problem?: string }>(); private known: string[] = []; private switches: Record<string, Switch> = {}; private busy: Promise<void> | undefined;
  constructor(o: { dir: string; file: string; env?: NodeJS.ProcessEnv; now?: () => number; say?: (id: string, what: string, problem?: string) => void }) { this.dir = o.dir; this.file = o.file; this.env = o.env ?? {}; this.now = o.now ?? Date.now; this.say = o.say ?? (() => {}); }
  refresh(): Promise<void> { return (this.busy ??= this.look().finally(() => { this.busy = undefined; })); }
  private async look(): Promise<void> {
    // A file cut in the middle of writing: the switches stay as they were until it can be read again.
    try { this.switches = readSwitches(this.file); this.tried.delete('providers.json'); } catch (e) {
      if (!this.tried.has('providers.json')) { this.tried.set('providers.json', { rev: '' }); this.say('providers.json', 'cannot be read', e instanceof Error ? e.message : ''); }
    }
    this.known = existsSync(this.dir) ? readdirSync(this.dir).flatMap((n) => FILE.exec(n)?.[1] ?? []).sort() : [];
    for (const id of [...this.on.keys()]) if (!this.known.includes(id) || !this.switches[id]?.enabled) { this.close(id); this.tried.delete(id); this.say(id, 'switched off'); }
    for (const id of this.known) {
      const s = this.switches[id];
      // Until it is switched on, the code of a provider is not even read in.
      if (!s?.enabled) { this.tried.delete(id); continue; }
      const file = join(this.dir, `${id}.ts`), st = statSync(file, { throwIfNoEntry: false }), was = this.on.get(id);
      if (was) was.order = s.order;
      if (!st) continue;
      const rev = `${Math.round(st.mtimeMs)}-${st.size}`;
      if (this.tried.get(id)?.rev === rev) continue;
      try {
        const provider = await load(file, id, rev, context(id, this.env, this.now));
        this.close(id);
        this.on.set(id, { id, rev, provider, order: s.order }); this.tried.set(id, { rev });
        this.say(id, `loaded version ${provider.manifest.version}`);
      } catch (e) {
        const problem = e instanceof Error ? e.message : 'unknown';
        this.tried.set(id, { rev, problem }); this.say(id, was ? 'the new version does not load, the previous one goes on' : 'does not load', problem);
      }
    }
  }
  private close(id: string): void { const p = this.on.get(id)?.provider; this.on.delete(id); try { p?.close?.(); } catch { /* it is gone either way */ } }
  /** Those that may be asked now. */
  active(): Loaded[] { return [...this.on.values()].filter((l) => !badLicence(l.provider.manifest.licence, this.now())); }
  list(): Listed[] {
    return this.known.map((id): Listed => {
      const l = this.on.get(id), m = l?.provider.manifest, order = this.switches[id]?.order ?? 100, problem = this.tried.get(id)?.problem, lic = m && badLicence(m.licence, this.now());
      const state = !this.switches[id]?.enabled ? 'off' : !l ? 'broken' : lic ? 'unlicensed' : 'on';
      return { id, state, order, ...(m ? { name: m.name, version: m.version } : {}), ...(m?.licence.until ? { until: m.licence.until } : {}), ...(lic || problem ? { problem: lic || problem } : {}) };
    });
  }
  stop(): void { for (const id of [...this.on.keys()]) this.close(id); }
}
