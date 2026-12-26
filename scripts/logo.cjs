// The app icon, the Android foreground and the splash, from the logo in app/src/ui/Icon.tsx.
const { chromium } = require(process.env.PW || '/opt/nodejs23/lib/node_modules/openclaw/node_modules/playwright-core');
const fs = require('fs'), path = require('path'), A = path.join(__dirname, '../app/assets/');
const D = eval(/const MARK = (\[.*?\]);/s.exec(fs.readFileSync(path.join(__dirname, '../app/src/ui/Icon.tsx'), 'utf8'))[1]);
const mark = (w, dot = '#ff495c') => `<svg width="${w}" viewBox="0 0 384 145">${D.map((d, i) => `<path transform="translate(${i * 132})" fill="#fff" d="${d}"/>`).join('')}<circle cx="324" cy="85.5" r="18" fill="${dot}"/></svg>`;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1228/chrome-linux/headless_shell' });
  const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 512, height: 512 } });
  for (const [f, bg, w, dot] of [['icon', '#151e22', 384], ['adaptive-fg', 'transparent', 262], ['splash', 'transparent', 420], ['adaptive-mono', 'transparent', 262, '#fff'], ['notification', 'transparent', 470, '#fff']]) {
    await p.setContent(`<body style="margin:0;height:512px;display:grid;place-items:center;background:${bg}">${mark(w, dot)}`);
    await p.screenshot({ path: `${A}${f}.png`, omitBackground: true });
  }
  // The picture of the widget in the phone's widget list.
  const row = (a, w) => `<div style="font:500 25px App">${a}</div><div style="font:400 20px App;color:#9da0a2;margin-bottom:8px">${w}</div>`;
  await p.setViewportSize({ width: 500, height: 250 });
  await p.setContent(`<style>@font-face{font-family:App;src:url(data:font/ttf;base64,${fs.readFileSync(A + 'fonts/App-Medium.ttf').toString('base64')})}</style><body style="margin:0"><div dir="rtl" style="box-sizing:border-box;height:250px;border-radius:40px;background:#151e22;color:#fff;padding:0 32px;display:flex;flex-direction:column;justify-content:center">${row('מכבי חיפה - עירוני קרית שמונה', 'היום 15:00')}${row('אספניול - ברצלונה', 'מחר 22:00')}${row('ברייטון - מנצ\'סטר יונייטד', '2.1 14:30')}</div>`);
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${A}widget.png`, omitBackground: true });
  await b.close();
})();
