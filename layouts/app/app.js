// teste: horários, cortes e regra do cartão inventados. nada daqui fala com o banco nem manda WhatsApp
{
  const $ = id => document.getElementById(id);
  let aba = 'marcar', d = V.dias.find(x => V.livres(x).length), h = '', nome = '', tel = '', pedido = null, ok = false;
  const TESOURA = '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.100 8.100 20 20M20 4 8.100 15.900"/>';
  const IC = {
    marcar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    cartao: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M7 14l2 2 4-5M16 10h2M16 14h2"/>',
    casa: TESOURA,
    foto: '<rect x="2" y="6" width="20" height="14" rx="3"/><path d="M8 6l1.500-2.500h5L16 6"/><circle cx="12" cy="13" r="3.500"/>',
    zap: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9 10c0 3 2 5 5 5l1.200-1.200-2-1-.9.6c-.8-.4-1.400-1-1.800-1.800l.6-.9-1-2L9 10z"/>',
  };
  const ic = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const sao = n => (n === 0 ? 'lotado' : n === 1 ? '1 livre' : n + ' livres');
  const extenso = x => (x.hoje ? 'hoje, ' : x.amanha ? 'amanhã, ' : '') + `${x.sem} ${x.num}`;
  const turno = (t, hs) => `<h2>${t}<span>${sao(hs.filter(x => !V.cheio(d, x)).length)}</span></h2><div class="horas">${hs.map(x => `<button data-h="${x}" aria-pressed="${x === h}"${V.cheio(d, x) ? ' disabled' : ''}>${V.hh(x)}</button>`).join('')}</div>`;
  // o cartão: uma teia de 10 fios, cada corte acende um
  const teia = n => {
    const p = (i, r) => { const a = (i / 10) * 2 * Math.PI - Math.PI / 2; return [150 + r * Math.cos(a), 150 + r * Math.sin(a)].map(v => v.toFixed(1)); };
    let s = '';
    for (let i = 0; i < 10; i++) { const [x, y] = p(i, 134); s += `<line x1="150" y1="150" x2="${x}" y2="${y}" stroke="#2f7a52" stroke-width="2"/>`; }
    for (let i = 0; i < 10; i++) for (const r of [38, 70, 102, 130]) s += `<path d="M${p(i, r).join(' ')}Q${p(i + .5, r * .84).join(' ')} ${p(i + 1, r).join(' ')}" fill="none" stroke="${i < n ? '#a7f3c8' : '#2f7a52'}" stroke-width="${i < n ? 4.5 : 1.5}" stroke-linecap="round"/>`;
    const [gx, gy] = p(9.5, 100);
    return `<svg viewBox="0 0 300 300" role="img" aria-label="${n} de 10 cortes">${s}<circle cx="${gx}" cy="${gy}" r="26" fill="#ff6a3d"/><text x="${gx}" y="${+gy + 5}" text-anchor="middle">grátis</text></svg>`;
  };
  const TELAS = {
    marcar: () => pedido ? `<h1>${ok ? 'Tá marcado' : 'Quase lá'}</h1><section class="passe"><div class="cima"><span class="marca" aria-hidden="true"></span>${extenso(pedido.d)}<b class="quando">${V.hh(pedido.h)}</b>${V.esc(nome.trim())}, corte com o Luique</div><p class="status ${ok ? 'ok' : ''}">${ok ? 'O Luique confirmou' : 'Falta o Luique confirmar'}</p></section><div class="acoes"><button class="principal" id="zap">${ic('zap')} ${ok ? 'Falar com' : 'Avisar'} o Luique no WhatsApp</button><button class="link" id="troca">Remarcar</button></div>`
      : `<h1>Marcar horário</h1><div class="dias">${V.dias.map(x => `<button data-d="${x.i}" aria-pressed="${x === d}"><small>${x.hoje ? 'hoje' : x.sem}</small>${x.dia}<i>${sao(V.livres(x).length)}</i></button>`).join('')}</div><div class="painel">${turno('Manhã', V.MANHA)}${turno('Tarde', V.TARDE)}</div>${h ? `<div class="escolhida"><b>${V.hh(h)}<small>${extenso(d)}</small></b><button class="principal" id="abre">Marcar</button></div>` : ''}`,
    cartao: () => { const n = V.FEITOS + (ok ? 1 : 0), f = V.META - n; return `<h1>Cartão fidelidade</h1><div class="rola"><section class="fid">${teia(n)}<p><b>Faltam ${f} cortes</b>Fechou 10, o próximo é de graça.</p></section><ul class="cortes">${['5 dez', '14 nov', '24 out'].map(x => `<li>Corte com o Luique<span>${x}</span></li>`).join('')}</ul></div>`; },
    casa: () => `<h1>Barbearia</h1><div class="rola"><div class="fotos">${['foto de um corte', 'foto do salão', 'foto do Luique'].map(x => `<i>${ic('foto')}${x}</i>`).join('')}</div><dl class="info"><dt>Aberta</dt><dd>Segunda a sábado, das 9h às 19h</dd><dt>Serviços e preços</dt><dd class="falta">falta o Luique passar</dd><dt>Onde fica</dt><dd class="falta">falta o endereço</dd></dl></div>`,
  };
  function pinta(entra) {
    const rola = document.querySelector('.painel')?.scrollTop || 0, lado = document.querySelector('.dias')?.scrollLeft || 0;
    $('app').innerHTML = `<div class="tela${entra ? ' entra' : ''}">${TELAS[aba]()}</div>`;
    if (!entra) { const p = document.querySelector('.painel'), l = document.querySelector('.dias'); if (p) p.scrollTop = rola; if (l) l.scrollLeft = lado; }
    $('nav').innerHTML = [['marcar', pedido ? 'Meu horário' : 'Marcar'], ['cartao', 'Fidelidade'], ['casa', 'Barbearia']].map(([k, n]) => `<button data-aba="${k}"${k === aba ? ' aria-current="page"' : ''}>${ic(k).replace(' class="ic"', '')}${n}</button>`).join('');
  }
  const fecha = () => { $('modal').hidden = true; $('modal').innerHTML = ''; };
  function gaveta() {
    $('modal').innerHTML = `<form class="gaveta" role="dialog" aria-modal="true" aria-labelledby="tg" novalidate><button type="button" class="fecha" id="fecha" aria-label="fechar"></button><h2 id="tg">${extenso(d)} às ${V.hh(h)}</h2><label>Seu nome<input id="nome" maxlength="40" autocomplete="given-name" value="${V.esc(nome)}"></label><label>Seu WhatsApp, com DDD<input id="tel" type="tel" inputmode="numeric" maxlength="16" autocomplete="tel-national" value="${V.esc(tel)}"></label><button class="principal">Confirmar</button><p class="erro" id="erro" role="alert"></p></form>`;
    $('modal').hidden = false; $('nome').focus();
  }
  $('modal').addEventListener('submit', e => {
    e.preventDefault(); nome = $('nome').value; tel = $('tel').value;
    const f = !nome.trim() ? 'Falta o nome' : !V.zapOk(tel) ? 'Falta o WhatsApp com DDD' : '';
    if (f) return ($('erro').textContent = f);
    pedido = { d, h }; fecha(); pinta(true);
  });
  document.body.addEventListener('click', e => {
    if (e.target === $('modal')) return fecha();
    const b = e.target.closest('button'); if (!b || b.form) { if (b?.id === 'fecha') fecha(); return; }
    if (b.dataset.aba) { const nova = b.dataset.aba !== aba; aba = b.dataset.aba; return pinta(nova); }
    if (b.dataset.d) { d = V.dias[b.dataset.d]; h = ''; }
    else if (b.dataset.h) h = b.dataset.h;
    else if (b.id === 'abre') return gaveta();
    else if (b.id === 'zap') ok = true;
    else if (b.id === 'troca') { pedido = null; ok = false; h = ''; return pinta(true); }
    pinta();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') fecha(); });
  const letra = k => { document.documentElement.dataset.letra = /^[a-z]+$/.test(k) ? k : 'parque'; };
  addEventListener('message', e => { if (e.source === parent && typeof e.data?.letra === 'string') letra(e.data.letra); });
  letra(location.hash.slice(1)); pinta(true);
}
