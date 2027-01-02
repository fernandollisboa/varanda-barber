// o que vem do banco pode ter sido escrito por qualquer um: só passa o que tem o formato certo, e vira texto na tela
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doApp } from './_recorte.mjs';

const { esc, clean, ehPedido, ehOcupado, senhaOk } = doApp(['esc', 'ehHora', 'clean', 'ehPedido', 'ehOcupado', 'senhaOk']);

test('código no nome vira texto', () => {
  const s = esc(`<img src=x onerror="alert('oi')">&`);
  assert.ok(!/[<>"']/.test(s), s);
  assert.equal(esc('Zé da Silva'), 'Zé da Silva');
});
test('pedido com formato torto fica de fora ou perde o que é torto', () => {
  const r = clean({ h1000: { nome: 'Ana', tel: '79999991234', em: 5, extra: '<b>' }, h1030: { nome: 7 }, h1100: null, h1130: 'x', h9999: { nome: 'Bia' }, h1200: { nome: 'n'.repeat(99), tel: 'javascript:alert(1)' } }, ehPedido);
  assert.deepEqual(r, { h1000: { nome: 'Ana', tel: '79999991234', em: 5, servico: '', par: '' }, h1200: { nome: 'n'.repeat(40), tel: '', em: 0, servico: '', par: '' } });
  const torto = clean({ h1000: { nome: 'Ana', servico: '<b>', par: 'x' } }, ehPedido).h1000;
  assert.deepEqual([torto.servico, torto.par], ['', '']);
});
test('a hora ocupada só diz confirmada com o valor certo', () => {
  assert.deepEqual(clean({ h1000: { id: 'a', ok: 'true', contou: 1 }, h1030: { id: 3, ok: true } }, ehOcupado), { h1000: { id: 'a', ok: false, contou: false }, h1030: { id: '', ok: true, contou: false } });
});
test('resposta que não é lista de horas vira vazio', () => { for (const v of [null, undefined, 'x', 7, []]) assert.deepEqual(clean(v, ehPedido), {}); });
test('senha que o banco não aceita nem chega a ser mandada', () => {
  for (const s of ['navalha77', '123456', 'com espaço']) assert.ok(senhaOk(s), s);
  for (const s of ['', '12345', 'a.bcdef', 'abc/def', 'abc#def', '$abcdef', '[abcde]', 'abc~~def', 'a'.repeat(61)]) assert.ok(!senhaOk(s), s);
});
