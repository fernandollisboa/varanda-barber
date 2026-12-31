// fotos do teste com barrinha: cada tela na fonte de hoje e as três telas em cada fonte
const pw = require('@playwright/test'), fs = require('fs'), servir = require('../../specs/_serve.cjs'), { Banco } = require('../../specs/_banco.cjs');
(async () => {
  const { srv, porta } = await servir({ banco: new Banco() }), b = await pw.chromium.launch({ channel: 'chrome' }), out = 'layouts/fotos/barra/', log = []; fs.mkdirSync(out, { recursive: true });
  const T = [['celular', 390, 844, 2], ['pequeno', 360, 640, 2], ['computador', 1280, 800, 1]];
  await Promise.all(['parque', 'gabarito', 'barlow', 'lilita', 'alfa', 'canetao'].flatMap(l => T.map(async ([n, w, h, e]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: e, timezoneId: 'America/Bahia', serviceWorkers: 'block' });
    await c.clock.setSystemTime(Date.parse('2026-12-29T08:00:00-03:00')); const p = await c.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', x => log.push(`${l} ${n} ERRO ${x.message}`)); p.on('response', r => r.status() >= 400 && log.push(`${l} ${r.status()} ${r.url()}`));
    const f = async k => { await p.waitForTimeout(500); await p.screenshot({ path: `${out}${l}-${n}-${k}.png` }); const x = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelector('h1').getBoundingClientRect().height, parseFloat(getComputedStyle(document.querySelector('h1')).lineHeight)]); if (x[0] > 0) log.push(`${l} ${n} ${k} rola pro lado ${x[0]}`); if (x[1] > x[2] * 1.5) log.push(`${l} ${n} ${k} título em duas linhas`); };
    try {
      await p.goto(`http://localhost:${porta}/layouts/app/tela.html#${l}`); await p.evaluate(() => document.fonts.ready); await p.click('[data-h]:not(:disabled) >> nth=3'); await f('1-marcar');
      await p.click('[data-aba=cartao]'); await f('2-cartao'); await p.click('[data-aba=casa]'); await f('3-casa');
      await p.click('[data-aba=marcar]'); await p.click('#abre'); await f('4-gaveta'); await p.fill('#nome', 'Fernando'); await p.fill('#tel', '79999990000'); await p.click('.gaveta .principal'); await f('5-pedido');
    } catch (x) { log.push(`${l} ${n} FALHOU ${x.message.split('\n')[0]}`); }
    await c.close();
  })));
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.on('pageerror', x => log.push('casca ERRO ' + x.message));
  await p.goto(`http://localhost:${porta}/layouts/app/index.html`); await p.click('[data-k=lilita]'); await p.waitForTimeout(700); await p.screenshot({ path: out + 'casca.png' });
  await b.close(); srv.close(); fs.writeFileSync(out + 'log.txt', log.sort().join('\n') + '\nfim\n'); console.log(log.join('\n')); process.exit(0);
})();
