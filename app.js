// @ts-check
// Varanda Barber: o cliente escolhe dia e hora, o barbeiro aceita. Firebase via REST, sem servidor.
// ?admin é a agenda do barbeiro, que só abre com a senha dele.
(() => {
  const DB = 'https://varanda-417d1-default-rtdb.firebaseio.com';
  const BARBEIRO = 'Luique'; // o barbeiro, o único admin
  const ZAP = '557996491143'; // o zap do barbeiro, com DDI, só dígitos
  const INSTA = 'https://www.instagram.com/varanda.barber/';
  // de 30 em 30 minutos, das 9:00 às 18:30 (o último corte acaba 19h). a chave no banco é h + hhmm: h0930
  const HORAS = Array.from({ length: 20 }, (_, i) => 'h' + String(9 + Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? '30' : '00'));
  const MANHA = HORAS.filter(h => h < 'h1300'), TARDE = HORAS.filter(h => h >= 'h1300');
  const DIAS = 6; // quantos dias de trabalho aparecem pro cliente (domingo fecha)

  const $app = /** @type {HTMLElement} */ (document.getElementById('app'));
  // os dois ícones que ajudam: o do zap e o de ok
  const ICONES = {
    zap: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9 10c0 3 2 5 5 5l1.2-1.2-2-1-.9.6c-.8-.4-1.4-1-1.8-1.8l.6-.9-1-2L9 10z"/>',
    ok: '<path d="M20 6 9 17l-5-5"/>',
  };
  const ic = (/** @type {keyof typeof ICONES} */ n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;
  const esc = (/** @type {string} */ s) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const ehDia = (/** @type {string} */ d) => /^20\d{2}-[01]\d-[0-3]\d$/.test(d);
  const ehHora = (/** @type {string} */ h) => /^h(09|1[0-8])(00|30)$/.test(h);

  // o que dá pra marcar. no banco, sem serviço escrito é corte. o de duas metades ocupa a hora escolhida e a seguinte
  /** @typedef {{ nome: string, preco: number, metades: number, corta: boolean }} Servico @type {Record<string, Servico>} */
  const SERVICOS = {
    corte: { nome: 'Corte', preco: 35, metades: 1, corta: true },
    barba: { nome: 'Barba', preco: 25, metades: 1, corta: false },
    dois: { nome: 'Corte e barba', preco: 60, metades: 2, corta: true },
  };
  const servicoDe = (/** @type {any} */ v) => (v?.servico === 'barba' || v?.servico === 'dois' ? SERVICOS[v.servico] : SERVICOS.corte);
  /** os horários que um pedido ocupa: '' quando a segunda metade passa do fim do dia */
  const metades = (/** @type {{ hora: string, servico?: string }} */ v) => (servicoDe(v).metades === 2 ? [v.hora, HORAS[HORAS.indexOf(v.hora) + 1] || ''] : [v.hora]);
  /** quanto a pessoa paga: o prêmio é um corte, então no corte e barba ela ainda paga a barba */
  const valor = (/** @type {any} */ v, gratis = false) => servicoDe(v).preco - (gratis && servicoDe(v).corta ? SERVICOS.corte.preco : 0);
  const reais = (/** @type {number} */ n) => 'R$\u00a0' + n;

  /** o pedido, que só o barbeiro lê, e a hora ocupada, que todo mundo vê e não diz de quem é
   * @typedef {{ nome: string, tel: string, em: number, servico: string, par: string }} Pedido
   * @typedef {{ id: string, ok: boolean, contou: boolean }} Ocupado */
  /** o que vem do banco é hostil: só passa o que tem o formato certo @template T @param {any} v @param {(p: any) => T | null} faz */
  const clean = (v, faz) => {
    /** @type {Record<string, T>} */ const r = {};
    if (!v || typeof v !== 'object') return r;
    for (const [h, p] of Object.entries(v)) { const x = ehHora(h) && p && typeof p === 'object' ? faz(p) : null; if (x) r[h] = x; }
    return r;
  };
  const ehPedido = (/** @type {any} */ p) => (typeof p.nome === 'string' ? { nome: p.nome.slice(0, 40), tel: /^\d{10,11}$/.test(p.tel) ? p.tel : '', em: +p.em || 0, servico: p.servico === 'barba' || p.servico === 'dois' ? p.servico : '', par: typeof p.par === 'string' && ehHora(p.par) ? p.par : '' } : null);
  const ehOcupado = (/** @type {any} */ p) => ({ id: typeof p.id === 'string' ? p.id : '', ok: p.ok === true, contou: p.contou === true });
  /** 32 letras e números sorteados: o id, que diz que o pedido é meu, e a chave, sem a qual ninguém solta o horário */
  const sorteia = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  /** só os números, sem o 55 e o 0 da operadora: a mesma pessoa é sempre o mesmo cartão */
  const telCerto = (/** @type {string} */ t) => t.replace(/\D/g, '').replace(/^0+/, '').replace(/^55(?=\d{10,11}$)/, '');
  /** DDD e celular com o 9, ou fixo. celular sem um número não passa: adivinhar o que falta ia parar no cartão de outra pessoa */
  const ehTel = (/** @type {string} */ t) => /^[1-9]\d(9\d{8}|[2-5]\d{7})$/.test(t);
  const TEL_ERRADO = 'Confere o WhatsApp: DDD e os 9 números';

  // o aparelho: { nome?, tel?, meus: [{ dia, hora, tel, nome, id, chave, servico? }], cartoes: { <tel>: n } o último número lido do banco,
  //   tentou: os pedidos que foram pro banco e ainda não tiveram resposta, soltar: os que é pra tirar de lá,
  //   cortes: [{ dia, hora, id, tel }] os feitos por este celular (a lista na tela), contar: os que passaram e o banco ainda não contou }
  const guarda = () => { try { return JSON.parse(localStorage.getItem('varanda') || '{}') || {}; } catch { return {}; } };
  const grava = (/** @type {any} */ v) => { try { localStorage.setItem('varanda', JSON.stringify(v)); } catch {} };

  const iso = (/** @type {Date} */ d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const rotulo = (/** @type {string} */ dia) => { const [a, m, d] = dia.split('-').map(Number); return `${SEMANA[new Date(a, m - 1, d).getDay()]} ${d}/${m}`; };
  const telBonito = (/** @type {string} */ t) => `(${t.slice(0, 2)}) ${t.slice(2, -4)}-${t.slice(-4)}`;
  const hhDe = (/** @type {string} */ h) => +h.slice(1, 3) + ':' + h.slice(3);
  const minutos = (/** @type {string} */ h) => +h.slice(1, 3) * 60 + +h.slice(3);
  const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  // o cliente não vê hoje depois do último horário. o barbeiro vê, e mais um dia, pra alcançar o último do cliente
  const proximosDias = (/** @type {boolean} */ cliente = false) => {
    const quantos = cliente ? DIAS : DIAS + 1;
    const r = [], d = new Date();
    if (cliente && agoraMin() >= minutos(HORAS[HORAS.length - 1])) d.setDate(d.getDate() + 1);
    d.setHours(12);
    while (r.length < quantos) { if (d.getDay() !== 0) r.push(iso(d)); d.setDate(d.getDate() + 1); }
    return r;
  };

  // "hoje, ter 10/3", "amanhã, qua 11/3" ou só "qui 12/3"
  const apelido = (/** @type {string} */ dia) => { const d = new Date(), hoje = iso(d); d.setDate(d.getDate() + 1); return dia === hoje ? 'hoje' : dia === iso(d) ? 'amanhã' : ''; };
  const porExtenso = (/** @type {string} */ dia) => (apelido(dia) ? apelido(dia) + ', ' : '') + rotulo(dia);

  /** internet que travou vira erro em 15 s, em vez de deixar a pessoa esperando */
  const banco = (/** @type {string} */ caminho, /** @type {RequestInit} */ o = {}, busca = '') => {
    const c = new AbortController(); setTimeout(() => c.abort(), 15000);
    return fetch(`${DB}/${caminho}.json${busca}`, { signal: c.signal, ...o });
  };
  const AGORA = { '.sv': 'timestamp' }; // o relógio do banco
  /** várias gravações numa só: ou entram todas, ou nenhuma @param {Record<string, any>} v */
  const junto = v => banco('', { method: 'PATCH', body: JSON.stringify(v) });
  // sem resposta boa do banco, dá erro: horário que não deu pra ler nunca aparece como livre
  const le = async (/** @type {string} */ caminho, busca = '') => {
    const r = await banco(caminho, {}, busca);
    if (!r.ok) throw Object.assign(new Error('banco: ' + r.status), { status: r.status });
    return r.json();
  };
  const leOcupado = async (/** @type {string} */ dia) => clean(await le(`ocupado/${dia}`), ehOcupado);

  // ---------- cliente ----------
  // o dia e a hora numa tela só; nome e zap na gaveta que sobe. com pedido em aberto, só o pedido na tela
  const $modal = /** @type {HTMLElement} */ (document.getElementById('modal'));
  const $ = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (document.getElementById(id));
  let dia = '', hora = '', aviso = '', remarcando = false, tocouDia = false, semVer = false;
  /** o que a gaveta aberta vai marcar: a tela atrás pode mudar, isto não */ let escolha = { dia: '', hora: '', id: '', chave: '' };
  let semCartao = false; // a última leitura do cartão falhou
  let trocaTel = false; // a pessoa pediu pra ver o cartão de outro número
  let vendo = ''; // o outro número, só pra ver o cartão: o pedido continua indo com o de sempre
  let aba = 'marcar'; // a parte do app na tela: marcar, fidelidade ou barbearia
  let leuMeu = false; // antes da primeira resposta não dá pra saber se já tem pedido, então não se oferece horário
  let vez = 0; // só a última leitura do pedido desenha a tela
  let volta = 0, pintouEm = ''; // a última volta pro app, e o dia em que a tela foi desenhada (hoje e amanhã mudam)
  /** @type {{ dia: string, hora: string, nome: string, tel: string, servico: string, ok: boolean } | null} */ let meu = null;
  /** as horas ocupadas de cada dia: sem a chave ainda tá lendo, null não deu pra ler @type {Record<string, Record<string, Ocupado> | null>} */
  const agenda = {};
  const leDia = async (/** @type {string} */ d) => { agenda[d] = await leOcupado(d).catch(() => null); };
  const passou = (/** @type {string} */ d, /** @type {string} */ h) => { const hoje = iso(new Date()); return d < hoje || (d === hoje && minutos(h) <= agoraMin()); };
  const livre = (/** @type {string} */ d, /** @type {string} */ h) => !!agenda[d] && !agenda[d][h] && !passou(d, h);
  const cabe = (/** @type {string} */ d, /** @type {{ hora: string, servico?: string }} */ v) => metades(v).every(h => h && livre(d, h));
  const vagas = (/** @type {string} */ d, hs = HORAS) => hs.filter(h => livre(d, h)).length;
  const nVagas = (/** @type {number} */ n) => (n === 0 ? 'lotado' : n === 1 ? '1 livre' : n + ' livres');

  /** o corte já terminou */
  const acabou = (/** @type {{ dia: string, hora: string, servico?: string }} */ v) => { const hoje = iso(new Date()); return v.dia < hoje || (v.dia === hoje && minutos(v.hora) + 30 * servicoDe(v).metades <= agoraMin()); };
  /** o pedido em aberto deste aparelho, se ainda vale: de hoje em diante, e se for hoje, a hora não passou */
  async function meuPedido() {
    const ultimo = (guarda().meus || []).slice(-1)[0];
    if (!ultimo || !ehDia(ultimo.dia) || !ehHora(ultimo.hora) || acabou(ultimo)) return null;
    const o = (await leOcupado(ultimo.dia))[ultimo.hora];
    // sem o meu id, o meu saiu e outra pessoa pegou a hora
    return o && o.id === ultimo.id ? { dia: ultimo.dia, hora: ultimo.hora, nome: ultimo.nome || guarda().nome || '', tel: ultimo.tel || '', servico: ultimo.servico || '', ok: o.ok } : null;
  }

  // ---------- fidelidade: o cartão é do WhatsApp da pessoa e mora no banco (cartoes/<número>), só com o número de cortes.
  // quem soma é a agenda do barbeiro, com a senha dele, depois que o corte confirmado passa. até lá, este celular já mostra
  const valido = (/** @type {any} */ v) => !!v && ehDia(v.dia) && ehHora(v.hora) && !!v.id;
  const mesmo = (/** @type {any} */ a, /** @type {any} */ b) => a.id === b.id;
  const cortes = () => /** @type {{ dia: string, hora: string, id: string, tel: string, servico?: string, gratis?: boolean }[]} */ ((guarda().cortes || []).filter(valido));
  const contar = () => /** @type {{ dia: string, hora: string, id: string, tel: string, servico?: string, feito?: boolean }[]} */ ((guarda().contar || []).filter(valido));
  const PREMIO = 10; // com 10 cortes o próximo é grátis; depois do grátis o cartão recomeça do zero
  const meuTel = () => vendo || (ehTel(guarda().tel || '') ? guarda().tel : '');
  /** os cortes de um WhatsApp: os do banco e os confirmados que a agenda ainda não somou. null: nunca deu pra ler */
  const total = (tel = meuTel()) => {
    const n = (guarda().cartoes || {})[tel];
    return Number.isInteger(n) ? n + contar().filter(v => v.feito && v.tel === tel).length : null;
  };
  const noCartao = (tel = meuTel()) => (total(tel) || 0) % (PREMIO + 1);
  const temPraConferir = (tel = meuTel()) => contar().some(v => !v.feito && v.tel === tel && servicoDe(v).corta); // um corte que já passou e o barbeiro não confirmou
  const ganhou = (tel = meuTel()) => noCartao(tel) === PREMIO && !temPraConferir(tel);
  /** o pedido que já passou sai de meus e entra na fila de conferir, antes que um pedido novo tome o lugar dele */
  const guardaPassado = () => {
    const g = guarda(), u = (g.meus || []).slice(-1)[0];
    if (!valido(u) || !acabou(u)) return;
    g.contar = [...contar().filter(v => !mesmo(v, u)), u]; g.meus = [];
    grava(g);
  };
  /** o relógio do celular tava adiantado e um pedido que ainda vai acontecer foi parar na fidelidade: volta a valer */
  const devolveFuturo = () => {
    const g = guarda(), u = contar().filter(v => !acabou(v)).slice(-1)[0];
    if (!u || (g.meus || []).length) return false;
    g.meus = [{ ...u, feito: undefined }]; g.contar = contar().filter(v => !mesmo(v, u)); g.cortes = cortes().filter(v => !mesmo(v, u));
    grava(g);
    return true;
  };
  async function contaCortes() {
    if (devolveFuturo() && leuMeu) { leuMeu = false; pintaHoras(); cliente(); } // com o app já aberto, os horários saem da tela até o pedido ser lido
    guardaPassado();
    const ganhei = () => !!meu && ganhou(meu.tel), antes = ganhei(), tels = [...new Set([meuTel(), ...(guarda().meus || []), ...contar()].map(v => v.tel || v).filter(t => typeof t === 'string' && ehTel(t)))];
    // o cartão primeiro: se a agenda somar entre uma leitura e outra, falta um por um instante, nunca sobra
    /** @type {Record<string, number>} */ const li = {};
    await Promise.all(tels.map(t => le(`cartoes/${t}`).then(v => { li[t] = Number.isInteger(v) && v >= 0 ? v : 0; }, () => {})));
    const d = new Date(); d.setDate(d.getDate() - 7); const semana = iso(d); // o barbeiro ainda pode confirmar atrasado
    /** @type {Record<string, Ocupado | null | undefined>} */ const visto = {};
    for (const v of contar()) visto[v.id] = await leOcupado(v.dia).then(os => os[v.hora] || null, () => undefined);
    const g = guarda();
    semCartao = !(meuTel() in li);
    g.cartoes = { ...g.cartoes, ...li }; delete g.cartao;
    grava(g);
    for (const v of contar()) {
      const o = visto[v.id];
      if (o === undefined) continue; // sem internet, ou entrou agora na fila: fica pra próxima
      const g = guarda(), meuMesmo = !!o && o.id === v.id, foi = meuMesmo && o.ok && acabou(v) && servicoDe(v).corta; // barba não conta
      // no banco já conta: sai da fila. senão espera a agenda somar; sem confirmar em 7 dias, não foi corte
      const fica = meuMesmo && !o.contou && (foi || v.dia >= semana);
      // o banco já somou este: se era o grátis, o cartão voltou pro zero
      const gratis = o?.contou ? !!total(v.tel) && noCartao(v.tel) === 0 : noCartao(v.tel) === PREMIO;
      g.contar = contar().filter(x => !mesmo(x, v)).concat(fica ? [{ ...v, ...(foi ? { feito: true } : {}) }] : []);
      if (foi && !cortes().some(x => mesmo(x, v))) g.cortes = [...cortes(), { dia: v.dia, hora: v.hora, id: v.id, tel: v.tel, ...(v.servico ? { servico: v.servico } : {}), ...(gratis ? { gratis: true } : {}) }];
      grava(g);
    }
    if (aba === 'fidelidade') repinta();
    else if (aba === 'marcar' && meu && !remarcando && antes !== ganhei()) pinta(); // o recado do WhatsApp fala do corte grátis
  }

  /** chegou novidade: desenha de novo, menos debaixo de quem tá digitando o número */
  const repinta = () => { if (!$('meuTel') || (!$('meuTel').value && document.activeElement !== $('meuTel'))) pinta(); };

  /** entra: se a tela chega de lado; quem já desenhou o pedido antes de ler não repete */
  async function cliente(entra = true) {
    // sem internet não dá pra dizer que o pedido sumiu: fica o último que a tela sabia, ou o aviso de que não deu pra ver
    const minha = ++vez, antes = JSON.stringify(meu), li = await meuPedido().catch(() => undefined);
    if (minha !== vez) return;
    leuMeu = true;
    if (li !== undefined) meu = li;
    semVer = li === undefined && !meu;
    if (!meu) remarcando = false;
    if (!entra && meu && JSON.stringify(meu) === antes) return; // já tá na tela: não redesenha debaixo do dedo
    if (semVer || (meu && !remarcando)) return pinta(entra && aba === 'marcar');
    await abreAgenda();
  }

  /** a tela de marcar: aparece na hora e se completa quando o banco responde, já no primeiro dia com vaga */
  async function abreAgenda() {
    const dias = proximosDias(true);
    if (!dias.includes(dia)) dia = dias[0];
    hora = ''; tocouDia = false;
    for (const d of dias) delete agenda[d];
    pintaHoras(true);
    const lendo = dias.map(leDia);
    await lendo[dias.indexOf(dia)];
    pintaHoras();
    await Promise.all(lendo);
    const pula = !tocouDia && !hora && !vagas(dia);
    if (pula) dia = dias.find(d => vagas(d)) || dia;
    pintaHoras();
    if (pula) $app.querySelector('[data-dia][aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  /** o app ficou aberto e a pessoa voltou: as horas andaram e alguém pode ter marcado */
  async function volteiPraTela() {
    if (!$modal.hidden) return;
    contaCortes(); achaTentativas();
    if (semVer) return cliente();
    if (meu && !remarcando) return confereMeu();
    const dias = proximosDias(true);
    if (!dias.includes(dia)) return abreAgenda();
    await Promise.all(dias.map(leDia));
    confere();
  }
  /** voltou com o pedido na tela: o barbeiro pode ter confirmado. só redesenha se mudou, e sem internet fica como estava */
  async function confereMeu() {
    if (pintouEm !== iso(new Date())) repinta();
    const minha = vez, minhaVolta = ++volta, li = await meuPedido().catch(() => undefined);
    if (minha !== vez || minhaVolta !== volta || li === undefined || remarcando || !$modal.hidden) return;
    if (!li) return cliente(); // o pedido saiu ou a hora passou
    const mudou = JSON.stringify(li) !== JSON.stringify(meu);
    meu = li;
    if (mudou) repinta();
  }
  /** chegou leitura nova: a hora escolhida só cai se saiu, e nunca com a gaveta aberta */
  const confere = () => {
    if (!$modal.hidden) return;
    if (hora && !livre(dia, hora)) hora = '';
    if (!meu || remarcando) pintaHoras();
  };
  /** a hora que a pessoa queria não dá mais: diz por quê, à vista e em voz alta */
  const perdeu = (/** @type {string} */ porque) => {
    hora = ''; aviso = porque; fechaGaveta(true);
    if (proximosDias(true).includes(dia)) pinta(); else abreAgenda(); // virou o dia com o app aberto
    $('aviso')?.focus();
  };

  const telaMarcar = () => {
    const leu = dia in agenda;
    const botaoDia = (/** @type {string} */ d) => `<button data-dia="${d}" aria-pressed="${d === dia}" aria-label="${porExtenso(d)}${agenda[d] ? ', ' + nVagas(vagas(d)) : ''}"><small>${apelido(d) === 'hoje' ? 'hoje' : rotulo(d).slice(0, 3)}</small>${+d.slice(8)}<i>${agenda[d] ? nVagas(vagas(d)) : '&nbsp;'}</i></button>`;
    const turno = (/** @type {string} */ nome, /** @type {string[]} */ hs) => `<h2>${nome}<span>${!leu ? '' : hs.every(h => passou(dia, h)) ? 'já passou' : nVagas(vagas(dia, hs))}</span></h2>
      <div class="horas${leu ? '' : ' lendo'}">${hs.map(h => `<button data-hora="${h}" aria-pressed="${h === hora}"${livre(dia, h) ? '' : ' disabled'}>${hhDe(h)}</button>`).join('')}</div>`;
    return `<h1>${remarcando ? 'Remarcar horário' : 'Marcar horário'}</h1>
      <div class="dias">${proximosDias(true).map(botaoDia).join('')}</div>
      <div class="painel"><p class="erro" id="aviso" role="status" tabindex="-1">${aviso}</p>${agenda[dia] === null
        ? '<p>Não deu pra ver os horários. Confere a internet.</p><button class="claro" id="denovo">Tentar de novo</button>'
        : `<div class="palco"><div class="lado">${turno('Manhã', MANHA)}${turno('Tarde', TARDE)}</div></div>`}
        ${remarcando ? '<button class="claro" id="volta">Deixar como está</button>' : ''}</div>
      ${hora ? `<div class="escolhida"><b>${hhDe(hora)}<small>${porExtenso(dia)}</small></b><button class="principal" id="marcar">Marcar</button></div>` : ''}`;
  };

  const telaLendo = () => '<h1>Um instante</h1><div class="painel"><p>Vendo seu horário.</p></div>';

  const telaSemVer = () => `<h1>Seu pedido</h1>
      <div class="painel"><p>Não deu pra ver seu pedido. Confere a internet.</p><button class="claro" id="denovo">Tentar de novo</button></div>`;

  /** ', até 11:30' no que passa de meia hora */
  const ateQuando = (/** @type {{ hora: string, servico?: string }} */ v) => { const f = minutos(v.hora) + 30 * servicoDe(v).metades; return servicoDe(v).metades > 1 ? `, até ${Math.floor(f / 60)}:${String(f % 60).padStart(2, '0')}` : ''; };
  // o pedido em aberto, como um passe
  const telaPedido = (/** @type {{ dia: string, hora: string, nome: string, tel: string, servico: string, ok: boolean }} */ m, gratis = ganhou(m.tel) && !acabou(m) && servicoDe(m).corta) => `<h1>${m.ok ? 'Tá marcado' : 'Quase lá'}</h1>
      <div id="meu"><section class="passe"><div class="cima"><span class="marca" aria-hidden="true"></span>${porExtenso(m.dia)}${ateQuando(m)}<b class="quando">${hhDe(m.hora)}</b>${esc(m.nome)} · ${servicoDe(m).nome}${!gratis ? ' · ' + reais(valor(m)) : valor(m, true) ? ` · ${reais(valor(m, true))}, com o corte grátis` : ' grátis'}</div>
        <p class="status ${m.ok ? 'ok' : 'espera'}">${m.ok ? `${ic('ok')} Confirmado` : `Falta o ${BARBEIRO} confirmar`}</p></section>
      <div class="acoes"><a class="botao principal" id="zap" target="_blank" rel="noopener" href="https://wa.me/${ZAP}?text=${encodeURIComponent(
        `Oi! Pedi ${servicoDe(m).nome.toLowerCase()} na Varanda Barber ${rotulo(m.dia)} às ${hhDe(m.hora)} (${m.nome}). ${gratis ? 'É o meu corte grátis da fidelidade. ' : ''}Aceita aqui: ${location.origin}${location.pathname}?admin&pedido=${m.dia}/${m.hora}`,
      )}">${ic('zap')} ${m.ok ? 'Falar' : 'Avisar'} no WhatsApp</a>
      <button class="link" id="remarca">Remarcar</button></div></div>`;

  const telaFidelidade = () => {
    const tel = meuTel(), t = total(), cs = cortes().filter(c => c.tel === tel).sort((a, b) => (a.dia + a.hora < b.dia + b.hora ? 1 : -1)), nome = tel === guarda().tel ? guarda().nome || '' : '';
    if (!tel || trocaTel) return `<h1>Fidelidade</h1>
      <div class="painel"><p>Com ${PREMIO} cortes, o próximo é grátis. Põe seu WhatsApp pra ver seu cartão.</p>
        <form id="verCartao" novalidate><label>Seu WhatsApp, com DDD<input id="meuTel" type="tel" inputmode="numeric" maxlength="20" autocomplete="tel-national"></label>
        <button class="principal">Ver meu cartão</button><p class="erro" id="erroTel" role="alert"></p></form></div>`;
    const n = noCartao(), falta = PREMIO - n;
    const premio = temPraConferir() ? 'Seu último corte espera confirmação' : `${ic('ok')} ${meu && meu.tel === tel && !acabou(meu) && servicoDe(meu).corta ? `O corte de ${rotulo(meu.dia)} é grátis` : 'O próximo é grátis'}`;
    return `<h1>Fidelidade</h1>
      <section class="passe fiel"><div class="cima"><span class="marca" aria-hidden="true"></span><span class="nome">${esc(nome) || 'Seu cartão'}</span><b class="quando">${t === null ? '…' : n}</b>de ${PREMIO} cortes
        <div class="selos" aria-hidden="true">${Array.from({ length: PREMIO }, (_, i) => `<i${i < n ? ' class="feito"' : ''}></i>`).join('')}</div></div>
        <p class="status${ganhou() ? ' ok' : ''}">${t === null ? (semCartao ? 'Não deu pra ver seu cartão. Confere a internet.' : 'Buscando seu cartão') : falta ? `${falta === 1 ? 'Falta 1 corte' : `Faltam ${falta} cortes`} pro seu corte grátis` : premio}</p></section>
      <p class="nota">Cada corte confirmado entra aqui depois do horário. Com ${PREMIO}, o próximo é grátis.</p>
      <p class="nota">O cartão é do WhatsApp ${telBonito(tel)}: em outro celular, é só pôr o número. <button class="link" id="trocaTel">Trocar número</button></p>
      <div class="resto">${cs.length ? `<ul class="cortes">${cs.map(c => `<li>${c.gratis ? 'Corte grátis' : servicoDe(c).nome}<span>${rotulo(c.dia)}/${c.dia.slice(0, 4)}</span></li>`).join('')}</ul>` : ''}</div>`;
  };

  const telaBarbearia = () => `<h1>Barbearia</h1>
      <img class="lugar" src="varanda-toda.webp" width="739" height="925" alt="A varanda onde fica a barbearia, com a cadeira, os espelhos e as plantas">
      <dl class="info"><dt>Quem corta</dt><dd>${BARBEIRO}</dd><dt>Serviços</dt><dd>${Object.values(SERVICOS).map(s => `${s.nome}, ${reais(s.preco)}`).join('<br>')}</dd><dt>Aberta</dt><dd>Segunda a sábado, das 9h às 19h</dd></dl>
      <div class="acoes resto"><a class="botao principal" target="_blank" rel="noopener" href="https://wa.me/${ZAP}">${ic('zap')} Falar no WhatsApp</a>
      <a class="botao claro" target="_blank" rel="noopener" href="${INSTA}">Ver mais no Instagram</a></div>`;

  /** @type {Record<string, () => string>} */
  const TELAS = { fidelidade: telaFidelidade, barbearia: telaBarbearia, marcar: () => (!leuMeu ? telaLendo() : semVer ? telaSemVer() : meu && !remarcando ? telaPedido(meu) : telaMarcar()) };
  const $barra = document.getElementById('barra'); // falta se o celular guardou o index.html de antes da barra
  const pintaBarra = () => {
    for (const b of $barra?.querySelectorAll('button') || []) { const nesta = b.dataset.aba === aba; if (nesta) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    const nome = $barra?.querySelector('[data-aba=marcar] span'); if (nome) nome.textContent = meu && !remarcando ? 'Meu horário' : 'Horários';
  };
  /** leitura dos horários só mexe na tela dos horários: quem tá na fidelidade ou na barbearia não perde o toque */
  const pintaHoras = (entra = false) => { if (aba === 'marcar') pinta(entra); else pintaBarra(); };

  /** desenha a tela; entra = tela nova (anima e começa do topo), senão guarda a rolagem e o foco */
  function pinta(entra = false) {
    pintouEm = iso(new Date());
    document.body.classList.toggle('dentro', aba !== 'marcar');
    const rola = scrollY, lado = $app.querySelector('.dias')?.scrollLeft || 0;
    const f = /** @type {HTMLElement} */ (document.activeElement), chave = f?.id ? '#' + f.id : ['dia', 'hora'].filter(k => f?.dataset?.[k]).map(k => `[data-${k}="${f.dataset[k]}"]`)[0];
    $app.innerHTML = `<div class="tela${entra ? ' entra' : ''}">${TELAS[aba]()}</div>`;
    pintaBarra();
    if (!entra) { const l = $app.querySelector('.dias'); if (l) l.scrollLeft = lado; }
    if (scrollY !== (entra ? 0 : rola)) scrollTo(0, entra ? 0 : rola);
    if (chave) /** @type {HTMLElement | null} */ (document.querySelector(chave))?.focus({ preventScroll: true });
  }

  /** outro dia: os horários de antes saem por um lado e os novos entram pelo lado do dia tocado */
  function trocaDia(/** @type {string} */ novo) {
    const lado = Math.sign(novo.localeCompare(dia)), velho = /** @type {HTMLElement | null} */ ($app.querySelector('.lado')?.cloneNode(true)), lido = JSON.stringify(agenda[novo]);
    dia = novo; hora = ''; aviso = ''; tocouDia = true;
    pinta();
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, nova = $app.querySelector('.lado'), dura = { duration: 300, easing: 'cubic-bezier(.2, .8, .3, 1)' };
    const anda = lado && nova && !calmo && 'animate' in nova;
    if (lado) $app.querySelector('[data-dia][aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calmo ? 'auto' : 'smooth' });
    if (anda) {
      nova.animate([{ transform: `translateX(${lado * 60}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], dura);
      if (velho) { // só de enfeite: ninguém toca nem ouve
        velho.classList.add('sai'); velho.inert = true; velho.setAttribute('aria-hidden', 'true'); nova.after(velho);
        velho.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-lado * 60}%)`, opacity: 0 }], { ...dura, fill: 'forwards' }).onfinish = () => velho.remove();
      }
    }
    // alguém pode ter marcado. se mudou, desenha de novo, mas só quando parar de andar
    Promise.all([leDia(novo), new Promise(r => setTimeout(r, anda ? dura.duration : 0))]).then(() => { if (JSON.stringify(agenda[novo]) !== lido) confere(); });
  }

  // a gaveta de confirmar: nome e zap, que o aparelho lembra. aberta, o resto da página fica fora do alcance
  const fundo = (/** @type {boolean} */ parado) => { for (const e of [document.querySelector('header'), $app, $barra]) e?.toggleAttribute('inert', parado); document.body.classList.toggle('parado', parado); };
  function abreGaveta() {
    const g = guarda();
    escolha = { dia, hora, id: sorteia(), chave: sorteia() };
    // remarcando, já vem o serviço do pedido; se ele não cabe nesta hora, a pessoa escolhe outro em vez de ser trocado calado
    const era = remarcando ? (g.meus || []).slice(-1)[0]?.servico || 'corte' : 'corte';
    // por que o serviço não cabe: a pessoa entende e escolhe outra hora
    const motivo = (/** @type {string} */ servico) => { const [a, b] = metades({ hora, servico }); return b === '' ? 'fecha às 19h' : b && livre(dia, a) ? `${hhDe(b)} ${remarcando && agenda[dia]?.[b]?.id === (g.meus || []).slice(-1)[0]?.id ? 'é o seu' : 'ocupado'}` : 'não cabe aqui'; };
    const opcoes = Object.entries(SERVICOS).map(([servico, s]) => { const da = cabe(dia, { hora, servico });
      return `<label><input type="radio" name="servico" value="${servico}"${da ? '' : ' disabled'}${da && servico === era ? ' checked' : ''}><span>${s.nome}<b>${reais(s.preco)}</b><small>${!da ? motivo(servico) : s.metades > 1 ? '1 hora' : '30 min'}</small></span></label>`; }).join('');
    $modal.innerHTML = `<form class="gaveta" role="dialog" aria-modal="true" aria-labelledby="titulo" novalidate><button type="button" class="fecha" id="fecha" aria-label="fechar"></button>
      <h2 id="titulo">${porExtenso(dia)} às ${hhDe(hora)}</h2>
      <fieldset class="servicos"><legend>Serviço</legend>${opcoes}</fieldset>
      <label>Seu nome<input id="nome" maxlength="40" autocomplete="given-name" value="${esc(g.nome || '')}"></label>
      <label>Seu WhatsApp, com DDD<input id="tel" type="tel" inputmode="numeric" maxlength="20" autocomplete="tel-national" value="${esc(g.tel || '')}"></label>
      <button class="principal" id="confirma">Confirmar</button><p class="erro" id="erro" role="alert"></p></form>`;
    $modal.hidden = false; fundo(true);
    (g.nome ? (g.tel ? $('confirma') : $('tel')) : $('nome')).focus();
  }
  /** gravando o pedido ela não fecha no toque, só quando a resposta chega (sempre) */
  const fechaGaveta = (sempre = false) => { if ($modal.hidden || (!sempre && $('confirma').disabled)) return; $modal.hidden = true; $modal.innerHTML = ''; fundo(false); largaTentativa(escolha.id); $('marcar')?.focus(); };
  const erro = (/** @type {string} */ t) => ($('erro').textContent = t);

  async function confirma() {
    const nome = $('nome').value.trim();
    const tel = telCerto($('tel').value);
    const servico = /** @type {HTMLInputElement | null} */ ($modal.querySelector('[name=servico]:checked'))?.value;
    if (!servico) return erro('Escolhe o serviço');
    if (!nome) return erro('Falta o nome');
    if (!tel) return erro('Falta o WhatsApp com DDD');
    if (!ehTel(tel)) return erro(TEL_ERRADO);
    const g = guarda(); g.nome = nome; g.tel = tel; grava(g);
    vendo = '';
    // um toque só: enquanto grava, o botão não responde
    // e o serviço não muda mais: a resposta pode se perder com o pedido já gravado. pra trocar, fecha e abre de novo
    $('confirma').disabled = true; erro('');
    /** @type {HTMLFieldSetElement} */ ($modal.querySelector('.servicos')).disabled = true;
    await marca(nome, tel, servico === 'corte' ? '' : servico);
  }

  async function marca(/** @type {string} */ nome, /** @type {string} */ tel, /** @type {string} */ servico) {
    const { dia: d, hora: h } = escolha; let { id, chave } = escolha, s = servico ? { servico } : {};
    if (passou(d, h)) return perdeu('Esse horário já passou, escolhe outro');
    // se a resposta se perder, este celular ainda sabe a chave do que pode ter ficado gravado
    { const g = guarda(); g.tentou = [...tentou().filter(t => t.id !== id), { dia: d, hora: h, tel, nome, id, chave, ...s, em: Date.now() }]; grava(g); }
    /** @type {Record<string, any>} */ const v = {}, hs = metades({ hora: h, ...s });
    for (const x of hs) { const par = hs.find(y => y !== x); v[`agenda/${d}/${x}`] = { nome, tel, chave, em: AGORA, ...s, ...(par ? { par } : {}) }; v[`ocupado/${d}/${x}`] = { id, em: AGORA }; }
    const r = await junto(v).catch(() => null);
    const semRede = () => { $('confirma').disabled = false; erro('Sem conexão, tenta de novo'); };
    if (!r || (!r.ok && r.status !== 401)) return semRede();
    if (!r.ok) {
      await leDia(d);
      if (!agenda[d]) return semRede();
      // a resposta de antes pode ter se perdido com o pedido já gravado: se quem tá na hora sou eu, valeu
      // (ou foi a outra aba deste celular)
      const dono = agenda[d]?.[h]?.id, outra = (guarda().meus || []).slice(-1)[0];
      const minhaOutra = !!outra?.id && hs.some(x => agenda[d]?.[x]?.id === outra.id);
      if (minhaOutra && outra.dia === d && outra.hora === h) { ({ id, chave } = outra); s = outra.servico ? { servico: outra.servico } : {}; }
      if (dono !== id) { const g = guarda(); g.tentou = tentou().filter(t => t.id !== id); grava(g);
        perdeu(dono || servico !== 'dois' ? 'Esse horário acabou de sair, escolhe outro' : 'O horário seguinte acabou de sair, e não cabe mais 1 hora aqui');
        return minhaOutra ? cliente() : undefined; } // a outra aba marcou aqui do lado: mostra o pedido dela
    }
    if (!remarcando) guardaPassado(); // o corte de antes, com o app aberto desde então, ainda conta
    // o pedido novo fica guardado antes de tudo; o horário velho só sai depois
    const g = guarda(), velho = (g.meus || []).slice(-1)[0], ehNovo = (/** @type {any} */ v) => v.dia === d && v.hora === h;
    g.tentou = tentou().filter(t => t.id !== escolha.id);
    g.meus = [{ dia: d, hora: h, tel, nome, id, chave, ...s }];
    g.soltar = (g.soltar || []).filter((/** @type {any} */ v) => !ehNovo(v));
    if (remarcando && meu && velho && !ehNovo(velho)) g.soltar.push(velho);
    grava(g);
    meu = { dia: d, hora: h, nome, tel, servico: s.servico || '', ok: false };
    remarcando = semVer = false; hora = '';
    fechaGaveta(true);
    pinta(true); // já mostra o pedido: com internet lenta, os horários ficavam na tela e dava pra marcar de novo
    await cliente(false);
    contaCortes();
    await soltaVelhos();
  }

  const tentou = () => /** @type {any[]} */ ((Array.isArray(guarda().tentou) ? guarda().tentou : []).filter(valido));
  /** fechou a gaveta de um pedido que ficou sem resposta: se ele chegou no banco, a hora volta a ficar livre */
  function largaTentativa(/** @type {string} */ id) {
    const t = tentou().find(t => t.id === id);
    if (!t) return;
    const g = guarda(); g.tentou = tentou().filter(t => t.id !== id); g.soltar = [...(g.soltar || []), t]; grava(g);
    soltaVelhos().then(() => leDia(t.dia)).then(confere);
  }
  /** o app fechou no meio de um pedido: se ele chegou no banco é o pedido da pessoa, a não ser que ela já tenha outro.
   * o de menos de 20 s pode tá a caminho, noutra aba */
  async function achaTentativas() {
    for (const t of tentou().filter(t => Date.now() - t.em > 20000).reverse()) { // o último que a pessoa quis vale primeiro
      const o = await leOcupado(t.dia).catch(() => null);
      if (!o || !$modal.hidden || !tentou().some(x => mesmo(x, t))) continue;
      guardaPassado();
      const g = guarda(), minha = o[t.hora]?.id === t.id, nova = minha && !(g.meus || []).length;
      g.tentou = tentou().filter(x => !mesmo(x, t));
      if (nova) g.meus = [t]; else if (minha) g.soltar = [...(g.soltar || []), t];
      grava(g);
      if (nova) { leuMeu = false; pintaHoras(); cliente(); }
    }
    await soltaVelhos();
  }

  // remarcou e o horário velho não saiu do banco (caiu a internet): tenta de novo na próxima visita. só sai com a chave
  // daquele pedido, que mora neste celular, e só se o id ainda é o dele: nunca um pedido novo no mesmo horário
  async function soltaVelhos() {
    const lista = () => /** @type {{ dia: string, hora: string, id: string, chave: string, servico?: string }[]} */ ((guarda().soltar || []).filter(valido));
    for (const v of lista()) {
      try {
        if ((await leOcupado(v.dia))[v.hora]?.id === v.id) {
          /** @type {Record<string, any>} */ const sai = {};
          for (const h of metades(v)) Object.assign(sai, { [`agenda/${v.dia}/${h}`]: null, [`ocupado/${v.dia}/${h}`]: null, [`largou/${v.dia}/${h}`]: v.chave });
          if (!(await junto(sai)).ok) continue;
        }
        const g = guarda(); g.soltar = lista().filter(x => !mesmo(x, v)); grava(g);
      } catch {}
    }
  }

  // ---------- barbeiro ----------
  // a senha do Luique mora só no banco, como chave de senhas/ (ninguém lê esse nó). o link ?admin&criar cria a primeira e
  // única; depois, entrar é provar a senha gravando em entradas/<senha>. nome e telefone (agenda/<dia>) só se lê mandando
  // a senha na busca, e confirmar ou somar um corte leva junto a prova = { s: senha, em: agora, alvo }, na mesma gravação
  const senhaOk = (/** @type {string} */ s) => s.length >= 6 && s.length <= 60 && !/[.$#[\]/]|~~/.test(s);
  const minhaSenha = () => guarda().senha || '';
  const prova = (/** @type {string} */ s) =>
    banco(`entradas/${encodeURIComponent(s)}`, { method: 'PUT', body: JSON.stringify({ '.sv': 'timestamp' }) }).then(r => r.ok, () => false);

  function portaria(/** @type {boolean} */ criar, /** @type {string} */ msg = '') {
    $app.innerHTML = `<div class="tela"><h1>${criar ? `${BARBEIRO}, cria sua senha` : `Agenda do ${BARBEIRO}`}</h1><section class="painel">
      <input id="senha" type="password" placeholder="${criar ? 'nova senha (6 ou mais)' : 'senha'}" autocomplete="${criar ? 'new-password' : 'current-password'}">
      ${criar ? '<input id="senha2" type="password" placeholder="repete a senha" autocomplete="new-password">' : ''}
      <button class="principal" id="${criar ? 'criaSenha' : 'entra'}">${criar ? 'criar senha' : 'entrar'}</button><p class="erro" id="erro" role="alert">${esc(msg)}</p></section></div>`;
  }

  async function criaSenha() {
    const s = $('senha').value;
    if (!senhaOk(s)) return erro('de 6 a 60 letras, sem . $ # [ ] / ~');
    if (s !== $('senha2').value) return erro('as duas senhas tão diferentes');
    const r = await banco(`senhas/${encodeURIComponent(s)}`, { method: 'PUT', body: 'true' }).catch(() => null);
    if (!r || !r.ok) return portaria(false, r ? 'a senha já foi criada: entra com ela' : 'sem conexão, tenta de novo');
    const g = guarda(); g.senha = s; grava(g);
    history.replaceState(null, '', '?admin');
    await barbeiro();
  }

  async function entra() {
    const s = $('senha').value;
    if (!senhaOk(s) || !(await prova(s))) return erro('senha errada');
    const g = guarda(); g.senha = s; grava(g);
    await barbeiro();
  }

  const leAgenda = async (/** @type {string} */ dia) => {
    const [ps, os] = await Promise.all([le(`agenda/${dia}`, `?${new URLSearchParams({ orderBy: '"$key"', endAt: JSON.stringify('~~' + minhaSenha()) })}`), leOcupado(dia)]);
    // a segunda metade de um corte e barba é o mesmo pedido: fica só a primeira
    return Object.entries(clean(ps, ehPedido)).filter(([h, p]) => !(p.par && p.par < h && metades({ hora: p.par, servico: 'dois' })[1] === h)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([hora, p]) => ({ dia, hora, ...p, id: os[hora]?.id || '', ok: !!os[hora]?.ok, contou: !!os[hora]?.contou }));
  };
  /** grava com a prova da senha. a prova de antes sai primeiro: no banco, uma prova usada não serve de novo.
   * uma gravação por vez, e mais uma chance se outro aparelho da barbearia entrou no meio
   * @type {Promise<any>} */ let fila = Promise.resolve();
  const comSenha = (/** @type {{ dia: string, hora: string }} */ { dia, hora }, /** @type {Record<string, any>} */ v, mais = {}) => {
    const vai = async () => { await banco('prova', { method: 'DELETE' }); return junto({ ...v, prova: { s: minhaSenha(), em: AGORA, alvo: `${dia} ${hora}`, ...mais } }); };
    const r = fila.then(vai).then(r => (r.status === 401 ? vai() : r));
    fila = r.catch(() => {});
    return r;
  };
  const sai = () => { const g = guarda(); delete g.senha; grava(g); portaria(false, 'a senha mudou: entra de novo'); };

  /** de quem é cada hora que a agenda mostra @type {Record<string, string>} */ let naTela = {};
  async function barbeiro(aviso = '') {
    if (!minhaSenha()) return portaria(criando);
    /** @type {any} */ let falha;
    const pedidos = await Promise.all(proximosDias().map(leAgenda)).then(ds => ds.flat(), e => { falha = e; return null; });
    if (falha?.status === 401) return sai();
    if (!pedidos) return void ($app.innerHTML = `<div class="tela"><h1>Agenda do ${BARBEIRO}</h1><section class="painel"><p>Não deu pra ver os pedidos. Confere a internet.</p><button class="claro" id="denovo">Tentar de novo</button></section></div>`);
    // na ordem do horário, de cima pra baixo; o pedido que veio pelo zap (&pedido=) fica marcado
    const linhas = pedidos.map(p => `<div class="pedido ${p.ok ? 'ok' : 'espera'}${alvoZap === p.dia + '/' + p.hora ? ' alvo' : ''}">
      <span>${rotulo(p.dia)} ${hhDe(p.hora)}${ateQuando(p)} · ${esc(p.nome)}<small class="servico">${servicoDe(p).nome}, ${reais(servicoDe(p).preco)}</small>${p.tel ? `<a class="tel" href="https://wa.me/55${p.tel}" target="_blank" rel="noopener">${ic('zap')} ${telBonito(p.tel)}</a>` : ''}<small data-cartao="${p.dia}/${p.hora}"></small></span>
      ${p.ok ? `<span class="status ok">${ic('ok')} aceito</span>` : `<button data-aceita="${p.dia}/${p.hora}">${ic('ok')} aceitar</button>`}</div>`);
    naTela = Object.fromEntries(pedidos.map(p => [p.dia + '/' + p.hora, p.id]));
    const rola = scrollY;
    $app.innerHTML = `<div class="tela"><h1>Agenda do ${BARBEIRO}</h1><section class="painel">${linhas.join('') || '<p class="vazio">nenhum pedido ainda</p>'}
      <p class="erro" id="erro" role="alert">${aviso}</p></section></div>`;
    scrollTo(0, rola); // aceitou um, continua onde tava
    somaCortes(pedidos).catch(() => {}).then(() => mostraCartoes(pedidos)).catch(() => {});
  }

  /** o corte confirmado que já passou entra no cartão da pessoa. a agenda soma sozinha, desde o último dia que este
   * aparelho já somou (ou 60 dias), uma vez de cada vez
   * @typedef {Awaited<ReturnType<typeof leAgenda>>} Agenda @type {Promise<any>} */ let soma = Promise.resolve();
  /** os que este aparelho acabou de somar, pra uma lista lida antes não somar de novo @type {Set<string>} */ const somados = new Set();
  const somaCortes = (/** @type {Agenda} */ pedidos) => (soma = soma.catch(() => {}).then(() => soma1(pedidos)));
  async function soma1(/** @type {Agenda} */ pedidos) {
    const passados = [], d = new Date(); d.setHours(12); d.setDate(d.getDate() - 1);
    const ate = guarda().somadoAte || '', desde = ate <= iso(d) ? ate : ''; // data no futuro: o relógio tava adiantado
    for (let i = 0; i < 60 && iso(d) >= desde; i++, d.setDate(d.getDate() - 1)) passados.unshift(iso(d));
    let tudo = true;
    const conta = async (/** @type {Agenda} */ ps) => {
      for (const p of ps) {
        if (somados.has(p.id)) p.contou = true;
        if (!p.ok || p.contou || !p.tel || !servicoDe(p).corta || !acabou(p)) continue;
        // um de cada vez, e cada um só entra uma vez: a hora fica marcada na mesma gravação que soma
        const r = await comSenha(p, { [`ocupado/${p.dia}/${p.hora}/contou`]: true, [`cartoes/${p.tel}`]: { '.sv': { increment: 1 } } }, { tel: p.tel });
        if (r.ok) { p.contou = true; somados.add(p.id); } else tudo = false;
      }
    };
    // dez dias por vez, do mais velho pro mais novo: se a internet cair no meio, a próxima visita continua dali
    while (passados.length) {
      const dez = passados.splice(0, 10);
      await conta((await Promise.all(dez.map(leAgenda))).flat());
      if (tudo) { const g = guarda(); g.somadoAte = dez[dez.length - 1]; grava(g); }
    }
    await conta(pedidos);
  }

  /** em cada pedido, em que corte do cartão a pessoa está, pra quem corta saber do grátis sem perguntar */
  async function mostraCartoes(/** @type {Awaited<ReturnType<typeof leAgenda>>} */ pedidos) {
    /** @type {Record<string, number>} */ const n = {};
    await Promise.all([...new Set(pedidos.map(p => p.tel).filter(Boolean))].map(async t => { n[t] = (await le(`cartoes/${t}`)) || 0; }));
    const poe = (/** @type {typeof pedidos[number]} */ p, /** @type {number} */ lugar) => {
      const linha = $app.querySelector(`[data-cartao="${p.dia}/${p.hora}"]`)?.closest('.pedido');
      const el = linha?.querySelector('[data-cartao]'), s = linha?.querySelector('.servico'), gratis = lugar === PREMIO, falta = valor(p, gratis);
      if (!el || !s) return;
      el.textContent = gratis ? 'Corte grátis' : `${lugar + 1}º de ${PREMIO} no cartão`;
      el.classList.toggle('gratis', gratis);
      s.textContent = servicoDe(p).nome + (falta ? `, ${reais(falta)}` : '');
    };
    const daFidelidade = pedidos.filter(p => p.tel in n && servicoDe(p).corta);
    // o que já entrou no cartão, do mais novo pro mais velho: é na hora de pagar, com o corte feito, que o preço certo importa
    /** @type {Record<string, number>} */ const atras = {};
    for (const p of daFidelidade.filter(p => p.contou).reverse()) { const k = (atras[p.tel] = (atras[p.tel] || 0) + 1); if (n[p.tel] >= k) poe(p, (n[p.tel] - k) % (PREMIO + 1)); }
    // e o que vem: o pedido de cima conta antes do de baixo. o que passou sem confirmar não é corte
    for (const p of daFidelidade.filter(p => !p.contou && (p.ok || !acabou(p)))) poe(p, n[p.tel]++ % (PREMIO + 1));
  }

  async function aceita(/** @type {string} */ alvo) {
    const [dia, hora] = alvo.split('/');
    // a agenda pode tá aberta faz tempo: só confirma quem tava na tela
    const agora = await leOcupado(dia).catch(() => null);
    if (!agora) return erro('não deu, tenta de novo');
    if (agora[hora]?.id !== naTela[alvo]) return barbeiro('esse horário mudou de dono, confere de novo');
    const r = await comSenha({ dia, hora }, { [`ocupado/${dia}/${hora}/ok`]: true }).catch(() => null);
    if (r?.status === 401 && !(await prova(minhaSenha()))) return sai();
    if (!r || !r.ok) return erro('não deu, tenta de novo');
    await barbeiro();
  }

  // ---------- começo ----------
  const q = new URLSearchParams(location.search);
  const ehBarbeiro = q.has('admin') || q.has('barbeiro'); // ?barbeiro é o nome antigo
  const alvoZap = q.get('pedido') || '', criando = q.has('criar');
  document.body.classList.toggle('agenda', ehBarbeiro);

  document.body.addEventListener('click', e => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b) return;
    if (b.dataset.aceita) return aceita(b.dataset.aceita);
    if (b.id === 'entra') return entra();
    if (b.id === 'criaSenha') return criaSenha();
    if (b.id === 'denovo') return ehBarbeiro ? barbeiro() : cliente();
    if (b.dataset.aba) { const nova = b.dataset.aba !== aba; aba = b.dataset.aba; trocaTel = false; pinta(nova); if (aba === 'fidelidade') contaCortes(); if (!nova) scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (b.dataset.dia) trocaDia(b.dataset.dia);
    else if (b.dataset.hora) { if (passou(dia, b.dataset.hora)) return perdeu('Esse horário já passou, escolhe outro'); hora = hora === b.dataset.hora ? '' : b.dataset.hora; aviso = ''; pinta(); } // tocou de novo, desmarca
    else if (b.id === 'trocaTel') { trocaTel = true; pinta(); $('meuTel').focus(); }
    else if (b.id === 'marcar') { if (passou(dia, hora)) return perdeu('Esse horário já passou, escolhe outro'); abreGaveta(); }
    else if (b.id === 'fecha') fechaGaveta();
    else if (b.id === 'remarca') { remarcando = true; dia = aviso = ''; cliente(); }
    else if (b.id === 'volta') { remarcando = false; hora = aviso = ''; pinta(true); cliente(false); }
  });
  document.body.addEventListener('submit', e => {
    if (/** @type {HTMLElement} */ (e.target).id !== 'verCartao') return;
    e.preventDefault();
    const tel = telCerto($('meuTel').value);
    if (!ehTel(tel)) return void ($('erroTel').textContent = tel ? TEL_ERRADO : 'Falta o WhatsApp com DDD');
    const g = guarda();
    if (!ehTel(g.tel || '')) { g.tel = tel; grava(g); } // celular novo: o número já fica pro próximo pedido
    vendo = tel === g.tel ? '' : tel;
    trocaTel = false; semCartao = false; $('meuTel').blur(); pinta(); contaCortes();
  });
  // o Enter do teclado do celular também confirma; tocar fora da gaveta ou o Esc fecha
  $modal.addEventListener('submit', e => { e.preventDefault(); if (!$('confirma').disabled) confirma(); });
  let fora = false; // o toque tem que começar fora também: arrastar o texto do campo pra fora não fecha
  $modal.addEventListener('pointerdown', e => { fora = e.target === $modal; });
  $modal.addEventListener('click', e => { if (fora && e.target === $modal) fechaGaveta(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fechaGaveta(); });

  if (!ehBarbeiro) {
    if ($barra) $barra.hidden = false;
    contaCortes();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') volteiPraTela(); });
    achaTentativas();
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  (ehBarbeiro ? barbeiro() : cliente()).catch(() => ($app.innerHTML = '<div class="tela"><section class="painel"><p class="erro">sem conexão, tenta de novo</p></section></div>'));
})();
