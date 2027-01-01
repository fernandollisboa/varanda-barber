// o Firebase em memória, com as regras do database.rules.json. responde(método, caminho, busca, corpo) → { status, corpo }
// o specs/regras.cjs roda os mesmos casos aqui e nas regras de verdade: mexeu numa, mexa na outra
const DIA = /^20\d{2}-[01]\d-[0-3]\d$/, HORA = /^h(09|1[0-8])(00|30)$/, TEL = /^[1-9]\d{9,10}$/, HEX = /^[0-9a-f]{32}$/, SENHA_OK = /^[^.$#[\]/]{6,60}$/;
const campos = (v, ks) => v && typeof v === 'object' && Object.keys(v).sort().join() === ks, ehAgora = v => v?.['.sv'] === 'timestamp';

class Banco {
  constructor() { this.agenda = {}; this.ocupado = {}; this.largou = {}; this.cartoes = {}; this.senhas = new Set(); this.prova = null; this.listagens = 0; this.n = 0; }
  /** um pedido já feito, pros cenários: devolve o que o celular de quem pediu guarda */
  pede(dia, hora, nome, tel = '79999990000') {
    const id = (++this.n).toString(16).padStart(32, '0'), chave = (++this.n).toString(16).padStart(32, '0');
    (this.agenda[dia] ||= {})[hora] = { nome, tel, chave, em: Date.now() }; (this.ocupado[dia] ||= {})[hora] = { id, em: Date.now() };
    return { dia, hora, tel, nome, id, chave };
  }
  tira(dia, hora) { delete this.agenda[dia][hora]; delete this.ocupado[dia][hora]; }
  /** o que mudou numa gravação na raiz: passa inteira ou não passa. null = negado */
  junta(v) {
    const ks = Object.keys(v), partes = ks.map(k => k.split('/')), de = no => partes.filter(p => p[0] === no);
    const [alvo] = [...de('agenda'), ...de('ocupado')]; if (!alvo) return null;
    const [, d, h] = alvo, a = `agenda/${d}/${h}`, o = `ocupado/${d}/${h}`, l = `largou/${d}/${h}`, sao = (...x) => ks.slice().sort().join() === x.sort().join();
    if (!DIA.test(d) || !HORA.test(h)) return null;
    const ped = this.agenda[d]?.[h], ocu = this.ocupado[d]?.[h];
    if (sao(a, o) && v[a] && v[o]) { // marcar
      const p = v[a], q = v[o];
      const certo = !ped && !ocu && campos(p, 'chave,em,nome,tel') && campos(q, 'em,id') && ehAgora(p.em) && ehAgora(q.em) && HEX.test(q.id) && HEX.test(p.chave)
        && p.chave !== this.largou[d]?.[h] && typeof p.nome === 'string' && p.nome.length > 0 && p.nome.length <= 40 && TEL.test(p.tel);
      if (!certo) return null;
      (this.agenda[d] ||= {})[h] = { ...p, em: Date.now() }; (this.ocupado[d] ||= {})[h] = { ...q, em: Date.now() };
      return v;
    }
    if (sao(a, o, l) && v[a] === null && v[o] === null) { // soltar, com a chave de quem marcou
      if (!ped || v[l] !== ped.chave) return null;
      this.tira(d, h); (this.largou[d] ||= {})[h] = v[l];
      return v;
    }
    // confirmar e somar o corte: só com a prova da senha, que não pode já estar lá
    const s = v.prova, senhaCerta = s && !this.prova && ehAgora(s.em) && typeof s.s === 'string' && SENHA_OK.test(s.s) && this.senhas.has(s.s) && s.alvo === `${d} ${h}`;
    if (!senhaCerta || !ocu) return null;
    if (sao(`${o}/ok`, 'prova') && v[`${o}/ok`] === true) { ocu.ok = true; this.prova = s; return v; }
    const c = `cartoes/${s.tel}`;
    if (TEL.test(s.tel) && sao(`${o}/contou`, c, 'prova') && v[`${o}/contou`] === true && v[c]?.['.sv']?.increment === 1 && ocu.ok && !ocu.contou) {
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
