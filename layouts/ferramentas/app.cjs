// fotos do app de verdade (a pasta do PR vem em argv[2]), no banco falso
const path = require('path'), fs = require('fs'), R = path.resolve(process.argv[2]);
const pw = require(R + '/node_modules/@playwright/test'), servir = require(R + '/specs/_serve.cjs'), { Banco } = require(R + '/specs/_banco.cjs');
const out = 'layouts/fotos/app/'; fs.mkdirSync(out, { recursive: true }); const log = [];
(async () => {
  const b = await pw.chromium.launch({ channel: 'chrome' });
  await Promise.all([['celular', 390, 844, 2], ['pequeno', 360, 640, 2], ['deitado', 844, 390, 1], ['computador', 1280, 800, 1]].map(async ([n, w, h, d]) => {
    const banco = new Banco(); banco.senhas.add('navalha77');
    for (const [dia, hs] of [['2026-12-29', 'h1030 h1100 h1230 h1300 h1500 h1700'], ['2026-12-30', 'h0900 h1400'], ['2027-01-02', 'h0900 h0930 h1000 h1030 h1100 h1130 h1200 h1230 h1300 h1330 h1400 h1430 h1500 h1530 h1600 h1630 h1700 h1730 h1800 h1830']]) for (const x of hs.split(' ')) banco.pede(dia, x, ['Bruno', 'Rafa', 'Duda', 'Caio'][x.charCodeAt(2) % 4]);
    const { srv, porta } = await servir({ banco }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d, timezoneId: 'America/Bahia', serviceWorkers: 'block' });
    await c.clock.setSystemTime(Date.parse('2026-12-29T08:00:00-03:00')); const p = await c.newPage(); p.setDefaultTimeout(5000);
    p.on('pageerror', e => log.push(n + ' ERRO ' + e.message)); p.on('console', m => m.type() === 'error' && log.push(n + ' console ' + m.text()));
    const f = async k => { await p.waitForTimeout(450); await p.screenshot({ path: `${out}${n}-${k}.png` }); const x = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 0) log.push(`${n} ${k} rola pro lado ${x}`); };
    try {
      await p.goto(`http://localhost:${porta}/`); await f('1-abre'); await p.click('[data-hora=h1130]'); await f('2-hora'); await p.click('#marcar'); await f('3-gaveta');
      await p.click('#confirma'); await f('3b-erro'); await p.fill('#nome', 'Fernando'); await p.fill('#tel', '79999990000'); await p.click('#confirma'); await p.waitForSelector('#meu'); await f('4-pedido');
      await p.click('#remarca'); await f('5-remarca'); await p.click('#volta'); await p.waitForSelector('#meu');
      const g = await p.evaluate(() => localStorage.getItem('varanda')); await p.evaluate(() => localStorage.setItem('varanda', JSON.stringify({ senha: 'navalha77' })));
      await p.goto(`http://localhost:${porta}/?admin&pedido=2026-12-29/h1130`); await f('6-agenda'); await p.click('[data-aceita="2026-12-29/h1130"]'); await f('6b-aceito');
      await p.evaluate(v => localStorage.setItem('varanda', v), g); await p.goto(`http://localhost:${porta}/`); await f('7-confirmado');
      await p.evaluate(() => localStorage.clear()); await p.goto(`http://localhost:${porta}/?admin`); await f('8-senha');
      await p.goto(`http://localhost:${porta}/`); await p.waitForSelector('[data-hora]:not(:disabled)'); await p.route('**/__banco/**', r => r.abort()); await p.click('[data-dia] >> nth=1'); await f('9-seminternet');
    } catch (e) { log.push(`${n} FALHOU ${e.message.split('\n')[0]}`); }
    await c.close(); srv.close();
  }));
  await b.close(); fs.writeFileSync(out + 'log.txt', log.join('\n') + '\nfim\n'); console.log(log); process.exit(0);
})();
