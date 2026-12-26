// Outlines of the 246 digits and of the signs they turn into, sampled to the same number of points → app/src/ui/shapes.json
const { chromium } = require(process.env.PW || '/opt/nodejs23/lib/node_modules/openclaw/node_modules/playwright-core');
const fs = require('fs'), path = require('path');
const N = 96, src = fs.readFileSync(path.join(__dirname, '../app/src/ui/Icon.tsx'), 'utf8');
const [, d4, d6] = eval(/const MARK = (\[.*?\]);/s.exec(src)[1]);
// The 2 is in two pieces; here a line of no width joins them, so it can change shape as one outline.
const d2 = 'M.54 77.500A60 60 0 1 1 119.460 77.500H93.560A34.500 34.500 0 1 0 26.440 77.500H42L0 119.500V145H120V120H35.500L78 77.500H42H26.440Z';
const BIG = ['d2', 'd4', 'd6'], K = 0.3;
const SHAPES = {
  d2, d4, d6,
  play: 'M4 8C4 4.500 7.600 2.500 10.500 4.300L32.500 18.600C35 20.200 35 23.800 32.500 25.400L10.500 39.700C7.600 41.500 4 39.500 4 36Z',
  signal: 'M15.500 40.500L.800 17.500C-.300 15.800 0 13.800 1.700 12.700A30 30 0 0 1 34.300 12.700C36 13.800 36.300 15.800 35.200 17.500L20.500 40.500C19.300 42.300 16.700 42.300 15.500 40.500Z',
  hookA: 'M36 13H17A9 9 0 0 0 17 31H36V39.500H17A17.500 17.500 0 0 1 17 4.500H36Z',
  hookB: 'M0 4.500H19A17.500 17.500 0 0 1 19 39.500H0V31H19A9 9 0 0 0 19 13H0Z',
  bar: 'M-4 17.800H40V26.200H-4Z',
  glass: 'M4 1.500H32V9.500L22.500 22L32 34.500V42.500H4V34.500L13.500 22L4 9.500Z',
  search: 'M25.100 28.100L36 38.500L30.500 43.500L19.900 32.600A15.500 15.500 0 1 1 25.100 28.100L20.700 22.600A8.200 8.200 0 1 0 20.690 22.610Z',
  cross: 'M7 5L18 16L29 5L35 11L24 22L35 33L29 39L18 28L7 39L1 33L12 22L1 11Z',
  shirt: 'M11.500 3L0 10L4.500 20.500L9 18.500V42H27V18.500L31.500 20.500L36 10L24.500 3C23 8.500 13 8.500 11.500 3Z',
  bars: 'M1 42V25H10V34H13.500V13H22.500V34H26V2H35V42Z',
  page: 'M4 2H23L33 12V42H4Z',
};
(async () => {
  const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-linux/headless_shell' }), p = await b.newPage();
  const out = await p.evaluate(({ SHAPES, N, BIG, K }) => Object.fromEntries(Object.entries(SHAPES).map(([k, d]) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', d);
    const L = e.getTotalLength(), at = Array.from({ length: N }, (_, i) => (i * L) / N);
    // Corners: the closest sample moves onto each one, so a resting shape is exact.
    const parts = d.match(/[MLHVACZ][^MLHVACZ]*/g); let acc = ''; const taken = new Set();
    for (const s of parts) { acc += s; if (s[0] === 'Z') break; e.setAttribute('d', acc); const l = e.getTotalLength() % L; let j = Math.round((l / L) * N) % N; while (taken.has(j)) j = (j + 1) % N; taken.add(j); at[j] = l; }
    e.setAttribute('d', d); at.sort((x, y) => x - y);
    let q = at.map((l) => { const r = e.getPointAtLength(l); return [r.x, r.y]; });
    const area = q.reduce((n, [x, y], i) => { const [u, v] = q[(i + 1) % N]; return n + x * v - u * y; }, 0);
    if (area < 0) q.reverse();
    return [k, q.flat().map((v) => Math.round(v * (BIG.includes(k) ? K : 1) * 10) / 10)];
  })), { SHAPES, N, BIG, K });
  await b.close();
  fs.writeFileSync(path.join(__dirname, '../app/src/ui/shapes.json'), JSON.stringify(out));
  console.log(Object.keys(out).length, 'shapes', fs.statSync(path.join(__dirname, '../app/src/ui/shapes.json')).size, 'bytes');
})();
