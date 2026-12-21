// Gera os PNG do ícone do app a partir de scripts/icone-app.svg (DESIGN.md, seção 2) e a prancha de conferência
// do símbolo em 16, 32, 64 e 192 px nos dois fundos (shots/marca-tamanhos.png). Uso: node scripts/gerar-icones.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), pub = path.join(root, 'web/public'), shots = path.join(root, 'shots');
const data = (f) => `data:image/svg+xml;base64,${fs.readFileSync(f).toString('base64')}`;
(async () => {
  const b = await chromium.launch();
  const icon = data(path.join(__dirname, 'icone-app.svg'));
  for (const [name, px] of [['icon-192.png', 192], ['icon-512.png', 512], ['icon-maskable-512.png', 512], ['apple-touch-icon.png', 180]]) {
    const p = await b.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
    await p.setContent(`<body style="margin:0"><img src="${icon}" width="${px}" height="${px}" style="display:block">`);
    await p.screenshot({ path: path.join(pub, name) }); await p.close();
  }
  fs.mkdirSync(shots, { recursive: true });
  const big = data(path.join(root, 'web/src/assets/real-mark.svg')), small = data(path.join(root, 'web/src/assets/real-mark-small.svg'));
  const row = (bg, fg) => `<div style="background:${bg};color:${fg};padding:24px;display:flex;gap:32px;align-items:flex-end;font:12px sans-serif">${[16, 32, 64, 192].map((s) => `<div style="display:flex;flex-direction:column;gap:8px;align-items:center"><img src="${s >= 48 ? big : small}" width="${s}" height="${s}">${s} px</div>`).join('')}</div>`;
  const p = await b.newPage({ viewport: { width: 520, height: 560 }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0">${row('#F3F2EE', '#1F1E1C')}${row('#3C4047', '#F1F2F3')}`);
  await p.screenshot({ path: path.join(shots, 'marca-tamanhos.png'), fullPage: true });
  await b.close();
})();
