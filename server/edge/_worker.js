// The address the phone talks to: app246-api.pages.dev. It passes each call on to our server and adds the key that proves it
// came this way. The key and our server's address are secrets of the Cloudflare project (EDGE_KEY, ORIGIN); they are not in this file. No picture passes here.
const PASS = ['content-type', 'authorization', 'x-correlation-id', 'x-session-id', 'x-detail'];
const say = (status, error) => new Response(JSON.stringify({ error }), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname !== '/health' && !u.pathname.startsWith('/v1/')) return say(404, 'NOT_FOUND');
    if (Number(req.headers.get('content-length') ?? 0) > 65536) return say(413, 'TOO_BIG');
    // Only these headers go on, so nobody outside can bring a key or an address of their own.
    const h = new Headers();
    for (const k of PASS) { const v = req.headers.get(k); if (v) h.set(k, v); }
    h.set('x-edge-key', env.EDGE_KEY ?? '');
    h.set('x-client-ip', req.headers.get('cf-connecting-ip') ?? '');
    const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer();
    try {
      const r = await fetch(env.ORIGIN + u.pathname, { method: req.method, headers: h, body, redirect: 'manual', signal: AbortSignal.timeout(15000) });
      return new Response(r.body, { status: r.status, headers: r.headers });
    } catch { return say(502, 'SERVER_DOWN'); }
  },
};
