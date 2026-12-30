// o que os quatro layouts de teste dividem: horários, dias e um banco de mentira. nada aqui fala com o banco de verdade
const V = (() => {
  const HORAS = Array.from({ length: 20 }, (_, i) => 'h' + String(9 + (i >> 1)).padStart(2, '0') + (i % 2 ? '30' : '00'));
  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const min = h => +h.slice(1, 3) * 60 + +h.slice(3), hh = h => +h.slice(1, 3) + ':' + h.slice(3);
  const agora = new Date(), agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const dias = [];
  for (const d = new Date(agora); dias.length < 6; d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 0 || (!dias.length && d.getDate() === agora.getDate() && agoraMin >= min('h1830'))) continue;
    const quando = Math.round((new Date(d).setHours(12) - new Date(agora).setHours(12)) / 864e5);
    dias.push({ i: dias.length, sem: SEMANA[d.getDay()], num: `${d.getDate()}/${d.getMonth() + 1}`, dia: d.getDate(), hoje: quando === 0, amanha: quando === 1 });
  }
  // ocupado de mentira, sempre igual pro mesmo dia; a hora que já passou também não dá
  const cheio = (d, h) => (d.hoje && min(h) <= agoraMin) || (d.dia * 7 + HORAS.indexOf(h) * 11 + (d.dia % 3) * HORAS.indexOf(h)) % 17 < 6;
  const livres = d => HORAS.filter(h => !cheio(d, h));
  const chama = d => (d.hoje ? 'hoje' : d.amanha ? 'amanhã' : `${d.sem} ${d.num}`);
  const proximas = n => dias.flatMap(d => livres(d).map(h => ({ d, h }))).slice(0, n);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const zapOk = t => /^\d{10,11}$/.test(String(t).replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, ''));
  // exemplo: 6 cortes feitos, o décimo sai de graça. quem decide a regra é a casa
  return { HORAS, MANHA: HORAS.slice(0, 8), TARDE: HORAS.slice(8), dias, hh, cheio, livres, chama, proximas, esc, zapOk, FEITOS: 6, META: 10 };
})();
