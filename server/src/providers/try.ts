/**
 * The tool of whoever writes a provider. Run in server/:
 *   node src/providers/try.ts list                                       what is registered, and what is on
 *   node src/providers/try.ts check <id>                                 does it load, and does it keep the contract
 *   node src/providers/try.ts find <id> "<home>" "<away>" <start> [sport]  a real search for one match, through the real engine
 *   node src/providers/try.ts on <id> [order]  |  off <id>                the switch of the running server; it takes effect within seconds
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { redact } from '../event.ts';
import { Engine } from '../engine/engine.ts';
import { context, load, readSwitches, Registry, setSwitch } from '../engine/registry.ts';
import { badLicence } from '../engine/rules.ts';
import { Scores } from '../engine/score.ts';

const DIR = join(import.meta.dirname, 'adapters'), [cmd, id = '', ...rest] = process.argv.slice(2), env = process.env;
const file = () => { if (!env.DATA_DIR) throw new Error('DATA_DIR is not set'); return join(env.DATA_DIR, 'providers.json'); };
/** Things that go around the engine. Not a wall against a hostile file, only a net under an honest mistake. */
export const around = (code: string): string[] => ([[/(?<![.\w])fetch\s*\(/, 'use call.fetch and not fetch'], [/from\s+['"](node:|https?:|undici|axios|child_process|fs|net|http)/, 'no modules of the system or of the network'], [/process\.env/, 'use ctx.setting and not process.env'], [/\bimport\s*\(|\beval\s*\(|new Function/, 'no code that is loaded while running'], [/console\.\w+\s*\(/, 'use call.log and not console']] as [RegExp, string][]).filter(([r]) => r.test(code)).map(([, t]) => t);

async function provider() {
  const f = join(DIR, `${id}.ts`);
  if (!/^[a-z][a-z0-9-]{0,30}$/.test(id) || !existsSync(f)) throw new Error(`there is no adapters/${id}.ts`);
  const bad = around(readFileSync(f, 'utf8'));
  if (bad.length) throw new Error(bad.join('; '));
  return load(f, id, '1', context(id, env, Date.now));
}
async function main(): Promise<void> {
  if (cmd === 'list') {
    const r = new Registry({ dir: DIR, file: env.DATA_DIR ? file() : '/nowhere/providers.json', env });
    await r.refresh(); console.table(r.list()); r.stop();
  } else if (cmd === 'check') {
    const p = await provider(), l = badLicence(p.manifest.licence, Date.now());
    console.log(`${p.manifest.name} ${p.manifest.version}: ${l ? `will not be asked, ${l}` : 'keeps the contract'}`); if (l) process.exitCode = 1; p.close?.();
  } else if (cmd === 'find') {
    const [home, away, at, sport = 'football'] = rest, start = Date.parse(at ?? '');
    if (!home || !away || !Number.isFinite(start)) throw new Error('find <id> "<home>" "<away>" <start, as 2026-12-31T20:00:00Z> [sport]');
    const p = await provider(), e = new Engine({ active: () => (badLicence(p.manifest.licence, Date.now()) ? [] : [{ id, rev: '1', provider: p, order: 1 }]), scores: new Scores() });
    const r = await e.find({ id: '1', home: [home], away: [away], start, sport, state: 'live' });
    // Addresses may carry a key: only the site is shown.
    console.log(redact(JSON.stringify(r, (k, v: unknown) => (k === 'headers' ? '[hidden]' : v), 2))); p.close?.();
  } else if (cmd === 'on') { const p = await provider(); p.close?.(); setSwitch(file(), id, { enabled: true, ...(rest[0] ? { order: Number(rest[0]) || 100 } : {}) }); console.log(`${id} is on`); }
  else if (cmd === 'off') { if (!readSwitches(file())[id]) throw new Error(`${id} was never on`); setSwitch(file(), id, { enabled: false }); console.log(`${id} is off`); }
  else throw new Error('list | check <id> | find <id> ... | on <id> [order] | off <id>');
}
if (process.argv[1] === import.meta.filename) await main().catch((e: unknown) => { console.error(redact(e instanceof Error ? e.message : String(e))); process.exitCode = 1; });
