// o service worker, num vm com rede e cache de mentira: rede primeiro, e sem rede a cópia guardada
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { le } from './_recorte.mjs';

const CASA = 'http://localhost', semBusca = u => u.split('?')[0];
/** um celular com o sw.js: `pede(url)` devolve a resposta, ou undefined quando o sw.js não se mete */
function celular({ caches: antes = {} } = {}) {
  const casa = new Map(Object.entries(antes).map(([k, v]) => [k, new Map(Object.entries(v))])), ouve = {}, rede = { caiu: false, ok: true };
  const abre = nome => { if (!casa.has(nome)) casa.set(nome, new Map()); const m = casa.get(nome); return {
    put: async (q, r) => void m.set(q.url, r), match: async q => m.get(q.url),
    matchAll: async (q, { ignoreSearch } = {}) => [...m].filter(([u]) => (ignoreSearch ? semBusca(u) === semBusca(q.url) : u === q.url)).map(([, r]) => r),
  }; };
  vm.runInNewContext(le('sw.js'), {
    self: { addEventListener: (n, f) => { ouve[n] = f; }, skipWaiting() {}, clients: { claim() {} } }, URL, location: { origin: CASA }, Response: { error: () => 'sem nada' },
    caches: { open: async n => abre(n), keys: async () => [...casa.keys()], delete: async n => casa.delete(n) },
    fetch: async q => { if (rede.caiu) throw new TypeError('sem rede'); return { ok: rede.ok, de: q.url, clone() { return { de: q.url, copia: true }; } }; },
  });
  return { casa, rede,
    async pede(url, method = 'GET') { let r; ouve.fetch({ request: { url: url.startsWith('/') ? CASA + url : url, method }, respondWith: p => { r = p; } }); const x = await r; await new Promise(setImmediate); return x; },
    async liga() { let p; ouve.activate({ waitUntil: x => { p = x; } }); await p; } };
}

test('com rede vem da rede, e guarda uma cópia', async () => {
  const c = celular(); assert.ok(!(await c.pede('/app.js?v=1')).copia);
  c.rede.caiu = true; assert.deepEqual({ ...(await c.pede('/app.js?v=1')) }, { de: CASA + '/app.js?v=1', copia: true });
});
test('sem rede, sem a versão pedida, abre a mais nova que tem', async () => {
  const c = celular(); await c.pede('/app.js?v=1'); await c.pede('/app.js?v=2');
  c.rede.caiu = true; assert.equal((await c.pede('/app.js?v=3')).de, CASA + '/app.js?v=2');
});
test('página com erro não é guardada', async () => {
  const c = celular(); c.rede.ok = false; await c.pede('/'); c.rede.caiu = true;
  assert.equal(await c.pede('/'), 'sem nada');
});
test('o banco e as gravações passam direto: horário nunca sai de cópia velha', async () => {
  const c = celular(); assert.equal(await c.pede('https://varanda.firebaseio.com/ocupado/2026-03-10.json'), undefined);
  assert.equal(await c.pede('/', 'POST'), undefined);
});
test('a versão nova apaga as cópias da antiga', async () => {
  const c = celular({ caches: { 'varanda-v1': { a: 1 } } }); await c.pede('/'); await c.liga();
  assert.deepEqual([...c.casa.keys()], [le('sw.js').match(/CACHE = '([^']+)'/)[1]]);
});
