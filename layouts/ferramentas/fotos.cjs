// tira as fotos dos layouts de teste, no celular e no computador, em três momentos
const pw = require('@playwright/test'), fs = require('fs'), servir = require('../../specs/_serve.cjs'), { Banco } = require('../../specs/_banco.cjs');
const L = [['6-comanda', { h: '[data-h]:not(:disabled) >> nth=3', vai: '#vai' }], ['3-teia', { h: '[data-p] >> nth=1', vai: '#vai' }], ['5-caderno', { h: '[data-h] >> nth=2', vai: '#poe' }], ['4-cobogo', { h: '[data-h]:not(:disabled) >> nth=3', vai: '#vai' }], ['1-app', { h: '[data-h]:not(:disabled) >> nth=3', abre: '#abre', vai: '#vai' }], ['2-mare', { h: '[data-h] >> nth=5', abre: '#essa', vai: '#vai' }]];
(async () => {
  const { srv, porta } = await servir({ banco: new Banco() }), b = await pw.chromium.launch({ channel: 'chrome' }), out = 'layouts/fotos/'; const log = [];
  await Promise.all(L.flatMap(([n, s]) => [['celular', 390, 844, 2], ['computador', 1280, 800, 1]].map(async ([t, w, a, e]) => {
    const c = await b.newContext({ viewport: { width: w, height: a }, deviceScaleFactor: e, timezoneId: 'America/Bahia' });
    await c.clock.setSystemTime(Date.parse('2026-12-29T08:00:00-03:00')); const p = await c.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', x => log.push(`${n} ${t} ERRO ${x.message}`)); p.on('response', r => r.status() >= 400 && log.push(`${n} ${r.status()} ${r.url()}`));
    const f = async (k, cheia) => { await p.waitForTimeout(1600); await p.screenshot({ path: `${out}${n}-${t}-${k}.png`, fullPage: cheia }); };
    try {
      await p.goto(`http://localhost:${porta}/layouts/${n}.html`); await p.evaluate(() => document.fonts.ready); await f('1-abre', true);
      log.push(`${n} ${t} rolagem lateral: ${await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)}`);
      await p.click(s.h); if (s.abre) { await f('1b-hora'); await p.click(s.abre); } await p.fill('#nome', 'Fernando'); await p.fill('#tel', '79999990000'); await f('2-escolhe', true);
      await p.click(s.vai); await f('3-pedido', true); await p.click('#zap'); await f('4-confirmado', true);
      if (n === '1-app') { await p.click('[data-aba=cartao]'); await f('5-cartao'); await p.click('[data-aba=casa]'); await f('6-casa'); }
    } catch (x) { log.push(`${n} ${t} FALHOU ${x.message.split('\n')[0]}`); }
    await c.close();
  })));
  await b.close(); srv.close(); fs.writeFileSync(out + 'log.txt', log.sort().join('\n') + '\n'); console.log(log.join('\n')); process.exit(0);
})();
