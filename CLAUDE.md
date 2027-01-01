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
- **service worker**: mudou a estratégia, troque o nome `CACHE`.

## comandos

`npm run dev` · `npm test` · `npm run regras` (o banco de verdade, no emulador do Firebase; precisa de Java) · `npm run qualidade` (verde antes de subir) · `npm run lighthouse` (desempenho, mínimo 98 no `lighthouserc.json`; o CI cobra).
