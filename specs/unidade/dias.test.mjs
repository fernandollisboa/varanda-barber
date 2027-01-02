// os dias e as horas que aparecem pra marcar, com o relógio parado num momento de cada vez
process.env.TZ = 'America/Bahia';
import { afterEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { doApp } from './_recorte.mjs';

const app = doApp(['HORAS', 'MANHA', 'DIAS', 'ehDia', 'ehHora', 'iso', 'SEMANA', 'rotulo', 'hhDe', 'minutos', 'agoraMin', 'proximosDias', 'apelido', 'porExtenso', 'passou', 'acabou', 'SERVICOS', 'servicoDe', 'metades', 'valor', 'ateQuando']);
const agora = quando => { mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: new Date(quando) }); };
afterEach(() => mock.timers.reset());

test('são 20 horários, de meia em meia hora, das 9:00 às 18:30', () => {
  assert.equal(app.HORAS.length, 20);
  assert.deepEqual([app.HORAS[0], app.HORAS[1], app.HORAS.at(-1)].map(app.hhDe), ['9:00', '9:30', '18:30']);
  assert.ok(app.HORAS.every(app.ehHora));
  assert.equal(app.hhDe(app.MANHA.at(-1)), '12:30');
  for (const h of ['h0830', 'h1900', 'h1015', '1000', '']) assert.ok(!app.ehHora(h), h);
});
test('o cliente vê 6 dias, sem domingo', () => {
  agora('2026-03-13T10:00:00-03:00'); // sexta
  assert.deepEqual(app.proximosDias(true).map(app.rotulo), ['sex 13/3', 'sáb 14/3', 'seg 16/3', 'ter 17/3', 'qua 18/3', 'qui 19/3']);
});
test('no domingo a lista começa na segunda', () => {
  agora('2026-03-15T10:00:00-03:00');
  assert.equal(app.rotulo(app.proximosDias(true)[0]), 'seg 16/3');
});
test('depois do último horário o cliente já vê amanhã, e o barbeiro ainda vê hoje', () => {
  agora('2026-03-10T18:29:00-03:00');
  assert.equal(app.proximosDias(true)[0], '2026-03-10');
  agora('2026-03-10T18:30:00-03:00');
  assert.equal(app.proximosDias(true)[0], '2026-03-11');
  assert.equal(app.proximosDias()[0], '2026-03-10');
  assert.equal(app.proximosDias().at(-1), app.proximosDias(true).at(-1)); // e alcança o último dia do cliente
});
test('a lista passa do fim do ano e do fim de fevereiro', () => {
  agora('2026-12-31T10:00:00-03:00');
  assert.deepEqual(app.proximosDias(true).slice(0, 3), ['2026-12-31', '2027-01-01', '2027-01-02']);
  agora('2028-02-28T10:00:00-03:00'); // ano bissexto
  assert.deepEqual(app.proximosDias(true).slice(0, 3), ['2028-02-28', '2028-02-29', '2028-03-01']);
});
test('hoje e amanhã saem por escrito, os outros dias não', () => {
  agora('2026-03-10T10:00:00-03:00');
  assert.deepEqual(['2026-03-10', '2026-03-11', '2026-03-12'].map(app.porExtenso), ['hoje, ter 10/3', 'amanhã, qua 11/3', 'qui 12/3']);
});
test('a hora passa quando começa, e o corte acaba meia hora depois', () => {
  const dez = { dia: '2026-03-10', hora: 'h1000' };
  for (const [hora, passou, acabou] of [['09:59', false, false], ['10:00', true, false], ['10:29', true, false], ['10:30', true, true]]) {
    agora(`2026-03-10T${hora}:00-03:00`);
    assert.deepEqual([app.passou(dez.dia, dez.hora), app.acabou(dez)], [passou, acabou], hora);
  }
});
test('corte e barba leva a hora escolhida e a seguinte, e não cabe no último horário', () => {
  assert.deepEqual(app.metades({ hora: 'h1000', servico: 'dois' }), ['h1000', 'h1030']);
  assert.deepEqual(app.metades({ hora: 'h1230', servico: 'dois' }), ['h1230', 'h1300']);
  assert.deepEqual(app.metades({ hora: 'h1830', servico: 'dois' }), ['h1830', '']);
  for (const servico of ['barba', '', undefined, 'constructor']) assert.deepEqual(app.metades({ hora: 'h1000', servico }), ['h1000']);
  assert.equal(app.ateQuando({ hora: 'h1030', servico: 'dois' }), ', até 11:30');
  assert.equal(app.ateQuando({ hora: 'h1030' }), '');
});
test('corte e barba acaba uma hora depois', () => {
  const v = { dia: '2026-03-10', hora: 'h1000', servico: 'dois' };
  agora('2026-03-10T10:30:00-03:00'); assert.ok(!app.acabou(v));
  agora('2026-03-10T11:00:00-03:00'); assert.ok(app.acabou(v));
});
test('o preço de cada serviço, e o corte grátis desconta só o corte', () => {
  const p = (/** @type {string} */ servico, gratis = false) => app.valor({ servico }, gratis);
  assert.deepEqual([p(''), p('barba'), p('dois')], [35, 25, 60]);
  assert.deepEqual([p('', true), p('barba', true), p('dois', true)], [0, 25, 25]);
});
