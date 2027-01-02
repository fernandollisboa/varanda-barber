# Varanda Barber

agendamento de corte pelo link do zap. o cliente escolhe dia e hora (9h às 18h, domingo fecha), põe o nome e pede.
dia e hora numa tela só e, numa gaveta, o serviço (corte, barba ou corte e barba), nome e zap. a barra de baixo leva pra fidelidade (os cortes confirmados, guardados no banco pelo WhatsApp da pessoa: com 10, o próximo é grátis) e pra barbearia. o cliente manda o pedido pro zap do barbeiro, que aceita na agenda (`?admin`, com a senha dele). sem app, sem servidor, sem build.

- `index.html`, `style.css`, `app.js`: o site (GitHub Pages). `sw.js`: cache. `database.rules.json`: regras do Firebase.
- `specs/`: um cucumber (`features/agenda.feature`). o banco é falso, em memória (`_banco.cjs`).

## comandos

- `npm ci`, `npm run dev` → http://localhost:8000 (barbeiro: `/?admin`)
- `npm test` · `npm run qualidade` (o que o CI cobra)
- `npm run lighthouse`: a nota de desempenho, que o CI também cobra (mediana de 5, mínimo 98; precisa do Chrome)

## no ar

o que falta e os links: `PRA-VALER.txt`.
