// revisão do app de hoje: fotos das telas e os defeitos suspeitos, tudo no banco falso
const pw = require('@playwright/test'), fs = require('fs');
const servir = require('../../specs/_serve.cjs'), { Banco } = require('../../specs/_banco.cjs');
const out = 'layouts/fotos/hoje/'; fs.mkdirSync(out, { recursive: true });
const log = [];
(async () => {
  const b = await pw.chromium.launch({ channel: 'chrome' });
  const novo = async (vp, agora, banco, dsf = 1) => {
    const { srv, porta } = await servir({ banco });
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: dsf, timezoneId: 'America/Bahia', serviceWorkers: 'block' });
    await c.clock.setSystemTime(Date.parse(agora)); const p = await c.newPage();
    p.on('pageerror', e => log.push('ERRO ' + e.message));
    return { p, c, srv, u: `http://localhost:${porta}/` };
  };
  const cheio = () => { const k = new Banco(); k.senhas.add('navalha77');
    for (const [d, h, n] of [['2026-12-29', 'h1100', 'Bruno'], ['2026-12-29', 'h1130', 'Rafa'], ['2026-12-29', 'h1500', 'Duda'], ['2026-12-30', 'h0900', 'Caio'], ['2026-12-30', 'h1400', 'Tiago']]) k.pede(d, h, n);
    return k; };
  for (const [nome, vp, dsf] of [['celular', { width: 390, height: 844 }, 2], ['computador', { width: 1280, height: 800 }, 1]]) {
    const { p, c, srv, u } = await novo(vp, '2026-12-29T10:00:00-03:00', cheio(), dsf);
    const s = async t => { await p.waitForTimeout(350); await p.screenshot({ path: `${out}${nome}-${t}.png` }); };
    await p.goto(u); await s('1-dia'); await p.click('[data-dia]'); await s('2-hora'); await p.click('[data-turno=tarde]');
    await p.click('[data-hora=h1600]'); await s('3-confirmar'); await p.fill('#nome', 'Fernando'); await p.fill('#tel', '79999990000');
    await p.click('#confirma'); await p.waitForSelector('#meu'); await s('4-pedido');
    await p.evaluate(() => localStorage.setItem('varanda', JSON.stringify({ senha: 'navalha77' }))); await p.goto(u + '?admin'); await s('5-agenda');
    await c.close(); srv.close();
  }
  const vp = { width: 390, height: 844 };
  { // 1. pedido feito depois das 18h30 pro último dia: a agenda mostra?
    const k = new Banco(); k.senhas.add('navalha77'); const { p, c, srv, u } = await novo(vp, '2026-12-29T19:00:00-03:00', k);
    await p.goto(u); const dias = await p.locator('[data-dia]').allTextContents(); await p.locator('[data-dia]').last().click(); await p.click('[data-hora=h1000]');
    await p.fill('#nome', 'Ana'); await p.fill('#tel', '79999990000'); await p.click('#confirma'); await p.waitForSelector('#meu');
    const zap = decodeURIComponent(await p.locator('#zap').getAttribute('href'));
    await p.evaluate(() => localStorage.setItem('varanda', JSON.stringify({ senha: 'navalha77' }))); await p.goto('http://localhost' + zap.split('http://localhost')[1]);
    await p.waitForTimeout(400); log.push('1 dias do cliente: ' + dias.join(', ') + ' | agenda pelo link do zap: ' + (await p.locator('main').innerText()).replace(/\n/g, ' '));
    await p.screenshot({ path: out + 'defeito-1-agenda.png' }); await c.close(); srv.close(); }
  { // 2. sem internet no passo da hora: mostra tudo livre? 3. confirma sem internet: o que diz?
    const k = cheio(); const { p, c, srv, u } = await novo(vp, '2026-12-29T10:00:00-03:00', k);
    await p.goto(u); await p.waitForSelector('[data-dia]'); await p.route('**/__banco/**', r => r.abort()); await p.click('[data-dia]'); await p.waitForSelector('[data-hora]');
    log.push('2 11:00 (ocupado) sem internet aparece livre: ' + await p.locator('[data-hora=h1100]').isEnabled());
    await p.click('[data-turno=tarde]'); await p.click('[data-hora=h1600]'); await p.fill('#nome', 'Ana'); await p.fill('#tel', '79999990000'); await p.click('#confirma'); await p.waitForTimeout(400);
    log.push('3 confirmar sem internet diz: ' + await p.locator('#erro').textContent());
    await p.evaluate(() => localStorage.setItem('varanda', JSON.stringify({ senha: 'navalha77' }))); await p.goto(u + '?admin'); await p.waitForTimeout(400);
    log.push('4 agenda sem internet diz: ' + (await p.locator('main').innerText()).replace(/\n/g, ' ')); await c.close(); srv.close(); }
  { // 5. meu pedido foi apagado e outra pessoa pegou a hora: o que eu vejo?
    const k = new Banco(); k.pede('2026-12-29', 'h1600', 'Outra Pessoa', '79988887777'); const { p, c, srv, u } = await novo(vp, '2026-12-29T10:00:00-03:00', k);
    await c.addInitScript(() => localStorage.setItem('varanda', JSON.stringify({ nome: 'Ana', tel: '79999990000', meus: [{ dia: '2026-12-29', hora: 'h1600' }] })));
    await p.goto(u); await p.waitForTimeout(400); log.push('5 tela: ' + (await p.locator('main').innerText()).replace(/\n/g, ' ') + ' | zap: ' + decodeURIComponent(await p.locator('#zap').getAttribute('href').catch(() => 'sem')).slice(0, 120)); await c.close(); srv.close(); }
  { // 6. "1 livres"  7. teclado: foco no pop-up e tamanho de toque
    const k = new Banco(); for (const h of ['h0900', 'h0930', 'h1000', 'h1030', 'h1100', 'h1130', 'h1200']) k.pede('2026-12-30', h, 'X'); const { p, c, srv, u } = await novo(vp, '2026-12-29T10:00:00-03:00', k);
    await p.goto(u); await p.waitForSelector('[data-dia]'); log.push('7 foco ao abrir: ' + await p.evaluate(() => document.activeElement.tagName) + ' role do pop-up: ' + await p.evaluate(() => document.querySelector('#modal').getAttribute('role')));
    await p.locator('[data-dia]').nth(1).click(); await p.waitForSelector('[data-turno]'); log.push('6 abas: ' + (await p.locator('.abas').innerText()).replace(/\n/g, ' '));
    log.push('8 rotulos dos campos: ' + await p.evaluate(() => document.querySelectorAll('label').length)); await c.close(); srv.close(); }
  await b.close(); fs.writeFileSync('layouts/fotos/hoje/achados.txt', log.join('\n') + '\n'); console.log(log.join('\n')); process.exit(0);
})().catch(e => { console.error(e, log); process.exit(1); });
