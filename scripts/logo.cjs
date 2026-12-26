// The app icon, the Android foreground and the splash, from the logo in app/src/ui/Icon.tsx.
const { chromium } = require(process.env.PW || '/opt/nodejs23/lib/node_modules/openclaw/node_modules/playwright-core');
const fs = require('fs'), path = require('path'), A = path.join(__dirname, '../app/assets/');
const D = eval(/const MARK = (\[.*?\]);/s.exec(fs.readFileSync(path.join(__dirname, '../app/src/ui/Icon.tsx'), 'utf8'))[1]);
const mark = (w) => `<svg width="${w}" viewBox="0 0 384 145">${D.map((d, i) => `<path transform="translate(${i * 132})" fill="#fff" d="${d}"/>`).join('')}<circle cx="324" cy="85.5" r="18" fill="#ff495c"/></svg>`;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-linux/headless_shell' });
  const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 512, height: 512 } });
  for (const [f, bg, w] of [['icon', '#151e22', 384], ['adaptive-fg', 'transparent', 262], ['splash', 'transparent', 420]]) {
    await p.setContent(`<body style="margin:0;height:512px;display:grid;place-items:center;background:${bg}">${mark(w)}`);
    await p.screenshot({ path: `${A}${f}.png`, omitBackground: true });
  }
  await b.close();
})();
