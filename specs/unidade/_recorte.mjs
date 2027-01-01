// as funções puras do app.js, recortadas pelo nome e rodadas sem navegador, igual no tô lisa. o app.js é um bloco só,
// sem módulo: pega cada `const nome =` ou `function nome(` com 2 espaços na frente, até a próxima declaração
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const raiz = path.join(import.meta.dirname, '..', '..');
export const le = f => fs.readFileSync(path.join(raiz, f), 'utf8');
export const existe = f => fs.existsSync(path.join(raiz, f));

/** um objeto com as declarações pedidas. o que elas usam da página (o que o celular guarda) vem em `antes` */
export function doApp(nomes, antes = '') {
  const linhas = le('app.js').split('\n'), fica = linhas.map(() => '');
  for (const nome of nomes) {
    const ini = linhas.findIndex(l => new RegExp(`^  (?:async )?(?:function ${nome}\\(|const ${nome} =)`).test(l));
    if (ini < 0) throw new Error(`não achei ${nome} no app.js`);
    let fim = ini + 1;
    while (fim < linhas.length && !/^ {2}[^\s}\])]/.test(linhas[fim])) fim++;
    for (let i = ini; i < fim; i++) fica[i] = linhas[i];
  }
  fica[0] = `(() => {${antes.replace(/\n/g, ' ')}`; // numa linha só: a linha do erro é a do app.js de verdade
  return new vm.Script([...fica, `return { ${nomes.join(', ')} };`, '})()'].join('\n'), { filename: path.join(raiz, 'app.js') }).runInThisContext();
}
