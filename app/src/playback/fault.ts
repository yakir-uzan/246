/** Why a player stopped, in codes the log keeps and in words the screen shows. Pure, tested in test/health.test.ts. */
const SAY = {
  NO_START: 'השידור לא התחיל', VIDEO_MISSING: 'השידור רץ בלי תמונה', EMBED_REFUSED: 'הערוץ לא מאפשר לצפות כאן', EMBED_MISSING: 'השידור הוסר או נעול', STREAM_ENDED: 'השידור הסתיים',
  STREAM_DISCONNECTED: 'השידור התנתק', PLAYBACK_STALLED: 'התמונה נתקעה', BUFFERING_TIMEOUT: 'החיבור איטי מדי',
  PLAYER_ERROR: 'הנגן נתקל בשגיאה', PLAYER_CRASHED: 'הנגן קרס', WEBVIEW_ERROR: 'דף הנגן לא נטען', NETWORK_LOST: 'אין קליטה', UNKNOWN: 'השידור נעצר, הסיבה לא ידועה',
} as const;
export type Fault = keyof typeof SAY;
export const sayFault = (f: Fault): string => SAY[f];
export const isFault = (x: unknown): x is Fault => typeof x === 'string' && Object.hasOwn(SAY, x);

/** The same source will answer the same: asking it again only makes the viewer wait. */
const FINAL = new Set<Fault>(['EMBED_REFUSED', 'EMBED_MISSING', 'STREAM_ENDED']);
export const isFinal = (f: Fault): boolean => FINAL.has(f);

/** YouTube's own numbers (its documented onError values). */
export const embedFault = (n: number): Fault => (n === 100 ? 'EMBED_MISSING' : n === 101 || n === 150 || n === 153 ? 'EMBED_REFUSED' : 'PLAYER_ERROR');

/** The one to tell about when several sources failed: one that may pass, otherwise the last. */
export const worthTelling = (all: Fault[]): Fault => all.findLast((f) => !isFinal(f)) ?? all.at(-1) ?? 'UNKNOWN';
