import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { makeApp } from './app.ts';
import { readConfig } from './config.ts';
import { Devices } from './devices.ts';
import { EventLog } from './eventLog.ts';
import { googleOwner } from './google.ts';
import { Engine } from './engine/engine.ts';
import { Registry } from './engine/registry.ts';
import { Scores } from './engine/score.ts';
import { redact } from './event.ts';

const c = readConfig();
mkdirSync(c.dataDir, { recursive: true, mode: 0o700 });
const log = new EventLog(join(c.dataDir, 'log'), c.log), devices = new Devices(join(c.dataDir, 'devices.json'));
const registry = new Registry({ dir: join(import.meta.dirname, 'providers', 'adapters'), file: join(c.dataDir, 'providers.json'), env: process.env, say: (id, what, problem) => console.log(`provider ${id}: ${what}${problem ? `, ${redact(problem)}` : ''}`) });
await registry.refresh();
const scores = new Scores(join(c.dataDir, 'scores.json')), engine = new Engine({ active: () => registry.active(), list: () => registry.list(), scores });
const srv = makeApp({ edgeKey: c.edgeKey, log, devices, verify: googleOwner(c.owners, c.googleAudience), engine });
// Old files go also on days when nobody watches anything.
const tidy = setInterval(() => { try { log.prune(); } catch (e) { console.error('prune failed', e instanceof Error ? e.message : ''); } }, 3_600_000);
// Providers are added, changed and stopped while the server runs.
const watch = setInterval(() => { registry.refresh().catch((e: unknown) => console.error('providers', e instanceof Error ? redact(e.message) : '')); }, 5000);
const keep = () => { try { scores.save(); } catch (e) { console.error('scores were not saved', e instanceof Error ? e.message : ''); } }, saving = setInterval(keep, 30_000);
srv.listen(c.port, '127.0.0.1', () => console.log(`246 server on 127.0.0.1:${c.port}, ${devices.count()} phones, ${engine.providers} providers`));
const stop = () => { clearInterval(tidy); clearInterval(watch); clearInterval(saving); keep(); registry.stop(); srv.close(() => process.exit(0)); srv.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
