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

  /** @typedef {{ nome: string, tel: string, em: number, ok?: boolean }} Pedido */
  /** o que vem do banco é hostil: só passa o formato do pedido */
  const clean = (/** @type {any} */ v) => {
    /** @type {Record<string, Pedido>} */ const r = {};
    if (!v || typeof v !== 'object') return r;
    for (const [h, p] of Object.entries(v))
      if (ehHora(h) && p && typeof p.nome === 'string') r[h] = { nome: p.nome.slice(0, 40), tel: /^\d{10,11}$/.test(p.tel) ? p.tel : '', em: +p.em || 0, ok: p.ok === true };
    return r;
  };

  // o aparelho: { nome?, tel?, meus: [{ dia, hora, tel }], cortes: [{ dia, hora }] já feitos, contar: os que passaram e falta conferir }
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
  const banco = (/** @type {string} */ caminho, /** @type {RequestInit} */ o = {}) => {
    const c = new AbortController(); setTimeout(() => c.abort(), 15000);
    return fetch(`${DB}/${caminho}.json`, { signal: c.signal, ...o });
  };
  // sem resposta boa do banco, dá erro: horário que não deu pra ler nunca aparece como livre
  const lePedidos = async (/** @type {string} */ dia) => {
    const r = await banco(`pedidos/${dia}`);
    if (!r.ok) throw new Error('banco: ' + r.status);
    return clean(await r.json());
  };

  // ---------- cliente ----------
  // o dia e a hora numa tela só; nome e zap na gaveta que sobe. com pedido em aberto, só o pedido na tela
  const $modal = /** @type {HTMLElement} */ (document.getElementById('modal'));
  const $ = (/** @type {string} */ id) => /** @type {HTMLInputElement} */ (document.getElementById(id));
  let dia = '', hora = '', aviso = '', remarcando = false, tocouDia = false, semVer = false;
  /** o que a gaveta aberta vai marcar: a tela atrás pode mudar, isto não */ let escolha = { dia: '', hora: '', enviados: [''] };
  let aba = 'marcar'; // a parte do app na tela: marcar, fidelidade ou barbearia
  let leuMeu = false; // antes da primeira resposta não dá pra saber se já tem pedido, então não se oferece horário
  let vez = 0; // só a última leitura do pedido desenha a tela
  let volta = 0, pintouEm = ''; // a última volta pro app, e o dia em que a tela foi desenhada (hoje e amanhã mudam)
  /** @type {{ dia: string, hora: string, p: Pedido } | null} */ let meu = null;
  /** os pedidos de cada dia: sem a chave ainda tá lendo, null não deu pra ler @type {Record<string, Record<string, Pedido> | null>} */
  const agenda = {};
  const leDia = async (/** @type {string} */ d) => { agenda[d] = await lePedidos(d).catch(() => null); };
  const passou = (/** @type {string} */ d, /** @type {string} */ h) => { const hoje = iso(new Date()); return d < hoje || (d === hoje && minutos(h) <= agoraMin()); };
  const livre = (/** @type {string} */ d, /** @type {string} */ h) => !!agenda[d] && !agenda[d][h] && !passou(d, h);
  const vagas = (/** @type {string} */ d, hs = HORAS) => hs.filter(h => livre(d, h)).length;
  const nVagas = (/** @type {number} */ n) => (n === 0 ? 'lotado' : n === 1 ? '1 livre' : n + ' livres');

  /** o corte já terminou */
  const acabou = (/** @type {{ dia: string, hora: string }} */ v) => { const hoje = iso(new Date()); return v.dia < hoje || (v.dia === hoje && minutos(v.hora) + 30 <= agoraMin()); };
  /** o pedido em aberto deste aparelho, se ainda vale: de hoje em diante, e se for hoje, a hora não passou */
  async function meuPedido() {
    const ultimo = (guarda().meus || []).slice(-1)[0];
    if (!ultimo || !ehDia(ultimo.dia) || !ehHora(ultimo.hora) || acabou(ultimo)) return null;
    const p = (await lePedidos(ultimo.dia))[ultimo.hora];
    if (p && ultimo.tel && p.tel !== ultimo.tel) return null; // o meu saiu e outra pessoa pegou a hora
    return p ? { dia: ultimo.dia, hora: ultimo.hora, p } : null;
  }

  // ---------- fidelidade: os cortes deste aparelho. conta o pedido que o barbeiro confirmou e cuja hora passou
  const valido = (/** @type {any} */ v) => !!v && ehDia(v.dia) && ehHora(v.hora);
  const mesmo = (/** @type {any} */ a, /** @type {any} */ b) => a.dia === b.dia && a.hora === b.hora;
  const cortes = () => /** @type {{ dia: string, hora: string, gratis?: boolean }[]} */ ((guarda().cortes || []).filter(valido));
  const PREMIO = 10; // com 10 cortes o próximo é grátis; depois do grátis o cartão recomeça do zero
  const noCartao = () => cortes().length % (PREMIO + 1);
  const temPraConferir = () => (guarda().contar || []).some(valido); // um corte que já passou e ainda não se sabe se foi confirmado
  const ganhou = () => noCartao() === PREMIO && !temPraConferir();
  /** o pedido que já passou sai de meus e entra na fila de conferir, antes que um pedido novo tome o lugar dele */
  const guardaPassado = () => {
    const g = guarda(), u = (g.meus || []).slice(-1)[0];
    if (!valido(u) || !acabou(u)) return;
    g.contar = [...(g.contar || []).filter((/** @type {any} */ v) => valido(v) && !mesmo(v, u)), u]; g.meus = [];
    grava(g);
  };
  /** o relógio do celular tava adiantado e um pedido que ainda vai acontecer foi parar na fidelidade: volta a valer */
  const devolveFuturo = () => {
    const g = guarda(), u = [...(g.cortes || []), ...(g.contar || [])].filter((/** @type {any} */ v) => valido(v) && v.tel && !acabou(v)).slice(-1)[0], outro = (/** @type {any} */ v) => valido(v) && !mesmo(v, u);
    if (!u || (g.meus || []).length) return false;
    g.meus = [u]; g.contar = (g.contar || []).filter(outro); g.cortes = (g.cortes || []).filter(outro);
    grava(g);
    return true;
  };
  async function contaCortes() {
    if (devolveFuturo() && leuMeu) { leuMeu = false; pintaHoras(); cliente(); } // com o app já aberto, os horários saem da tela até o pedido ser lido
    guardaPassado();
    const antes = ganhou();
    const d = new Date(); d.setDate(d.getDate() - 7); const semana = iso(d); // o barbeiro ainda pode confirmar atrasado
    for (const v of guarda().contar || []) {
      const p = valido(v) ? await lePedidos(v.dia).then(ps => ps[v.hora] || null, () => undefined) : null;
      if (p === undefined) continue; // sem internet: fica pra próxima visita
      const meuMesmo = p && (!v.tel || p.tel === v.tel);
      if (meuMesmo && !p.ok && v.dia >= semana) continue;
      const g = guarda();
      g.contar = (g.contar || []).filter((/** @type {any} */ x) => valido(x) && !mesmo(x, v));
      if (meuMesmo && p.ok && acabou(v) && !cortes().some(x => mesmo(x, v))) g.cortes = [...cortes(), { dia: v.dia, hora: v.hora, tel: v.tel, ...(noCartao() === PREMIO ? { gratis: true } : {}) }];
      grava(g);
    }
    if (aba === 'fidelidade' || (aba === 'marcar' && meu && !remarcando && antes !== ganhou())) pinta(); // o recado do WhatsApp fala do corte grátis
  }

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
    contaCortes();
    if (semVer) return cliente();
    if (meu && !remarcando) return confereMeu();
    const dias = proximosDias(true);
    if (!dias.includes(dia)) return abreAgenda();
    await Promise.all(dias.map(leDia));
    confere();
  }
  /** voltou com o pedido na tela: o barbeiro pode ter confirmado. só redesenha se mudou, e sem internet fica como estava */
  async function confereMeu() {
    if (pintouEm !== iso(new Date())) pinta();
    const minha = vez, minhaVolta = ++volta, li = await meuPedido().catch(() => undefined);
    if (minha !== vez || minhaVolta !== volta || li === undefined || remarcando || !$modal.hidden) return;
    if (!li) return cliente(); // o pedido saiu ou a hora passou
    const mudou = JSON.stringify(li) !== JSON.stringify(meu);
    meu = li;
    if (mudou) pinta();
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
        : turno('Manhã', MANHA) + turno('Tarde', TARDE)}
        ${remarcando ? '<button class="claro" id="volta">Deixar como está</button>' : ''}</div>
      ${hora ? `<div class="escolhida"><b>${hhDe(hora)}<small>${porExtenso(dia)}</small></b><button class="principal" id="marcar">Marcar</button></div>` : ''}`;
  };

  const telaLendo = () => '<h1>Um instante</h1><div class="painel"><p>Vendo seu horário.</p></div>';

  const telaSemVer = () => `<h1>Seu pedido</h1>
      <div class="painel"><p>Não deu pra ver seu pedido. Confere a internet.</p><button class="claro" id="denovo">Tentar de novo</button></div>`;

  // o pedido em aberto, como um passe
  const telaPedido = (/** @type {{ dia: string, hora: string, p: Pedido }} */ m) => `<h1>${m.p.ok ? 'Tá marcado' : 'Quase lá'}</h1>
      <div id="meu"><section class="passe"><div class="cima"><span class="marca" aria-hidden="true"></span>${porExtenso(m.dia)}<b class="quando">${hhDe(m.hora)}</b>${esc(m.p.nome)}, corte com o ${BARBEIRO}</div>
        <p class="status ${m.p.ok ? 'ok' : 'espera'}">${m.p.ok ? `${ic('ok')} Confirmado` : `Falta o ${BARBEIRO} confirmar`}</p></section>
      <div class="acoes"><a class="botao principal" id="zap" target="_blank" rel="noopener" href="https://wa.me/${ZAP}?text=${encodeURIComponent(
        `Oi! Pedi corte na Varanda Barber ${rotulo(m.dia)} às ${hhDe(m.hora)} (${m.p.nome}). ${ganhou() && !acabou(m) ? 'É o meu corte grátis da fidelidade. ' : ''}Aceita aqui: ${location.origin}${location.pathname}?admin&pedido=${m.dia}/${m.hora}`,
      )}">${ic('zap')} ${m.p.ok ? 'Falar com' : 'Avisar'} o ${BARBEIRO} no WhatsApp</a>
      <button class="link" id="remarca">Remarcar</button></div></div>`;

  const telaFidelidade = () => {
    const cs = cortes().sort((a, b) => (a.dia + a.hora < b.dia + b.hora ? 1 : -1)), n = noCartao(), falta = PREMIO - n, nome = guarda().nome || '';
    const premio = temPraConferir() ? `Falta o ${BARBEIRO} confirmar seu último corte` : `${ic('ok')} ${meu && !acabou(meu) ? `O de ${rotulo(meu.dia)} é grátis` : 'O próximo é grátis'}`;
    return `<h1>Fidelidade</h1>
      <section class="passe fiel"><div class="cima"><span class="marca" aria-hidden="true"></span><span class="nome">${esc(nome) || 'Seu cartão'}</span><b class="quando">${n}</b>de ${PREMIO} cortes
        <div class="selos" aria-hidden="true">${Array.from({ length: PREMIO }, (_, i) => `<i${i < n ? ' class="feito"' : ''}></i>`).join('')}</div></div>
        <p class="status${ganhou() ? ' ok' : ''}">${falta ? `${falta === 1 ? 'Falta 1 corte' : `Faltam ${falta} cortes`} pro seu corte grátis` : premio}</p></section>
      <p class="nota">Cada corte que o ${BARBEIRO} confirma entra aqui depois do horário. Com ${PREMIO}, o próximo é grátis. Fica guardado neste celular.</p>
      <div class="resto">${cs.length ? `<ul class="cortes">${cs.map(c => `<li>${c.gratis ? 'Corte grátis' : `Corte com o ${BARBEIRO}`}<span>${rotulo(c.dia)}/${c.dia.slice(0, 4)}</span></li>`).join('')}</ul>` : ''}</div>`;
  };

  const telaBarbearia = () => `<h1>Barbearia</h1>
      <img class="lugar" src="varanda-toda.webp" width="739" height="925" alt="A varanda onde fica a barbearia, com a cadeira, os espelhos e as plantas">
      <dl class="info"><dt>Quem corta</dt><dd>${BARBEIRO}</dd><dt>Aberta</dt><dd>Segunda a sábado, das 9h às 19h</dd></dl>
      <div class="acoes resto"><a class="botao principal" target="_blank" rel="noopener" href="https://wa.me/${ZAP}">${ic('zap')} Falar com o ${BARBEIRO}</a>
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

  // a gaveta de confirmar: nome e zap, que o aparelho lembra. aberta, o resto da página fica fora do alcance
  const fundo = (/** @type {boolean} */ parado) => { for (const e of [document.querySelector('header'), $app, $barra]) e?.toggleAttribute('inert', parado); document.body.classList.toggle('parado', parado); };
  function abreGaveta() {
    const g = guarda();
    escolha = { dia, hora, enviados: [] };
    $modal.innerHTML = `<form class="gaveta" role="dialog" aria-modal="true" aria-labelledby="titulo" novalidate><button type="button" class="fecha" id="fecha" aria-label="fechar"></button>
      <h2 id="titulo">${porExtenso(dia)} às ${hhDe(hora)}</h2>
      <label>Seu nome<input id="nome" maxlength="40" autocomplete="given-name" value="${esc(g.nome || '')}"></label>
      <label>Seu WhatsApp, com DDD<input id="tel" type="tel" inputmode="numeric" maxlength="16" autocomplete="tel-national" value="${esc(g.tel || '')}"></label>
      <button class="principal" id="confirma">Confirmar</button><p class="erro" id="erro" role="alert"></p></form>`;
    $modal.hidden = false; fundo(true);
    (g.nome ? (g.tel ? $('confirma') : $('tel')) : $('nome')).focus();
  }
  /** gravando o pedido ela não fecha no toque, só quando a resposta chega (sempre) */
  const fechaGaveta = (sempre = false) => { if ($modal.hidden || (!sempre && $('confirma').disabled)) return; $modal.hidden = true; $modal.innerHTML = ''; fundo(false); $('marcar')?.focus(); };
  const erro = (/** @type {string} */ t) => ($('erro').textContent = t);

  async function confirma() {
    const nome = $('nome').value.trim();
    // o zap com DDD, só os números (sem o 55 e sem o 0 da operadora)
    const tel = $('tel').value.replace(/\D/g, '').replace(/^0+/, '').replace(/^55(?=\d{10,11}$)/, '');
    if (!nome) return erro('Falta o nome');
    if (!/^\d{10,11}$/.test(tel)) return erro('Falta o WhatsApp com DDD');
    const g = guarda(); g.nome = nome; g.tel = tel; grava(g);
    // um toque só: enquanto grava, o botão não responde
    $('confirma').disabled = true; erro('');
    await marca(nome, tel);
  }

  async function marca(/** @type {string} */ nome, /** @type {string} */ tel) {
    const { dia: d, hora: h, enviados } = escolha;
    if (passou(d, h)) return perdeu('Esse horário já passou, escolhe outro');
    enviados.push(nome + tel);
    const r = await banco(`pedidos/${d}/${h}`, { method: 'PUT', body: JSON.stringify({ nome, tel, em: { '.sv': 'timestamp' } }) }).catch(() => null);
    const semRede = () => { $('confirma').disabled = false; erro('Sem conexão, tenta de novo'); };
    if (!r || (!r.ok && r.status !== 401)) return semRede();
    if (!r.ok) {
      await leDia(d);
      if (!agenda[d]) return semRede();
      // a resposta de antes pode ter se perdido com o pedido já gravado: se quem tá na hora sou eu, valeu
      const p = agenda[d]?.[h];
      if (!p || !enviados.includes(p.nome + p.tel)) return perdeu('Esse horário acabou de sair, escolhe outro');
    }
    if (!remarcando) guardaPassado(); // o corte de antes, com o app aberto desde então, ainda conta
    // o pedido novo fica guardado antes de tudo; o horário velho só sai depois
    const g = guarda(), velho = (g.meus || []).slice(-1)[0], ehNovo = (/** @type {any} */ v) => v.dia === d && v.hora === h;
    g.meus = [{ dia: d, hora: h, tel }];
    g.soltar = (g.soltar || []).filter((/** @type {any} */ v) => !ehNovo(v));
    if (remarcando && meu && velho && !ehNovo(velho)) g.soltar.push({ ...velho, em: velho.dia === meu.dia && velho.hora === meu.hora ? meu.p.em : 0 });
    grava(g);
    meu = { dia: d, hora: h, p: agenda[d]?.[h] || { nome, tel, em: 0, ...clean({ [h]: await r.json().catch(() => null) })[h] } };
    remarcando = semVer = false; hora = '';
    fechaGaveta(true);
    pinta(true); // já mostra o pedido: com internet lenta, os horários ficavam na tela e dava pra marcar de novo
    await cliente(false);
    contaCortes();
    await soltaVelhos();
  }

  // remarcou e o horário velho não saiu do banco (caiu a internet): tenta de novo na próxima visita. o em, a hora
  // exata em que aquele pedido foi feito, garante que só sai ele, nunca um pedido novo no mesmo horário
  async function soltaVelhos() {
    const lista = () => /** @type {{ dia: string, hora: string, em: number }[]} */ (guarda().soltar || []);
    for (const v of lista()) {
      const eEsse = (/** @type {{ dia: string, hora: string }} */ x) => x.dia === v.dia && x.hora === v.hora;
      try {
        if (v.em && ehDia(v.dia) && ehHora(v.hora) && (await lePedidos(v.dia))[v.hora]?.em === v.em) {
          if (!lista().some(eEsse)) continue; // enquanto lia, a pessoa voltou pra esse horário
          if (!(await banco(`pedidos/${v.dia}/${v.hora}`, { method: 'DELETE' })).ok) continue;
        }
        const g = guarda(); g.soltar = lista().filter(x => !eEsse(x)); grava(g);
      } catch {}
    }
  }

  // ---------- barbeiro ----------
  // a senha do Luique mora só no banco, como chave de senhas/ (ninguém lê esse nó). o link ?admin&criar cria
  // a primeira e única; depois, entrar é provar a senha gravando em entradas/<senha>, e aceitar grava o ok junto
  // com aceites/<dia>/<hora> = { s: senha, em: agora }, numa gravação só: as regras conferem a senha e que o
  // aceite é dessa mesma gravação
  const senhaOk = (/** @type {string} */ s) => s.length >= 6 && !/[.$#[\]/]/.test(s);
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
    if (!senhaOk(s)) return erro('6 letras ou mais, sem . $ # [ ] /');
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

  async function barbeiro() {
    if (!minhaSenha()) return portaria(criando);
    const dias = proximosDias();
    const todos = await Promise.all(dias.map(lePedidos)).catch(() => null);
    if (!todos) return void ($app.innerHTML = `<div class="tela"><h1>Agenda do ${BARBEIRO}</h1><section class="painel"><p>Não deu pra ver os pedidos. Confere a internet.</p><button class="claro" id="denovo">Tentar de novo</button></section></div>`);
    // na ordem do horário, de cima pra baixo; o pedido que veio pelo zap (&pedido=) fica marcado
    const linhas = dias.flatMap((d, i) => Object.keys(todos[i]).sort().map(h => [h, todos[i][h]]).map(([h, p]) => `<div class="pedido ${p.ok ? 'ok' : 'espera'}${alvoZap === d + '/' + h ? ' alvo' : ''}">
      <span>${rotulo(d)} ${hhDe(h)} · ${esc(p.nome)}${p.tel ? `<br><a class="tel" href="https://wa.me/55${p.tel}" target="_blank" rel="noopener">${ic('zap')} ${telBonito(p.tel)}</a>` : ''}</span>
      ${p.ok ? `<span class="status ok">${ic('ok')} aceito</span>` : `<button data-aceita="${d}/${h}">${ic('ok')} aceitar</button>`}</div>`));
    const rola = scrollY;
    $app.innerHTML = `<div class="tela"><h1>Agenda do ${BARBEIRO}</h1><section class="painel">${linhas.join('') || '<p class="vazio">nenhum pedido ainda</p>'}
      <p class="erro" id="erro" role="alert"></p></section></div>`;
    scrollTo(0, rola); // aceitou um, continua onde tava
  }

  async function aceita(/** @type {string} */ alvo) {
    const [d, h] = alvo.split('/');
    const r = await banco('', { method: 'PATCH', body: JSON.stringify({ [`pedidos/${d}/${h}/ok`]: true, [`aceites/${d}/${h}`]: { s: minhaSenha(), em: { '.sv': 'timestamp' } } }) }).catch(() => null);
    if (r?.status === 401) { const g = guarda(); delete g.senha; grava(g); return portaria(false, 'a senha mudou: entra de novo'); }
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
    if (b.dataset.aba) { const nova = b.dataset.aba !== aba; aba = b.dataset.aba; pinta(nova); if (aba === 'fidelidade') contaCortes(); if (!nova) scrollTo({ top: 0, behavior: 'smooth' }); }
    else if (b.dataset.dia) { dia = b.dataset.dia; hora = ''; aviso = ''; tocouDia = true; pinta(); leDia(dia).then(confere); }
    else if (b.dataset.hora) { if (passou(dia, b.dataset.hora)) return perdeu('Esse horário já passou, escolhe outro'); hora = b.dataset.hora; aviso = ''; pinta(); }
    else if (b.id === 'marcar') abreGaveta();
    else if (b.id === 'fecha') fechaGaveta();
    else if (b.id === 'remarca') { remarcando = true; dia = aviso = ''; cliente(); }
    else if (b.id === 'volta') { remarcando = false; hora = aviso = ''; pinta(true); cliente(false); }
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
    soltaVelhos();
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  (ehBarbeiro ? barbeiro() : cliente()).catch(() => ($app.innerHTML = '<div class="tela"><section class="painel"><p class="erro">sem conexão, tenta de novo</p></section></div>'));
})();
