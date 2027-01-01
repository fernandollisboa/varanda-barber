// quadros das quatro animações da troca de dia, tirados no meio do movimento
const fs = require('fs'), path = require('path'), pw = require(path.resolve('pr') + '/node_modules/@playwright/test'), out = 'layouts/fotos/troca/'; fs.mkdirSync(out, { recursive: true }); const log = [];
(async () => {
  const b = await pw.chromium.launch({ channel: 'chrome' });
  for (const [n, w, h] of [['celular', 390, 844], ['pequeno', 360, 640]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', e => log.push(n + ' ERRO ' + e.message));
    await p.goto('file://' + path.resolve('layouts/7-troca-de-dia.html'));
    for (const op of ['desliza', 'cascata', 'vira', 'luz']) {
      await p.click('#op-' + op); await p.waitForTimeout(700); if (op === 'desliza') await p.screenshot({ path: `${out}${n}-parado.png` });
      await p.evaluate(() => { const i = [...document.querySelectorAll('[data-dia]')].findIndex(b => b.ariaPressed === 'true'); document.getElementById('dia-' + (i < 3 ? i + 1 : i - 1)).click(); for (const a of document.getAnimations()) { a.pause(); a.currentTime = 110; } });
      await p.screenshot({ path: `${out}${n}-${op}.png` }); await p.evaluate(() => document.getAnimations().forEach(a => a.finish())); await p.waitForTimeout(80);
      const r = await p.evaluate(() => [document.querySelectorAll('.lado').length, document.documentElement.scrollWidth - innerWidth]); log.push(`${n} ${op} blocos ${r[0]} sobra ${r[1]}`);
    }
  }
  await b.close(); fs.writeFileSync(out + 'log.txt', log.join('\n')); process.exit(0);
})();
