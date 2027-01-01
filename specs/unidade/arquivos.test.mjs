// o que dá pra conferir só lendo os arquivos do site
import { test } from 'node:test';
import assert from 'node:assert/strict';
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
