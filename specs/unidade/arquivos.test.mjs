// o que dá pra conferir só lendo os arquivos do site
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { existe, le } from './_recorte.mjs';

const html = le('index.html'), app = le('app.js'), css = le('style.css'), regras = JSON.parse(le('database.rules.json')).rules;

test('todo arquivo que o site pede existe', () => {
  const pede = [...html.matchAll(/(?:href|src)="([^":#]+)"/g), ...css.matchAll(/url\(([^)'":]+)\)/g), ...app.matchAll(/src="([^"$:]+)"/g)].map(m => m[1].split('?')[0]);
  pede.push(...JSON.parse(le('manifest.json')).icons.map(i => i.src));
  assert.ok(pede.length > 10);
  assert.deepEqual(pede.filter(f => !existe(f)), []);
});
test('o app.js e o style.css saem com a mesma versão no endereço', () => {
  const [a, b] = ['style.css', 'app.js'].map(f => html.match(new RegExp(`"${f.replace('.', '\\.')}\\?v=([^"]+)"`))?.[1]);
  assert.ok(a); assert.equal(a, b);
});
test('a página só roda código do próprio site', () => {
  const csp = html.match(/Content-Security-Policy" content="([^"]+)"/)?.[1] || '';
  assert.match(csp, /default-src 'self'/); assert.match(csp, /script-src 'self'(;|$)/); assert.ok(!/unsafe/.test(csp), csp);
  assert.ok(!/<script(?![^>]*\bsrc=)|\son\w+=/.test(html), 'tem código solto no index.html');
});
test('ninguém lê o banco inteiro, e nome e telefone só com a senha', () => {
  assert.ok(!('.read' in regras) && !('.write' in regras));
  for (const no of ['agenda', 'ocupado', 'cartoes', 'largou', 'prova', 'senhas', 'entradas']) assert.ok(regras[no] && !('.read' in regras[no]), no);
  assert.match(regras.agenda.$dia['.read'], /senhas/);
  assert.deepEqual(Object.keys(regras).filter(no => JSON.stringify(regras[no]).includes('".read":true') || JSON.stringify(regras[no]).includes('".read":"true"')), []);
});
// o primeiro pixel da primeira linha vem cru em qualquer filtro do PNG: dá pra ler o canto sem biblioteca
test('ícone do app: redondo com o canto transparente, e outro cheio pro Android recortar', () => {
  const canto = (/** @type {string} */ f) => {
    const b = readFileSync(new URL('../../' + f, import.meta.url)), tipo = b[25], dados = [];
    for (let i = 8; i < b.length; i += 12 + b.readUInt32BE(i)) if (b.toString('latin1', i + 4, i + 8) === 'IDAT') dados.push(b.subarray(i + 8, i + 8 + b.readUInt32BE(i)));
    assert.ok(tipo === 2 || tipo === 6, f); // com cor direta, sem ou com transparência
    return { lado: b.readUInt32BE(16), opaco: tipo === 2 || inflateSync(Buffer.concat(dados))[4] === 255 };
  };
  /** @type {{ src: string, sizes: string, purpose: string }[]} */ const icones = JSON.parse(le('manifest.json')).icons;
  for (const i of icones) assert.deepEqual(canto(i.src), { lado: parseInt(i.sizes), opaco: i.purpose === 'maskable' }, i.src);
  assert.deepEqual(icones.map(i => i.purpose), ['any', 'any', 'maskable']);
});
