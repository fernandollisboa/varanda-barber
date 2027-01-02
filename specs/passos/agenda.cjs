const { test: base, createBdd } = require('playwright-bdd');
const { expect } = require('@playwright/test');
const servir = require('../_serve.cjs');
const { Banco, SENHA } = require('../_banco.cjs');

class Mundo {
  constructor(browser, base) { this.browser = browser; this.base = base; this.banco = new Banco(); this.agora = 0; this.meus = {}; this.cortes = {}; this.abas = {}; this.erros = []; }
  async abre(quem, busca = '') {
    if (quem !== 'barbeiro') this.quem = quem;
    if (this.abas[quem]) { await this.abas[quem].goto(this.base + '/' + busca); return (this.p = this.abas[quem]); }
    const ctx = await this.browser.newContext({ timezoneId: 'America/Sao_Paulo', ...(this.tela ? { viewport: this.tela } : {}), ...(this.calmo ? { reducedMotion: 'reduce' } : {}) });
    await ctx.clock.setSystemTime(this.agora);
    await ctx.route(servir.DB_FALSO + '/**', async r => { const q = r.request(), u = new URL(q.url()); if (this.semRede || (await this.antes?.(q.method(), u.pathname, q.postData() || '')) === false) return r.abort();
      const perde = this.perdeResposta && q.method() === 'PATCH'; if (perde) this.perdeResposta = false;
      const res = this.banco.responde(q.method(), u.pathname, u.searchParams, q.postData());
      if (perde) return r.abort(); // gravou, mas o celular não fica sabendo
      await r.fulfill({ status: res.status, contentType: 'application/json', body: JSON.stringify(res.corpo) }); });
    // o barbeiro dos cenários já criou a senha e entrou neste celular, a não ser que o cenário diga outra coisa
    if (quem === 'barbeiro' && !this.semSenha) this.banco.senhas.add(SENHA);
    const antes = { ...(quem === 'barbeiro' && !this.semSenha ? { senha: SENHA } : {}), ...(this.meus[quem] || this.quemJa === quem ? { nome: quem, tel: '79999990000' } : {}), ...(this.meus[quem] ? { meus: this.meus[quem] } : {}), ...(this.cortes[quem] ? { nome: quem, tel: TEL } : {}) };
    // o que o aparelho já tinha antes desta visita: só na primeira carga da aba
    if (Object.keys(antes).length) await ctx.addInitScript(v => { if (sessionStorage.getItem('__antes')) return; sessionStorage.setItem('__antes', '1'); localStorage.setItem('varanda', v); }, JSON.stringify(antes));
    const p = await ctx.newPage(); p.on('pageerror', e => this.erros.push(e.message));
    await p.goto(this.base + '/' + busca);
    return (this.abas[quem] = this.p = p);
  }
  async fecha() { for (const p of Object.values(this.abas)) await p.context().close(); expect(this.erros).toEqual([]); expect(this.banco.listagens, 'tentou listar o banco').toBe(0); }
}

const test = base.extend({
  servidor: [async ({}, use) => { const { srv, porta } = await servir(); await use(`http://localhost:${porta}`); srv.close(); }, { scope: 'worker' }],
  mundo: async ({ browser, servidor }, use) => { const m = new Mundo(browser, servidor); await use(m); await m.fecha(); },
});
const { Given: Dado, When: Quando, Then: Então } = createBdd(test);
module.exports = { test };
const TEL = '79999991234', HOJE = '2026-03-10', hora = h => 'h' + String(h).padStart(2, '0') + '00';

Dado('que hoje é terça, 10\\/3, às {int}h', ({ mundo }, h) => { mundo.agora = Date.parse(`${HOJE}T${String(h).padStart(2, '0')}:00:00-03:00`); });
Dado('que {word} pediu o horário de {int}h de hoje', ({ mundo }, quem, h) => { mundo.meus[quem] = [mundo.banco.pede(HOJE, hora(h), quem)]; });

// o dia, a hora e, na gaveta, nome e zap (que já vêm se o aparelho lembra)
const escolhe = async (p, h, { nome = '', tel = '79999991234' } = {}) => {
  await p.getByRole('button', { name: 'ter 10/3' }).click();
  await p.getByRole('button', { name: `${h}:00`, exact: true }).click();
  await p.getByRole('button', { name: 'Marcar', exact: true }).click();
  if (nome) { await p.getByLabel('Seu nome').fill(nome); await p.getByLabel('Seu WhatsApp, com DDD').fill(tel); }
  await p.getByRole('button', { name: 'confirmar' }).click();
};
Dado('que {word} já marcou antes neste celular', ({ mundo }, quem) => { mundo.quemJa = quem; });

Dado('que {word} pediu 10h do último dia que aparece', ({ mundo }, quem) => mundo.banco.pede('2026-03-17', hora(10), quem));
Quando('{word} marca o horário de {int}h de hoje', async ({ mundo }, quem, h) => {
  const p = await mundo.abre(quem);
  await escolhe(p, h, { nome: quem, tel: '(79) 99999-1234' });
  await expect(p.locator('#meu')).toContainText(`${h}:00`); // o pedido gravou
});
Quando('{word} abre o link', ({ mundo }, quem) => mundo.abre(quem));
Quando('{word} escolhe o dia de hoje', async ({ mundo }, quem) => (await mundo.abre(quem)).getByRole('button', { name: 'ter 10/3' }).click());
Quando('{word} escolhe 10h de hoje e confirma só com o nome', async ({ mundo }, quem) => escolhe(await mundo.abre(quem), 10, { nome: quem, tel: '' }));
Quando('{word} escolhe 10h de hoje', async ({ mundo }, quem) => {
  const p = await mundo.abre(quem);
  await p.getByRole('button', { name: 'ter 10/3' }).click();
  await p.getByRole('button', { name: '10:00', exact: true }).click();
  await p.getByRole('button', { name: 'Marcar', exact: true }).click();
});
Então('já dá pra escolher o dia', async ({ mundo }) => {
  await expect(mundo.p.getByRole('heading', { name: 'Marcar horário' })).toBeVisible();
  await expect(mundo.p.getByRole('button', { name: 'ter 10/3' })).toBeEnabled();
});
Então('nome e zap já vêm preenchidos', async ({ mundo }) => {
  await expect(mundo.p.getByLabel('Seu nome')).toHaveValue(mundo.quemJa);
  await expect(mundo.p.getByLabel('Seu WhatsApp, com DDD')).toHaveValue('79999990000');
});
Quando('o barbeiro aceita o pedido de {word} pelo link dele', async ({ mundo }, quem) => {
  const p = await mundo.abre('barbeiro', '?admin');
  await p.locator('.pedido', { hasText: quem }).getByRole('button', { name: 'aceitar' }).click();
  await expect(p.locator('.pedido', { hasText: quem })).toContainText('aceito');
});
Quando('o barbeiro abre a agenda', ({ mundo }) => mundo.abre('barbeiro', '?admin'));

Então('{word} vê {string}', async ({ mundo }, quem, texto) => { await expect((await mundo.abre(quem)).locator('#meu')).toContainText(texto); });
Então('aparece {string}', ({ mundo }, texto) => expect(mundo.p.locator('body')).toContainText(texto));
Então('o horário de {int}h está ocupado', ({ mundo }, h) => expect(mundo.p.getByRole('button', { name: `${h}:00`, exact: true })).toBeDisabled());
Então('o horário de {int}h está livre', ({ mundo }, h) => expect(mundo.p.getByRole('button', { name: `${h}:00`, exact: true })).toBeEnabled());
Então('o primeiro dia é {string}', ({ mundo }, d) => expect(mundo.p.locator('[data-dia]').first()).toHaveAccessibleName(new RegExp(d)));
Então('o botão do zap manda pro Luique o link do pedido de {int}h de hoje', async ({ mundo }, h) => {
  const href = await mundo.p.getByRole('link', { name: 'Avisar no WhatsApp' }).getAttribute('href');
  expect(href).toMatch(/^https:\/\/wa\.me\/557996491143\?text=/);
  expect(decodeURIComponent(href.split('text=')[1])).toContain(`?admin&pedido=${HOJE}/${hora(h)}`);
});
Então('ele vê o pedido de {word} com o zap {string}', async ({ mundo }, quem, tel) => {
  const linha = mundo.p.locator('.pedido', { hasText: quem });
  await expect(linha.getByRole('link', { name: tel })).toHaveAttribute('href', 'https://wa.me/55' + tel.replace(/\D/g, ''));
  await expect(linha.getByRole('button', { name: 'aceitar' })).toBeVisible();
});
Então('ela vê só o pedido, com o botão de remarcar', async ({ mundo }) => {
  await expect(mundo.p.locator('#meu').getByRole('button', { name: 'remarcar' })).toBeVisible();
  await expect(mundo.p.locator('#modal')).toBeHidden();
});
Dado('que a tela tem {int} por {int}', ({ mundo }, width, height) => { mundo.tela = { width, height }; });
// à vista de verdade: inteiro na tela e sem nada por cima (a barra de baixo, por exemplo)
const aoAlcance = async (/** @type {any} */ el) => {
  await expect(el).toBeInViewport({ ratio: 1 });
  await expect.poll(() => el.evaluate((/** @type {Element} */ e) => { const r = e.getBoundingClientRect(); return [r.top + 3, r.bottom - 3].map(y => { const c = document.elementFromPoint(r.left + r.width / 2, y); return e.contains(c) ? 'livre' : `coberto em ${Math.round(y)} por ${c?.id || c?.className || c?.tagName}`; }).join(', '); })).toBe('livre, livre');
};
// com a roda do mouse, que só rola o que a pessoa também consegue rolar
const rolaTudo = async (/** @type {any} */ p) => { await p.locator('main').hover({ position: { x: 60, y: 40 } }); await p.mouse.wheel(0, 4000); await p.waitForTimeout(150); };
Então('o botão do WhatsApp aparece sem rolar', ({ mundo }) => aoAlcance(mundo.p.getByRole('link', { name: 'Avisar no WhatsApp' })));
Então('rolando até o fim ela alcança o de remarcar', async ({ mundo }) => { await rolaTudo(mundo.p); await aoAlcance(mundo.p.getByRole('button', { name: 'remarcar' })); });
Quando('{word} rola até o fim', ({ mundo }, _quem) => rolaTudo(mundo.p));
Então('o topo saiu da tela e a barra continua', async ({ mundo }) => {
  expect((await mundo.p.locator('header').boundingBox())?.y).toBeLessThan(-60);
  await aoAlcance(mundo.p.getByRole('button', { name: 'Barbearia' }));
});
Então('dá pra tocar no último horário', ({ mundo }) => aoAlcance(mundo.p.getByRole('button', { name: '18:30', exact: true })));
Quando('{word} abre a parte {string}', ({ mundo }, _quem, parte) => mundo.p.locator('#barra').getByRole('button', { name: parte }).click());
Então('a fidelidade de {word} tem {int} corte(s)', async ({ mundo }, quem, n) => {
  await expect(mundo.p.locator('.fiel')).toContainText(quem);
  await expect(mundo.p.locator('.fiel .quando')).toHaveText(String(n));
  await expect(mundo.p.locator('.cortes li')).toHaveCount(n);
});
Dado('que {word} já fez {int} cortes', ({ mundo }, quem, n) => { mundo.cortes[quem] = n; mundo.banco.cartoes[TEL] = n; });
Então('o cartão tem {int} de 10', async ({ mundo }, n) => { await expect(mundo.p.locator('.fiel .quando')).toHaveText(String(n)); await expect(mundo.p.locator('.selos .feito')).toHaveCount(n); });
// espera: depois de marcar, a contagem dos cortes ainda pode mudar o recado
const recado = async (/** @type {any} */ p) => decodeURIComponent(await p.getByRole('link', { name: 'Avisar no WhatsApp' }).getAttribute('href'));
Então('a mensagem pro Luique diz {string}', ({ mundo }, t) => expect.poll(() => recado(mundo.p)).toContain(t));
Então('a mensagem pro Luique não diz {string}', async ({ mundo }, t) => { await mundo.p.waitForTimeout(300); expect(await recado(mundo.p)).not.toContain(t); });
Então('só o último corte aparece como grátis', async ({ mundo }) => { const li = mundo.p.locator('.cortes li'); await expect(li.filter({ hasText: 'Corte grátis' })).toHaveCount(1); await expect(li.first()).toContainText('Corte grátis'); });
Quando('{word} toca no último horário', ({ mundo }, _quem) => mundo.p.getByRole('button', { name: '18:30', exact: true }).click());
Quando('{word} toca em remarcar', ({ mundo }, _quem) => mundo.p.getByRole('button', { name: 'remarcar' }).click());
Quando('{word} deixa como está', ({ mundo }, _quem) => mundo.p.getByRole('button', { name: 'Deixar como está' }).click());
Quando('a leitura do pedido demora', ({ mundo }) => { const chegou = new Promise(r => { mundo.chega = r; }); mundo.antes = async m => { if (m === 'GET') await chegou; }; });
Quando('a leitura do pedido chega', ({ mundo }) => { mundo.antes = null; mundo.chega(); });
Quando('são {int}h', ({ mundo }, h) => mundo.p.context().clock.setSystemTime(Date.parse(`${HOJE}T${String(h).padStart(2, '0')}:00:00-03:00`)));
Quando('{word} escolhe {int}h e confirma', async ({ mundo }, _quem, h) => {
  await escolhe(mundo.p, h); await expect(mundo.p.locator('#meu')).toContainText(`${h}:00`);
});
Então('a foto da varanda abriu', ({ mundo }) => expect.poll(() => mundo.p.locator('.lugar').evaluate((/** @type {HTMLImageElement} */ i) => i.naturalWidth)).toBeGreaterThan(0));
Quando('{word} remarca pro horário de {int}h de hoje', async ({ mundo }, quem, h) => {
  const p = await mundo.abre(quem);
  await p.getByRole('button', { name: 'remarcar' }).click();
  await escolhe(p, h);
  await expect(p.locator('#meu')).toContainText(`${h}:00`);
});
Então('na agenda do barbeiro {word} está só às {int}h', async ({ mundo }, quem, h) => {
  await expect.poll(() => Object.values(mundo.banco.agenda[HOJE]).filter(p => p.nome === quem).length).toBe(1); // o velho sai logo depois
  const p = await mundo.abre('barbeiro', '?admin');
  await expect(p.locator('.pedido', { hasText: quem })).toHaveCount(1);
  await expect(p.locator('.pedido', { hasText: quem })).toContainText(` ${h}:00 `);
});
Quando('{word} marca o horário das {string} de hoje', async ({ mundo }, quem, t) => {
  const p = await mundo.abre(quem);
  await p.getByRole('button', { name: 'ter 10/3' }).click();
  await p.getByRole('button', { name: t, exact: true }).click();
  await p.getByRole('button', { name: 'Marcar', exact: true }).click();
  await p.getByLabel('Seu nome').fill(quem);
  await p.getByLabel('Seu WhatsApp, com DDD').fill('79999991234');
  await p.getByRole('button', { name: 'confirmar' }).click();
  await expect(p.locator('#meu')).toContainText(t); // o pedido gravou: recarregar antes disso cortava a gravação no meio
});
Dado('que a manhã de hoje está toda ocupada', ({ mundo }) => {
  for (const h of ['09', '10', '11', '12']) for (const m of ['00', '30']) mundo.banco.pede(HOJE, `h${h}${m}`, 'Fulano');
});
Então('a manhã está lotada e a tarde dá pra escolher', async ({ mundo }) => {
  await expect(mundo.p.getByRole('heading', { name: 'Manhã' })).toContainText('lotado');
  await expect(mundo.p.getByRole('button', { name: '13:00', exact: true })).toBeEnabled();
});
Dado('que hoje está todo ocupado', ({ mundo }) => {
  for (let h = 9; h < 19; h++) for (const m of ['00', '30']) mundo.banco.pede(HOJE, `h${String(h).padStart(2, '0')}${m}`, 'Fulano');
});
Então('o dia que abre é {string}', ({ mundo }, d) => expect(mundo.p.locator('[data-dia][aria-pressed="true"]')).toHaveAccessibleName(new RegExp(d)));
Dado('que o celular está sem internet', ({ mundo }) => { mundo.semRede = true; });
Então('nenhum horário aparece', ({ mundo }) => expect(mundo.p.locator('[data-hora]')).toHaveCount(0));
Quando('a internet volta e {word} tenta de novo', async ({ mundo }, _quem) => { mundo.semRede = false; await mundo.p.getByRole('button', { name: 'Tentar de novo' }).click(); });
Quando('o horário de {int}h de hoje sai enquanto {word} escreve', ({ mundo }, h, _quem) => mundo.banco.pede(HOJE, hora(h), 'Fulano'));
// a releitura do dia (que o toque nele dispara) só responde, e com erro, quando o pedido já tá sendo gravado
Quando('{word} marca 10h de hoje e a releitura do dia falha no meio', async ({ mundo }, quem) => {
  const p = await mundo.abre(quem);
  await expect(p.getByRole('button', { name: 'ter 10/3' })).toHaveAccessibleName(/20 livres/);
  let gravando; const gravou = new Promise(r => { gravando = r; });
  mundo.antes = async (m, c) => {
    if (m === 'GET' && c.includes(HOJE)) { await gravou; return false; }
    if (m === 'PATCH') { gravando(); await p.waitForTimeout(400); mundo.antes = null; }
  };
  await escolhe(p, 10, { nome: quem });
  await expect(p.locator('#modal')).toBeHidden();
});
Quando('o celular fica aberto até as {int}h', async ({ mundo }, h) => {
  await expect(mundo.p.locator('.dias i').last()).toContainText('livre'); // já leu todos os dias
  await mundo.p.context().clock.setSystemTime(Date.parse(`${HOJE}T${h}:00:00-03:00`));
});
Quando('{word} volta pro app', ({ mundo }, _quem) => mundo.p.evaluate(() => void document.dispatchEvent(new Event('visibilitychange'))));
Quando('o Luique confirma o pedido das {int}h de hoje', ({ mundo }, h) => { mundo.banco.ocupado[HOJE][hora(h)].ok = true; });
Quando('o pedido das {int}h de hoje sai e {word} pega a hora', ({ mundo }, h, quem) => { mundo.banco.tira(HOJE, hora(h)); mundo.banco.pede(HOJE, hora(h), quem); });
Quando('{word} marca o horário de 10h de amanhã', async ({ mundo }, quem) => {
  const p = await mundo.abre(quem);
  await p.getByRole('button', { name: 'qua 11/3' }).click();
  await p.getByRole('button', { name: '10:00', exact: true }).click();
  await p.getByRole('button', { name: 'Marcar', exact: true }).click();
  await p.getByLabel('Seu nome').fill(quem); await p.getByLabel('Seu WhatsApp, com DDD').fill('79999991234');
  await p.getByRole('button', { name: 'confirmar' }).click();
  await expect(p.locator('#meu')).toContainText('amanhã, qua 11/3');
});
Quando('o celular fica aberto até a manhã seguinte', ({ mundo }) => mundo.p.context().clock.setSystemTime(Date.parse('2026-03-11T08:00:00-03:00')));
Quando('{word} toca no horário de {int}h', ({ mundo }, _quem, h) => mundo.p.getByRole('button', { name: `${h}:00`, exact: true }).click());
Quando('{word} remarca pro horário de 11h em duas abas', async ({ mundo }, quem) => {
  const a = await mundo.abre(quem), b = await a.context().newPage();
  await b.goto(mundo.base + '/');
  for (const p of [a, b]) { await p.getByRole('button', { name: 'remarcar' }).click(); await expect(p.getByRole('button', { name: '11:00', exact: true })).toBeEnabled(); }
  for (const p of [a, b]) {
    await p.getByRole('button', { name: '11:00', exact: true }).click();
    await p.getByRole('button', { name: 'Marcar', exact: true }).click();
    await p.getByRole('button', { name: 'confirmar' }).click();
    await expect(p.locator('#meu')).toContainText('11:00');
  }
});
Dado('que a resposta do próximo pedido vai se perder', ({ mundo }) => { mundo.perdeResposta = true; });
Dado('que a internet cai na hora de soltar um horário', ({ mundo }) => { mundo.antes = async (m, _c, corpo) => !(m === 'PATCH' && corpo.includes('largou/')); });
Quando('a internet volta', ({ mundo }) => { mundo.antes = null; });
Então('no banco, o horário de {int}h de hoje está solto', ({ mundo }, h) => expect.poll(() => mundo.banco.agenda[HOJE]?.[hora(h)]).toBeUndefined());
Então('no banco, o horário de {int}h de hoje é de {word}', ({ mundo }, h, quem) => expect.poll(() => mundo.banco.agenda[HOJE]?.[hora(h)]?.nome).toBe(quem));
Quando('{word} confirma com nome e zap', async ({ mundo }, quem) => {
  await mundo.p.getByLabel('Seu nome').fill(quem);
  await mundo.p.getByLabel('Seu WhatsApp, com DDD').fill('79999991234');
  await mundo.p.getByRole('button', { name: 'Confirmar' }).click();
});
Dado('que o Luique ainda não criou a senha', ({ mundo }) => { mundo.semSenha = true; });
Dado('que o Luique já criou a senha', ({ mundo }) => { mundo.semSenha = true; mundo.banco.senhas.add(SENHA); });
Quando('o Luique abre o link de criar senha e cria {string}', async ({ mundo }, s) => {
  const p = await mundo.abre('barbeiro', '?admin&criar');
  await p.getByPlaceholder('nova senha (6 ou mais)').fill(s);
  await p.getByPlaceholder('repete a senha').fill(s);
  await p.getByRole('button', { name: 'criar senha' }).click();
});
Quando('alguém abre o link de criar senha e cria {string}', async ({ mundo }, s) => {
  const p = await mundo.abre('intruso', '?admin&criar');
  await p.getByPlaceholder('nova senha (6 ou mais)').fill(s);
  await p.getByPlaceholder('repete a senha').fill(s);
  await p.getByRole('button', { name: 'criar senha' }).click();
});
Quando('alguém abre a agenda e entra com a senha {string}', async ({ mundo }, s) => {
  const p = await mundo.abre('intruso', '?admin');
  await p.getByPlaceholder('senha').fill(s);
  await p.getByRole('button', { name: 'entrar' }).click();
});
Quando('o Luique entra na agenda num celular novo com a senha certa', async ({ mundo }) => {
  const p = await mundo.abre('outroCelular', '?admin');
  await p.getByPlaceholder('senha').fill(SENHA);
  await p.getByRole('button', { name: 'entrar' }).click();
});
Então('ele vê a agenda com o pedido de {word} pra aceitar', ({ mundo }, quem) => expect(mundo.p.locator('.pedido', { hasText: quem }).getByRole('button', { name: 'aceitar' })).toBeVisible());
Então('ele vê a agenda vazia', ({ mundo }) => expect(mundo.p.locator('main')).toContainText('nenhum pedido ainda'));
Quando('o Luique abre a agenda', ({ mundo }) => mundo.abre('barbeiro', '?admin'));
Então('no banco, o cartão de {string} tem {int} corte(s)', ({ mundo }, tel, n) => expect.poll(() => mundo.banco.cartoes[tel] || 0).toBe(n));
Então('no pedido de {word} aparece {string}', ({ mundo }, quem, t) => expect(mundo.p.locator('.pedido', { hasText: quem })).toContainText(t));
Quando('{word} põe o WhatsApp {string} num celular novo', async ({ mundo }, quem, tel) => {
  const p = await mundo.abre(quem + 'CelularNovo');
  await p.locator('#barra').getByRole('button', { name: 'Fidelidade' }).click();
  await p.getByLabel('Seu WhatsApp, com DDD').fill(tel);
  await p.getByRole('button', { name: 'Ver meu cartão' }).click();
});
Quando('no celular do barbeiro também são {int}h', async ({ mundo }, h) => { mundo.agora = Date.parse(`${HOJE}T${String(h).padStart(2, '0')}:00:00-03:00`); });
Então('nem nome nem telefone aparecem pra quem não tem a senha', ({ mundo }) => {
  const ve = mundo.banco.responde('GET', `/ocupado/${HOJE}.json`, new URLSearchParams(), '');
  expect(JSON.stringify(ve.corpo)).not.toMatch(/Ana|7999999/);
  expect(mundo.banco.responde('GET', `/agenda/${HOJE}.json`, new URLSearchParams(), '').status).toBe(401);
});
Então('ele vê o pedido de {word} já aceito', async ({ mundo }, quem) => { await expect(mundo.p.locator('.pedido', { hasText: quem })).toContainText('aceito'); await mundo.p.waitForTimeout(400); });
Quando('são {int}h no celular de {word}', ({ mundo }, h, quem) => mundo.abas[quem].context().clock.setSystemTime(Date.parse(`${HOJE}T${h}:00:00-03:00`)));
const cortou = (/** @type {any} */ mundo, /** @type {string} */ dia) => { mundo.banco.pede(dia, hora(10), 'Ana', TEL); mundo.banco.ocupado[dia].h1000.ok = true; };
Dado('que Ana cortou há 20 dias e o Luique tinha confirmado', ({ mundo }) => cortou(mundo, '2026-02-18'));
Dado('que Ana cortou em 5 dias seguidos e o Luique tinha confirmado', ({ mundo }) => { for (const d of ['03', '04', '05', '06', '07']) cortou(mundo, '2026-03-' + d); });
Dado('que o cartão de {string} tem {int} cortes', ({ mundo }, tel, n) => { mundo.banco.cartoes[tel] = n; });
Quando('{word} troca o número do cartão pra {string}', async ({ mundo }, _quem, tel) => {
  await mundo.p.getByRole('button', { name: 'Trocar número' }).click();
  await mundo.p.getByLabel('Seu WhatsApp, com DDD').fill(tel);
  await mundo.p.getByRole('button', { name: 'Ver meu cartão' }).click();
});
Quando('{word} escolhe 10h de hoje e confirma, sem resposta', async ({ mundo }, quem) => {
  await escolhe(await mundo.abre(quem), 10, { nome: quem });
  await expect(mundo.p.locator('#erro')).toContainText('Sem conexão');
  expect(mundo.banco.ocupado[HOJE]?.h1000).toBeTruthy(); // gravou mesmo assim
});
Quando('{word} fecha a gaveta', ({ mundo }, _quem) => mundo.p.keyboard.press('Escape'));
Então('no banco, ninguém pediu 10h de hoje', ({ mundo }) => expect.poll(() => mundo.banco.ocupado[HOJE]?.h1000 || mundo.banco.agenda[HOJE]?.h1000 || null).toBe(null));
// toca e olha na mesma hora, antes de a animação acabar
const tocaDia = async (/** @type {any} */ mundo, /** @type {number} */ i) => {
  await expect(mundo.p.locator('.horas.lendo')).toHaveCount(0); await expect(mundo.p.locator('[data-dia]').first()).toContainText('livres');
  mundo.andou = await mundo.p.evaluate((/** @type {number} */ i) => {
    /** @type {HTMLElement} */ (document.querySelectorAll('[data-dia]')[i]).click();
    const de = (/** @type {string} */ s) => /** @type {any} */ (document.querySelector(s)?.getAnimations()[0]?.effect)?.getKeyframes().map((/** @type {any} */ k) => k.transform);
    return { entra: de('.lado:not(.sai)'), sai: de('.sai'), blocos: document.querySelectorAll('.lado').length };
  }, i);
};
Dado('que o celular está com as animações desligadas', ({ mundo }) => { mundo.calmo = true; });
Quando('{word} toca no dia seguinte', ({ mundo }, _quem) => tocaDia(mundo, 1));
Quando('{word} toca no dia de hoje', ({ mundo }, _quem) => tocaDia(mundo, 0));
Quando('Bia marca 11h de amanhã e Ana toca no dia seguinte', async ({ mundo }) => {
  await expect(mundo.p.locator('[data-dia]').nth(1)).toContainText('livres'); mundo.banco.pede('2026-03-11', hora(11), 'Bia'); await tocaDia(mundo, 1);
});
Então('os horários entram pela direita', ({ mundo }) => expect(mundo.andou).toEqual({ entra: ['translateX(60%)', 'none'], sai: ['none', 'translateX(-60%)'], blocos: 2 }));
Então('os horários entram pela esquerda', ({ mundo }) => expect(mundo.andou).toEqual({ entra: ['translateX(-60%)', 'none'], sai: ['none', 'translateX(60%)'], blocos: 2 }));
Então('os horários trocam parados', ({ mundo }) => expect(mundo.andou).toEqual({ blocos: 1 }));
Então('no fim só ficam os horários do dia escolhido', async ({ mundo }) => { await expect(mundo.p.locator('.lado')).toHaveCount(1); await expect(mundo.p.locator('[data-dia]').nth(1)).toHaveAttribute('aria-pressed', 'true'); });
const botaoHora = (/** @type {any} */ mundo, /** @type {string} */ h) => mundo.p.getByRole('button', { name: h, exact: true });
Quando(/^(\w+) toca no horário das (\d+:\d+)$/, ({ mundo }, _quem, h) => botaoHora(mundo, h).click());
Então(/^o horário das (\d+:\d+) está escolhido e dá pra marcar$/, async ({ mundo }, h) => {
  await expect(botaoHora(mundo, h)).toHaveAttribute('aria-pressed', 'true'); await expect(mundo.p.locator('.escolhida')).toContainText(h);
  await expect(mundo.p.locator('[data-hora][aria-pressed="true"]')).toHaveCount(1);
});
Então('nenhum horário está escolhido', async ({ mundo }) => { await expect(mundo.p.locator('[data-hora][aria-pressed="true"]')).toHaveCount(0); await expect(mundo.p.locator('.escolhida')).toHaveCount(0); });
const MALDADE = '<img src=x onerror="window.pegou=1">';
Dado('que alguém mal-intencionado pediu o horário de 10h com código no nome', ({ mundo }) => { mundo.banco.pede(HOJE, hora(10), MALDADE); });
Então('o nome aparece escrito como foi digitado e nenhum código rodou', async ({ mundo }) => {
  await expect(mundo.p.locator('.pedido')).toContainText(MALDADE); await expect(mundo.p.locator('.pedido img')).toHaveCount(0);
  expect(await mundo.p.evaluate(() => /** @type {any} */ (window).pegou)).toBeUndefined();
});
const marcaServico = async (/** @type {any} */ mundo, /** @type {string} */ quem, /** @type {string} */ servico, /** @type {number} */ h, tel = '(79) 99999-1234') => {
  await mundo.abre(quem); await abrePedido(mundo, `${h}:00`); await mundo.p.getByLabel('Seu nome').fill(quem); await mundo.p.getByLabel('Seu WhatsApp, com DDD').fill(tel);
  await confirmaServico(mundo, servico); await expect(mundo.p.locator('#meu')).toContainText(`${h}:00`);
};
const radio = (/** @type {any} */ mundo, /** @type {string} */ s) => mundo.p.getByRole('radio', { name: new RegExp(`^${s}\\s*R`) });
const abrePedido = async (/** @type {any} */ mundo, /** @type {string} */ h) => { await mundo.p.getByRole('button', { name: 'ter 10/3' }).click(); await botaoHora(mundo, h).click(); await mundo.p.getByRole('button', { name: 'Marcar', exact: true }).click(); };
const confirmaServico = async (/** @type {any} */ mundo, /** @type {string} */ s) => { await radio(mundo, s).check(); await mundo.p.getByRole('button', { name: 'confirmar' }).click(); };
Quando('{word} marca {string} às {int}h de hoje', ({ mundo }, quem, s, h) => marcaServico(mundo, quem, s, h));
Quando('{word} marca {string} às {int}h de hoje com outro WhatsApp', ({ mundo }, quem, s, h) => marcaServico(mundo, quem, s, h, '79 98888-7777'));
Quando(/^(\w+) abre o pedido das (\d+:\d+)$/, ({ mundo }, _quem, h) => abrePedido(mundo, h));
Quando('{word} confirma {string}', async ({ mundo }, quem, s) => { await mundo.p.getByLabel('Seu nome').fill(quem); await mundo.p.getByLabel('Seu WhatsApp, com DDD').fill('79 99999-1234'); await confirmaServico(mundo, s); });
Quando('nisso Bia pega o horário das 10:30', ({ mundo }) => { mundo.banco.pede(HOJE, 'h1030', 'Bia'); });
Quando('{word} remarca pras {int}h sem mexer no serviço', async ({ mundo }, _quem, h) => {
  await mundo.p.getByRole('button', { name: 'remarcar' }).click(); await abrePedido(mundo, `${h}:00`); await mundo.p.getByRole('button', { name: 'confirmar' }).click(); await expect(mundo.p.locator('#meu')).toContainText(`${h}:00`);
  await expect.poll(() => Object.keys(mundo.banco.ocupado[HOJE]).length).toBe(2);
});
Então(/^os horários das (\d+:\d+) e das (\d+:\d+) estão ocupados$/, async ({ mundo }, a, b) => { await expect(botaoHora(mundo, a)).toBeDisabled(); await expect(botaoHora(mundo, b)).toBeDisabled(); });
Então(/^o horário das (\d+:\d+) está livre$/, ({ mundo }, h) => expect(botaoHora(mundo, h)).toBeEnabled());
Então('ele vê {int} pedido, {string}, de {string}', async ({ mundo }, n, quem, s) => { await expect(mundo.p.locator('.pedido')).toHaveCount(n); await expect(mundo.p.locator('.pedido')).toContainText(quem); await expect(mundo.p.locator('.pedido .servico')).toContainText(s); });
Então('dá pra escolher {string} e {string}, mas não {string}', async ({ mundo }, a, b, c) => { await expect(radio(mundo, a)).toBeEnabled(); await expect(radio(mundo, b)).toBeEnabled(); await expect(radio(mundo, c)).toBeDisabled(); });
Então('o serviço não dá pra trocar', async ({ mundo }) => { await expect(radio(mundo, 'Corte')).toBeDisabled(); await expect(radio(mundo, 'Corte e barba')).toBeChecked(); });
Quando('na outra aba {word} marca {string} às {int}h de hoje', async ({ mundo }, quem, s, h) => {
  const p = await mundo.p.context().newPage(), la = { ...mundo, p };
  await p.goto(mundo.p.url()); await abrePedido(la, `${h}:00`); await p.getByLabel('Seu nome').fill(quem); await p.getByLabel('Seu WhatsApp, com DDD').fill('79 99999-1234');
  await confirmaServico(la, s); await expect(p.locator('#meu')).toContainText(`${h}:00`); await p.close();
});
Quando(/^(\w+) remarca e abre o pedido das (\d+:\d+)$/, async ({ mundo }, _quem, h) => { await mundo.p.getByRole('button', { name: 'remarcar' }).click(); await abrePedido(mundo, h); });
