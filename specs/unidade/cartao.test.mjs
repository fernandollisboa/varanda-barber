// a conta do cartão: 10 cortes enchem, o seguinte é o grátis, e depois dele recomeça
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doApp } from './_recorte.mjs';

const TEL = '79999991234', OUTRO = '79988887777';
/** o cartão de um celular que guarda isto */
const cartao = celular => doApp(['SERVICOS', 'servicoDe', 'ehDia', 'ehHora', 'ehTel', 'valido', 'contar', 'PREMIO', 'meuTel', 'total', 'noCartao', 'temPraConferir', 'ganhou'], `const vendo = '', guarda = () => (${JSON.stringify({ tel: TEL, ...celular })});`);
const corte = (feito, tel = TEL, id = 'a') => ({ dia: '2026-03-10', hora: 'h1000', id, tel, ...(feito ? { feito: true } : {}) });

test('o lugar no cartão, corte a corte', () => {
  for (const [n, lugar, gratis] of [[0, 0, false], [1, 1, false], [9, 9, false], [10, 10, true], [11, 0, false], [12, 1, false], [21, 10, true], [22, 0, false]]) {
    const c = cartao({ cartoes: { [TEL]: n } });
    assert.deepEqual([c.noCartao(), c.ganhou()], [lugar, gratis], `${n} cortes`);
  }
});
test('o corte confirmado que a agenda ainda não somou já aparece', () => {
  const c = cartao({ cartoes: { [TEL]: 9 }, contar: [corte(true)] });
  assert.equal(c.total(), 10);
  assert.ok(c.ganhou());
});
test('com um corte esperando confirmação, o grátis ainda não é prometido', () => {
  const c = cartao({ cartoes: { [TEL]: 10 }, contar: [corte(false)] });
  assert.equal(c.total(), 10);
  assert.ok(!c.ganhou());
});
test('o corte de outro número não entra no meu cartão', () => {
  const c = cartao({ cartoes: { [TEL]: 3, [OUTRO]: 8 }, contar: [corte(true, OUTRO)] });
  assert.deepEqual([c.total(), c.total(OUTRO)], [3, 9]);
});
test('sem ter lido o cartão, não inventa zero', () => assert.equal(cartao({}).total(), null));
test('celular com coisa estragada guardada não quebra a conta', () => {
  assert.equal(cartao({ cartoes: { [TEL]: 2 }, contar: [null, {}, { dia: 'x', hora: 'y', id: 'z', feito: true, tel: TEL }] }).total(), 2);
});
test('barba esperando confirmação não segura o corte grátis', () => {
  assert.ok(cartao({ cartoes: { [TEL]: 10 }, contar: [{ ...corte(false), servico: 'barba' }] }).ganhou());
  assert.ok(!cartao({ cartoes: { [TEL]: 10 }, contar: [{ ...corte(false), servico: 'dois' }] }).ganhou());
});
