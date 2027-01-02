// o contrato do banco: cada caso diz o que passa e o que não passa. roda nas regras de verdade, no emulador do Firebase
// (npm run regras, que o CI cobra), e no banco falso dos testes do app, pra um não mentir pelo outro
const HEX = n => String(n).repeat(32).slice(0, 32), agora = { '.sv': 'timestamp' }, mais1 = { '.sv': { increment: 1 } };
const SENHA = 'navalha77', D = '2026-03-10', porta = s => ({ orderBy: '"$key"', endAt: JSON.stringify('~~' + s) });
const pede = (h, { id = HEX('a'), chave = HEX('b'), nome = 'Ana', tel = '79999991234', ...mais } = {}) => ({ [`agenda/${D}/${h}`]: { nome, tel, chave, em: agora, ...mais }, [`ocupado/${D}/${h}`]: { id, em: agora } });
const larga = (h, chave) => ({ [`agenda/${D}/${h}`]: null, [`ocupado/${D}/${h}`]: null, [`largou/${D}/${h}`]: chave });
const prova = (s, h = 'h1000', mais = {}) => ({ prova: { s, em: agora, alvo: `${D} ${h}`, ...mais } });
const aceita = (h, s) => ({ [`ocupado/${D}/${h}/ok`]: true, ...prova(s, h) });
const conta = (h, s, tel = '79999991234') => ({ [`ocupado/${D}/${h}/contou`]: true, [`cartoes/${tel}`]: mais1, ...prova(s, h, { tel }) });

/** @param {(m: string, caminho: string, corpo?: any, q?: Record<string, string>) => Promise<{ status: number, corpo: any }>} fala */
module.exports = async function regras(fala) {
  const erros = [], passa = async (t, ...a) => { const r = await fala(...a); if (r.status !== 200) erros.push(`devia passar: ${t} (${r.status})`); return r.corpo; };
  const nega = async (t, ...a) => { const r = await fala(...a); if (r.status === 200) erros.push(`devia negar: ${t}`); };
  const igual = (t, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) erros.push(`${t}: veio ${JSON.stringify(a)}, era ${JSON.stringify(b)}`); };
  await passa('a primeira senha', 'PUT', 'senhas/' + SENHA, true);
  await nega('uma segunda senha', 'PUT', 'senhas/outra777', true);

  await passa('pedir um horário', 'PATCH', '', pede('h1000'));
  await nega('pedir a mesma hora', 'PATCH', '', pede('h1000', { id: HEX('c'), chave: HEX('d'), nome: 'Bruno' }));
  await nega('agenda sem ocupar a hora', 'PUT', `agenda/${D}/h1100`, pede('h1100')[`agenda/${D}/h1100`]);
  await nega('ocupar a hora sem pedido', 'PUT', `ocupado/${D}/h1100`, { id: HEX('a'), em: agora });
  await nega('pedido que já nasce confirmado', 'PATCH', '', { ...pede('h1100'), [`ocupado/${D}/h1100`]: { id: HEX('a'), em: agora, ok: true } });
  await nega('hora que não existe', 'PATCH', '', pede('h0830'));
  await nega('nome vazio', 'PATCH', '', pede('h1100', { nome: '' }));
  await nega('telefone torto', 'PATCH', '', pede('h1100', { tel: '123' }));
  await nega('campo a mais', 'PATCH', '', pede('h1100', { foto: 'x' }));

  const ve = await passa('ver as horas ocupadas', 'GET', `ocupado/${D}`);
  igual('a hora ocupada não diz de quem é', Object.keys(ve?.h1000 || {}).sort(), ['em', 'id']);
  await nega('ler nome e telefone sem senha', 'GET', `agenda/${D}`);
  await nega('ler um pedido sem senha', 'GET', `agenda/${D}/h1000`);
  await nega('ler a agenda inteira', 'GET', 'agenda');
  await nega('ler com a senha errada', 'GET', `agenda/${D}`, undefined, porta('errada77'));
  await nega('ler com a senha vazia', 'GET', `agenda/${D}`, undefined, porta(''));
  for (const torta of ['~~~~~~', '//////', '/', '~~', 'navalha', '/navalha77', 'navalha77/', '......', '.value', '#$[]..'])
    await nega(`ler com a senha torta ${torta}`, 'GET', `agenda/${D}`, undefined, porta(torta));
  await nega('ler ordenado, sem senha', 'GET', `agenda/${D}`, undefined, { orderBy: '"$key"' });
  igual('o barbeiro lê o pedido', (await passa('ler com a senha', 'GET', `agenda/${D}`, undefined, porta(SENHA)))?.h1000?.nome, 'Ana');
  for (const no of ['senhas', 'prova', 'largou', 'cartoes', 'ocupado']) await nega(`ler ${no} inteiro`, 'GET', no);

  await nega('confirmar sem senha', 'PUT', `ocupado/${D}/h1000/ok`, true);
  await nega('confirmar com a senha errada', 'PATCH', '', aceita('h1000', 'errada77'));
  for (const torta of ['', '/', '//////', 'navalha77/', '......', '.value']) await nega(`confirmar com a senha torta "${torta}"`, 'PATCH', '', aceita('h1000', torta));
  await nega('contar corte sem confirmar', 'PATCH', '', conta('h1000', SENHA));
  await passa('confirmar com a senha', 'PATCH', '', aceita('h1000', SENHA));
  // a prova fica no banco depois de usada: ninguém pode se aproveitar dela
  await nega('reusar a prova que ficou', 'PATCH', '', { 'prova/em': agora, [`ocupado/${D}/h1000/contou`]: true });
  await nega('reusar a prova pra ganhar corte', 'PATCH', '', { 'prova/em': agora, 'prova/tel': '79999991234', 'cartoes/79999991234': mais1 });
  await nega('pôr coisa na prova', 'PUT', 'prova/lixo', 'x');
  await nega('confirmar de novo sem apagar a prova', 'PATCH', '', aceita('h1000', SENHA));
  await passa('apagar a prova usada', 'DELETE', 'prova');
  await nega('contar no cartão de outra pessoa', 'PATCH', '', { ...conta('h1000', SENHA), 'cartoes/79988887777': mais1 });
  await nega('a prova de uma hora não serve pra outra', 'PATCH', '', { ...conta('h1000', SENHA), ...prova(SENHA, 'h1400', { tel: '79999991234' }) });
  await nega('contar corte sem senha', 'PATCH', '', conta('h1000', 'errada77'));
  await nega('dar corte pra si mesmo', 'PUT', 'cartoes/79999991234', 1);
  await nega('somar no cartão sem marcar a hora', 'PATCH', '', { 'cartoes/79999991234': mais1, ...prova(SENHA, 'h1000', { tel: '79999991234' }) });
  await passa('contar o corte', 'PATCH', '', conta('h1000', SENHA));
  await passa('apagar a prova', 'DELETE', 'prova');
  await nega('contar o mesmo corte de novo', 'PATCH', '', conta('h1000', SENHA));
  await nega('pular cortes', 'PATCH', '', { 'cartoes/79999991234': 9, ...prova(SENHA, 'h1000', { tel: '79999991234' }) });
  igual('o cartão tem 1 corte', await passa('ler um cartão', 'GET', 'cartoes/79999991234'), 1);
  igual('quem nunca cortou não tem cartão', await passa('ler um cartão vazio', 'GET', 'cartoes/79988887777'), null);

  await passa('pedir outra hora', 'PATCH', '', pede('h1400', { id: HEX('e'), chave: HEX('f') }));
  await nega('apagar o pedido dos outros', 'PATCH', '', larga('h1400', HEX('0')));
  await nega('apagar sem chave', 'DELETE', `agenda/${D}/h1400`);
  await nega('soltar só a hora', 'DELETE', `ocupado/${D}/h1400`);
  await passa('soltar com a chave', 'PATCH', '', larga('h1400', HEX('f')));
  igual('a hora ficou livre', (await passa('ver de novo', 'GET', `ocupado/${D}`))?.h1400, undefined);
  await nega('marcar com uma chave já gasta', 'PATCH', '', pede('h1400', { id: HEX('3'), chave: HEX('f') }));
  await passa('outra pessoa pega a hora', 'PATCH', '', pede('h1400', { id: HEX('1'), chave: HEX('2'), nome: 'Bruno' }));
  await nega('a chave velha não apaga o pedido novo', 'PATCH', '', larga('h1400', HEX('f')));

  // os serviços: barba leva uma hora só, corte e barba leva duas metades que entram e saem juntas
  const dois = (h1, h2, mais = {}) => ({ ...pede(h1, { id: HEX('5'), chave: HEX('6'), servico: 'dois', par: h2, ...mais }), ...pede(h2, { id: HEX('5'), chave: HEX('6'), servico: 'dois', par: h1 }) });
  const apaga = () => passa('apagar a prova', 'DELETE', 'prova');
  await nega('serviço que não existe', 'PATCH', '', pede('h1500', { servico: 'luzes' }));
  await nega('corte e barba numa metade só', 'PATCH', '', pede('h1500', { servico: 'dois', par: 'h1530' }));
  await nega('corte e barba sem dizer a outra metade', 'PATCH', '', pede('h1500', { servico: 'dois' }));
  await nega('barba com outra metade', 'PATCH', '', { ...pede('h1500', { servico: 'barba', par: 'h1530' }), ...pede('h1530', { servico: 'barba', par: 'h1500' }) });
  await nega('metade que é par dela mesma', 'PATCH', '', pede('h1500', { servico: 'dois', par: 'h1500' }));
  await nega('metades com chaves diferentes', 'PATCH', '', dois('h1500', 'h1530', { chave: HEX('7') }));
  await nega('corte e barba com a segunda metade tomada', 'PATCH', '', dois('h1330', 'h1400'));
  await passa('pedir barba', 'PATCH', '', pede('h1700', { id: HEX('8'), chave: HEX('9'), servico: 'barba' }));
  await passa('confirmar a barba', 'PATCH', '', aceita('h1700', SENHA)); await apaga();
  await nega('barba não conta no cartão', 'PATCH', '', conta('h1700', SENHA));
  await passa('pedir corte e barba', 'PATCH', '', dois('h1500', 'h1530'));
  await nega('confirmar a segunda metade', 'PATCH', '', aceita('h1530', SENHA));
  await nega('contar a segunda metade', 'PATCH', '', conta('h1530', SENHA));
  await passa('confirmar o corte e barba', 'PATCH', '', aceita('h1500', SENHA)); await apaga();
  await passa('contar o corte e barba', 'PATCH', '', conta('h1500', SENHA)); await apaga();
  igual('contou um corte só', await passa('ler o cartão', 'GET', 'cartoes/79999991234'), 2);
  await nega('soltar só a primeira metade', 'PATCH', '', larga('h1500', HEX('6')));
  await nega('soltar só a segunda metade', 'PATCH', '', larga('h1530', HEX('6')));
  await nega('soltar as duas com a chave errada', 'PATCH', '', { ...larga('h1500', HEX('0')), ...larga('h1530', HEX('0')) });
  await passa('soltar as duas', 'PATCH', '', { ...larga('h1500', HEX('6')), ...larga('h1530', HEX('6')) });
  const sobra = await passa('ver depois de soltar', 'GET', `ocupado/${D}`);
  igual('as duas ficaram livres', [sobra?.h1500, sobra?.h1530], [undefined, undefined]);
  return erros;
};

if (require.main === module) {
  const { FIREBASE_DATABASE_EMULATOR_HOST: casa } = process.env, ns = 'demo-varanda-default-rtdb', falso = new (require('./_banco.cjs').Banco)();
  const noEmulador = async (m, caminho, corpo, q = {}) => {
    const r = await fetch(`http://${casa}/${caminho}.json?${new URLSearchParams({ ns, ...q })}`, { method: m, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    return { status: r.status, corpo: await r.json().catch(() => null) };
  };
  const noFalso = async (m, caminho, corpo, q = {}) => falso.responde(m, '/' + caminho + '.json', new URLSearchParams(q), corpo === undefined ? '' : JSON.stringify(corpo));
  module.exports(casa ? noEmulador : noFalso).then(erros => {
    console.log(erros.join('\n') || (casa ? 'as regras do banco estão certas' : 'o banco falso está igual às regras')); process.exit(erros.length ? 1 : 0);
  });
}
