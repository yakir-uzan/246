/** The settings, read once at start. A missing or impossible one stops the server instead of running half open. */
export type Config = {
  port: number; dataDir: string;
  /** Proves that a request came through our Cloudflare address. */ edgeKey: string;
  /** The Google accounts that may connect a phone. */ owners: string[];
  /** The app's own Google client: a sign-in made for another app is refused. */ googleAudience: string;
  log: { fileBytes: number; totalBytes: number; days: number; minFreeBytes: number };
};
const MB = 1024 * 1024;
const need = (env: NodeJS.ProcessEnv, k: string): string => { const v = env[k]?.trim(); if (!v) throw new Error(`missing setting ${k}`); return v; };
const num = (env: NodeJS.ProcessEnv, k: string, usual: number, min: number, max: number): number => {
  const v = env[k] === undefined ? usual : Number(env[k]);
  if (!Number.isFinite(v) || v < min || v > max) throw new Error(`bad setting ${k}`);
  return v;
};
export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const edgeKey = need(env, 'EDGE_KEY');
  if (edgeKey.length < 32) throw new Error('bad setting EDGE_KEY');
  return {
    port: num(env, 'PORT', 3170, 1, 65535), dataDir: need(env, 'DATA_DIR'), edgeKey,
    owners: need(env, 'OWNERS').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean),
    googleAudience: need(env, 'GOOGLE_AUDIENCE'),
    log: {
      fileBytes: num(env, 'LOG_FILE_MB', 2, 0.01, 50) * MB, totalBytes: num(env, 'LOG_TOTAL_MB', 50, 0.05, 500) * MB,
      days: num(env, 'LOG_DAYS', 14, 1, 14), minFreeBytes: num(env, 'LOG_MIN_FREE_MB', 1024, 0, 1e6) * MB,
    },
  };
}
