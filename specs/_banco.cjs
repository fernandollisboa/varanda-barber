// o Firebase em memória, com as regras do database.rules.json. responde(método, caminho, busca, corpo) → { status, corpo }
// o specs/regras.cjs roda os mesmos casos aqui e nas regras de verdade: mexeu numa, mexa na outra
const DIA = /^20\d{2}-[01]\d-[0-3]\d$/, HORA = /^h(09|1[0-8])(00|30)$/, TEL = /^[1-9]\d{9,10}$/, HEX = /^[0-9a-f]{32}$/, SENHA_OK = /^[^.$#[\]/]{6,60}$/;
const campos = (v, ks) => v && typeof v === 'object' && Object.keys(v).sort().join() === ks, ehAgora = v => v?.['.sv'] === 'timestamp';

class Banco {
  constructor() { this.agenda = {}; this.ocupado = {}; this.largou = {}; this.cartoes = {}; this.senhas = new Set(); this.prova = null; this.listagens = 0; this.n = 0; }
  /** um pedido já feito, pros cenários: devolve o que o celular de quem pediu guarda */
  pede(dia, hora, nome, tel = '79999990000', servico = '') {
    const id = (++this.n).toString(16).padStart(32, '0'), chave = (++this.n).toString(16).padStart(32, '0');
    const fim = hora.endsWith('00') ? hora.replace(/00$/, '30') : 'h' + String(+hora.slice(1, 3) + 1).padStart(2, '0') + '00', s = servico ? { servico } : {};
    for (const [x, par] of servico === 'dois' ? [[hora, fim], [fim, hora]] : [[hora]]) {
      (this.agenda[dia] ||= {})[x] = { nome, tel, chave, em: Date.now(), ...s, ...(par ? { par } : {}) }; (this.ocupado[dia] ||= {})[x] = { id, em: Date.now() };
    }
    return { dia, hora, tel, nome, id, chave, ...s };
  }
  tira(dia, hora) { delete this.agenda[dia][hora]; delete this.ocupado[dia][hora]; }
  /** o que mudou numa gravação na raiz: passa inteira ou não passa. null = negado */
  junta(v) {
    const ks = Object.keys(v), partes = ks.map(k => k.split('/')), de = no => partes.filter(p => p[0] === no);
    const [alvo] = [...de('agenda'), ...de('ocupado')]; if (!alvo) return null;
    const [, d, h] = alvo, o = `ocupado/${d}/${h}`, sao = (...x) => ks.slice().sort().join() === x.sort().join();
    const hs = de('agenda').map(p => p[2]); // uma hora, ou as duas metades de um corte e barba
    if (!DIA.test(d) || [h, ...hs].some(x => !HORA.test(x))) return null;
    const ocu = this.ocupado[d]?.[h], A = x => `agenda/${d}/${x}`, O = x => `ocupado/${d}/${x}`, L = x => `largou/${d}/${x}`;
    if (hs.length && sao(...hs.flatMap(x => [A(x), O(x)])) && hs.every(x => v[A(x)] && v[O(x)])) { // marcar
      const certo = hs.every(x => {
        const { servico, par, ...p } = v[A(x)], q = v[O(x)], outra = v[A(par)];
        return !this.agenda[d]?.[x] && !this.ocupado[d]?.[x] && campos(p, 'chave,em,nome,tel') && campos(q, 'em,id') && ehAgora(p.em) && ehAgora(q.em) && HEX.test(q.id) && HEX.test(p.chave)
          && p.chave !== this.largou[d]?.[x] && typeof p.nome === 'string' && p.nome.length > 0 && p.nome.length <= 40 && TEL.test(p.tel)
          && [undefined, 'barba', 'dois'].includes(servico) && (servico === 'dois') === (par !== undefined)
          && (par === undefined || (HORA.test(par) && par !== x && outra?.par === x && outra.chave === p.chave));
      });
      if (!certo) return null;
      for (const x of hs) { (this.agenda[d] ||= {})[x] = { ...v[A(x)], em: Date.now() }; (this.ocupado[d] ||= {})[x] = { ...v[O(x)], em: Date.now() }; }
      return v;
    }
    if (hs.length && sao(...hs.flatMap(x => [A(x), O(x), L(x)])) && hs.every(x => v[A(x)] === null && v[O(x)] === null)) { // soltar, com a chave de quem marcou
      if (!hs.every(x => { const p = this.agenda[d]?.[x]; return p && v[L(x)] === p.chave && (!p.par || hs.includes(p.par)); })) return null;
      for (const x of hs) { this.tira(d, x); (this.largou[d] ||= {})[x] = v[L(x)]; }
      return v;
    }
    const ped = this.agenda[d]?.[h];
    // confirmar e somar o corte: só com a prova da senha, que não pode já estar lá
    const s = v.prova, senhaCerta = s && !this.prova && ehAgora(s.em) && typeof s.s === 'string' && SENHA_OK.test(s.s) && this.senhas.has(s.s) && s.alvo === `${d} ${h}`;
    if (!senhaCerta || !ocu) return null;
    if (sao(`${o}/ok`, 'prova') && v[`${o}/ok`] === true && !(ped.par < h)) { ocu.ok = true; this.prova = s; return v; }
    const c = `cartoes/${s.tel}`;
    if (TEL.test(s.tel) && sao(`${o}/contou`, c, 'prova') && v[`${o}/contou`] === true && v[c]?.['.sv']?.increment === 1 && ocu.ok && !ocu.contou && ped.servico !== 'barba') {
      ocu.contou = true; this.cartoes[s.tel] = (this.cartoes[s.tel] || 0) + 1; this.prova = s; return v;
    }
    return null;
  }
  responde(m, caminho, busca, texto) {
    const partes = caminho.replace(/\.json$/, '').split('/').filter(Boolean).map(decodeURIComponent), [raiz, x, y] = partes;
    const json = (status, corpo) => ({ status, corpo }), nega = () => json(401, { error: 'Permission denied' });
    const v = JSON.parse(texto || 'null');
    if (m === 'PATCH' && !partes.length) { const r = this.junta(v || {}); return r ? json(200, r) : nega(); }
    if (m === 'DELETE' && raiz === 'prova' && partes.length === 1) { this.prova = null; return json(200, null); }
    // senhas/<s>: a primeira e única senha do barbeiro (ninguém lê)
    if (raiz === 'senhas' && partes.length === 2 && m === 'PUT') {
      if (this.senhas.size || v !== true || !SENHA_OK.test(x)) return nega();
      this.senhas.add(x); return json(200, true);
    }
    // entradas/<s>: o barbeiro prova a senha
    if (raiz === 'entradas' && partes.length === 2 && m === 'PUT') return this.senhas.has(x) && ehAgora(v) ? json(200, Date.now()) : nega();
    if (m !== 'GET') return nega();
    if (partes.length < 2) { this.listagens++; return nega(); }
    if (raiz === 'ocupado' && DIA.test(x)) return json(200, (y ? this.ocupado[x]?.[y] : this.ocupado[x]) ?? null);
    if (raiz === 'cartoes' && partes.length === 2 && TEL.test(x)) return json(200, this.cartoes[x] ?? null);
    // a agenda, com nome e telefone: só um dia por vez, e com a senha na busca
    const fim = JSON.parse(busca?.get('endAt') || 'null');
    if (raiz === 'agenda' && partes.length === 2 && busca?.get('orderBy') === '"$key"' && /^~~[^.$#[\]/]{6,60}$/.test(fim || '') && this.senhas.has(fim.replaceAll('~~', ''))) return json(200, this.agenda[x] ?? null);
    return nega();
  }
}
module.exports = { Banco, SENHA: 'navalha77' };
