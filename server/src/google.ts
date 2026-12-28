type Claims = { aud?: string; iss?: string; email?: string; email_verified?: string | boolean; exp?: string | number };
export type Verify = (idToken: string) => Promise<boolean>;

/** Asks Google whose sign-in this is. Only an owner's own account, signed in through this app, passes; any doubt is a no. */
export function googleOwner(owners: string[], audience: string, ask: typeof fetch = fetch, now: () => number = Date.now): Verify {
  return async (idToken) => {
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(idToken) || idToken.length > 4096) return false;
    try {
      const r = await ask('https://oauth2.googleapis.com/tokeninfo', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ id_token: idToken }), signal: AbortSignal.timeout(6000) });
      if (!r.ok) return false;
      const c = (await r.json()) as Claims;
      return c.aud === audience && (c.iss === 'accounts.google.com' || c.iss === 'https://accounts.google.com') && String(c.email_verified) === 'true'
        && typeof c.email === 'string' && owners.includes(c.email.toLowerCase()) && Number(c.exp) * 1000 > now();
    } catch { return false; }
  };
}
