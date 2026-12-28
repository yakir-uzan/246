import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { makeApp } from './app.ts';
import { readConfig } from './config.ts';
import { Devices } from './devices.ts';
import { EventLog } from './eventLog.ts';
import { googleOwner } from './google.ts';
import { ADAPTERS } from './providers/registry.ts';

const c = readConfig();
mkdirSync(c.dataDir, { recursive: true, mode: 0o700 });
const log = new EventLog(join(c.dataDir, 'log'), c.log), devices = new Devices(join(c.dataDir, 'devices.json'));
const srv = makeApp({ edgeKey: c.edgeKey, log, devices, verify: googleOwner(c.owners, c.googleAudience), adapters: ADAPTERS });
// Old files go also on days when nobody watches anything.
const tidy = setInterval(() => { try { log.prune(); } catch (e) { console.error('prune failed', e instanceof Error ? e.message : ''); } }, 3_600_000);
srv.listen(c.port, '127.0.0.1', () => console.log(`246 server on 127.0.0.1:${c.port}, ${devices.count()} phones, ${ADAPTERS.length} providers`));
const stop = () => { clearInterval(tidy); srv.close(() => process.exit(0)); srv.closeIdleConnections(); setTimeout(() => process.exit(0), 5000).unref(); };
process.on('SIGTERM', stop); process.on('SIGINT', stop);
