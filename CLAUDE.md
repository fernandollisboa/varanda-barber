# CLAUDE.md

Varanda Barber: agendamento de corte, mesmo esquema do tô lisa (HTML/CSS/JS puros, Firebase via REST, sem servidor). tudo em pt-BR.
o mapa está no README.

## regras que não se quebram

- **sem dependência no site, sem framework, sem build.** `package.json` é só ferramenta de teste.
- **aspas simples no `const DB = '...'`**: o `specs/_serve.cjs` troca a linha pelo banco falso.
- **o banco é hostil**: texto passa por `esc()` antes de `innerHTML`, o que vem do banco passa por `clean()`.
- **nome e telefone nunca ficam à vista**: o pedido mora em dois lugares, `agenda/` (nome e WhatsApp, só lê quem manda a senha do
  barbeiro na busca) e `ocupado/` (só diz que a hora tem dono). o cliente só cria, e só solta com a `chave` que mora no celular dele.
- **fidelidade**: `cartoes/<WhatsApp>` é só um número. quem soma é a agenda do barbeiro, com a `prova` da senha, uma vez por corte
  (`ocupado/.../contou`). a prova usada não serve de novo: apaga antes de gravar a próxima.
- **mexeu no `database.rules.json`**, mexa no `_banco.cjs` e no `specs/regras.cjs`, que roda os mesmos casos nos dois. a senha se cria
  uma vez só, pelo link `?admin&criar`.
- **serviços**: nome, preço e tempo ficam em `SERVICOS`, no `app.js`. no banco, sem `servico` é corte; `dois` (corte e barba) ocupa duas meias horas seguidas que entram e saem juntas. barba não conta no cartão. serviço novo pede mudança em `database.rules.json`.
- **service worker**: mudou a estratégia, troque o nome `CACHE`.

## comandos

`npm run dev` · `npm test` (os cenários, no navegador) · `npm run unidade` (menos de 1 s, sem navegador nem `npm ci`) · `npm run regras` (o banco de verdade, no emulador do Firebase; precisa de Java) · `npm run qualidade` (verde antes de subir) · `npm run lighthouse` (desempenho, mínimo 98 no `lighthouserc.json`; o CI cobra).

## onde o teste entra

- a pessoa vê ou toca: cenário em `specs/features/`, com as palavras de quem usa.
- é conta, data, formato ou decisão com entrada e saída: unidade em `specs/unidade/`. o `_recorte.mjs` pega a função do `app.js` pelo
  nome, então ela precisa começar com 2 espaços e `const nome =` ou `function nome(`.
- é regra do banco: `specs/regras.cjs`. bug corrigido ganha teste no lugar mais simples que pegaria ele.
