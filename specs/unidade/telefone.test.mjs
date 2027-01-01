// o WhatsApp é o que diz de quem é o cartão: escrito de qualquer jeito, tem que dar o mesmo número
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doApp } from './_recorte.mjs';

const { telCerto, ehTel, telBonito } = doApp(['telCerto', 'ehTel', 'telBonito']);

test('o mesmo número, escrito de vários jeitos, é um só', () => {
  for (const t of ['79999991234', '(79) 99999-1234', '79 9 9999 1234', '+55 79 99999-1234', '5579999991234', '079999991234']) assert.equal(telCerto(t), '79999991234', t);
});
test('DDD 55 não é confundido com o código do Brasil', () => {
  assert.equal(telCerto('(55) 99999-1234'), '55999991234');
  assert.equal(telCerto('+55 (55) 99999-1234'), '55999991234');
});
test('só passa celular com o 9 ou telefone fixo, com DDD', () => {
  for (const t of ['79999991234', '7932141234']) assert.ok(ehTel(t), t);
  for (const t of ['', '999991234', '7999991234', '09999991234', '799999912345', '79899991234']) assert.ok(!ehTel(t), t);
});
test('na tela o número sai com parênteses e traço', () => {
  assert.equal(telBonito('79999991234'), '(79) 99999-1234');
  assert.equal(telBonito('7932141234'), '(79) 3214-1234');
});
