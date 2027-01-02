# language: pt
Funcionalidade: Agendar corte na Varanda
  O cliente escolhe o dia (segunda a sábado) e a hora (de 30 em 30 minutos, das 9:00 às 18:30, manhã e tarde) na mesma
  tela, e confirma com nome e zap. O horário só vale quando o barbeiro aceita pela agenda dele (?admin), que só abre com a senha dele.

  Contexto:
    Dado que hoje é terça, 10/3, às 8h

  Cenário: o cliente marca e fica esperando o barbeiro
    Quando Ana marca o horário de 10h de hoje
    Então Ana vê "Falta o Luique confirmar"

  Cenário: com a manhã lotada, a tarde continua à mão
    Dado que a manhã de hoje está toda ocupada
    Quando Bruno escolhe o dia de hoje
    Então a manhã está lotada e a tarde dá pra escolher

  Cenário: com hoje lotado, já abre no primeiro dia com vaga
    Dado que hoje está todo ocupado
    Quando Bruno abre o link
    Então o dia que abre é "qua 11/3"

  Cenário: sem internet, nenhum horário aparece como livre
    Dado que o celular está sem internet
    Quando Bruno abre o link
    Então aparece "Não deu pra ver os horários"
    E nenhum horário aparece
    Quando a internet volta e Bruno tenta de novo
    Então o horário de 11h está livre

  Cenário: o horário que saiu enquanto o cliente escrevia não é dele
    Quando Bruno escolhe 10h de hoje
    E o horário de 10h de hoje sai enquanto Bruno escreve
    E Bruno confirma com nome e zap
    Então aparece "Esse horário acabou de sair"
    E o horário de 10h está ocupado

  Cenário: a internet que oscila no meio não some com o pedido
    Quando Bruno marca 10h de hoje e a releitura do dia falha no meio
    Então Bruno vê "10:00"

  Cenário: com o app aberto há horas, o horário que passou não dá pra marcar
    Quando Bruno abre o link
    E o celular fica aberto até as 15h
    E Bruno toca no horário de 10h
    Então aparece "Esse horário já passou"
    E o horário de 10h está ocupado

  Cenário: quem volta pro app vê os horários de agora
    Quando Bruno abre o link
    E o celular fica aberto até as 15h
    E Bruno volta pro app
    Então o horário de 10h está ocupado
    E aparece "já passou"
    E o horário de 16h está livre

  Cenário: sem internet, quem já tem pedido não acha que perdeu
    Dado que Ana pediu o horário de 10h de hoje
    E que o celular está sem internet
    Quando Ana abre o link
    Então aparece "Não deu pra ver seu pedido"
    Quando a internet volta e Ana tenta de novo
    Então ela vê só o pedido, com o botão de remarcar

  Cenário: dá pra pegar meia hora
    Quando Ana marca o horário das "10:30" de hoje
    Então Ana vê "10:30"

  Cenário: na chegada, já dá pra escolher o dia
    Quando Bruno abre o link
    Então já dá pra escolher o dia

  Cenário: quem já marcou neste celular não digita nome e zap de novo
    Dado que Bruno já marcou antes neste celular
    Quando Bruno escolhe 10h de hoje
    Então nome e zap já vêm preenchidos

  Cenário: sem o zap não confirma
    Quando Bruno escolhe 10h de hoje e confirma só com o nome
    Então aparece "Falta o WhatsApp com DDD"

  Cenário: horário pedido não fica livre pra mais ninguém
    Dado que Ana pediu o horário de 10h de hoje
    Quando Bruno escolhe o dia de hoje
    Então o horário de 10h está ocupado
    E o horário de 11h está livre

  Cenário: com um pedido em aberto, o cliente só vê o pedido
    Dado que Ana pediu o horário de 10h de hoje
    Quando Ana abre o link
    Então ela vê só o pedido, com o botão de remarcar

  Cenário: remarcar troca o horário e libera o antigo
    Dado que Ana pediu o horário de 10h de hoje
    Quando Ana remarca pro horário de 11h de hoje
    Então Ana vê "11:00"
    E na agenda do barbeiro Ana está só às 11h

  Cenário: remarcar em duas abas não apaga o horário novo
    Dado que Ana pediu o horário de 10h de hoje
    Quando Ana remarca pro horário de 11h em duas abas
    Então no banco, o horário de 11h de hoje é de Ana
    E no banco, o horário de 10h de hoje está solto

  Cenário: se a internet cai na remarcação, o horário antigo é solto na próxima visita
    Dado que Ana pediu o horário de 10h de hoje
    E que a internet cai na hora de soltar um horário
    Quando Ana remarca pro horário de 11h de hoje
    Então no banco, o horário de 10h de hoje é de Ana
    Quando a internet volta
    E Ana abre o link
    Então no banco, o horário de 10h de hoje está solto
    E Ana vê "11:00"

  Cenário: remarcar de novo solta também o horário que ficou preso
    Dado que Ana pediu o horário de 10h de hoje
    E que a internet cai na hora de soltar um horário
    Quando Ana remarca pro horário de 11h de hoje
    E a internet volta
    E Ana remarca pro horário de 12h de hoje
    Então no banco, o horário de 10h de hoje está solto
    E no banco, o horário de 11h de hoje está solto
    E no banco, o horário de 12h de hoje é de Ana

  Cenário: o pedido gravou mas a resposta se perdeu, e tentar de novo funciona
    Dado que a resposta do próximo pedido vai se perder
    Quando Bruno escolhe 10h de hoje
    E Bruno confirma com nome e zap
    Então aparece "Sem conexão, tenta de novo"
    Quando Bruno confirma com nome e zap
    Então aparece "Falta o Luique confirmar"
    E no banco, o horário de 10h de hoje é de Bruno

  Cenário: o pedido vai pro zap do Luique com o link pra aceitar
    Quando Ana marca o horário de 10h de hoje
    Então o botão do zap manda pro Luique o link do pedido de 10h de hoje

  Cenário: o barbeiro vê o zap de quem pediu
    Quando Ana marca o horário de 10h de hoje
    E o barbeiro abre a agenda
    Então ele vê o pedido de Ana com o zap "(79) 99999-1234"

  Cenário: o barbeiro aceita e o cliente vê confirmado
    Dado que Ana pediu o horário de 10h de hoje
    Quando o barbeiro aceita o pedido de Ana pelo link dele
    Então Ana vê "Confirmado"

  Cenário: quem volta pro app vê que o barbeiro confirmou
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E Ana volta pro app
    Então aparece "Confirmado"

  Cenário: se o horário passou pra outra pessoa, o celular não mostra o pedido dela
    Quando Ana marca o horário de 10h de hoje
    E o pedido das 10h de hoje sai e Bruno pega a hora
    E Ana volta pro app
    Então já dá pra escolher o dia
    E o horário de 10h está ocupado

  Cenário: quem deixou o app aberto de um dia pro outro vê que o corte é hoje
    Quando Ana marca o horário de 10h de amanhã
    E o celular fica aberto até a manhã seguinte
    E Ana volta pro app
    Então aparece "hoje, qua 11/3"

  Cenário: o topo rola junto e a barra de baixo fica
    Quando Bruno abre o link
    E Bruno rola até o fim
    Então o topo saiu da tela e a barra continua
    E dá pra tocar no último horário
    Quando Bruno toca no último horário
    E Bruno rola até o fim
    Então dá pra tocar no último horário

  Cenário: com internet lenta, quem já tem pedido não vê horário pra marcar de novo
    Dado que Ana pediu o horário de 10h de hoje
    E a leitura do pedido demora
    Quando Ana abre o link
    E Ana abre a parte "Horários"
    Então aparece "Vendo seu horário"
    Quando a leitura do pedido chega
    Então aparece "Falta o Luique confirmar"

  Cenário: com internet lenta, o pedido aparece assim que grava
    Quando Bruno escolhe 10h de hoje
    E a leitura do pedido demora
    E Bruno confirma com nome e zap
    Então aparece "Falta o Luique confirmar"
    E nenhum horário aparece
    Quando a leitura do pedido chega
    Então aparece "Falta o Luique confirmar"

  Cenário: com internet lenta, desistir de remarcar volta pro pedido na hora
    Dado que Ana pediu o horário de 10h de hoje
    Quando Ana abre o link
    E Ana toca em remarcar
    E a leitura do pedido demora
    E Ana deixa como está
    Então aparece "Falta o Luique confirmar"
    E nenhum horário aparece
    Quando a leitura do pedido chega
    Então aparece "Falta o Luique confirmar"

  Cenário: o relógio do celular adiantado não some com o pedido
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E são 15h
    E Ana volta pro app
    E Ana abre a parte "Fidelidade"
    Então a fidelidade de Ana tem 1 corte
    Quando são 8h
    E Ana abre o link
    Então aparece "Confirmado"
    Quando Ana abre a parte "Fidelidade"
    Então a fidelidade de Ana tem 0 cortes

  Cenário: o relógio acerta com o app aberto e o pedido volta sem recarregar
    Quando Ana marca o horário de 10h de hoje
    E são 15h
    E Ana volta pro app
    Então aparece "Marcar horário"
    Quando são 8h
    E a leitura do pedido demora
    E Ana volta pro app
    Então nenhum horário aparece
    Quando a leitura do pedido chega
    Então aparece "Falta o Luique confirmar"

  Cenário: o corte confirmado entra na fidelidade depois do horário
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E Ana abre a parte "Fidelidade"
    Então a fidelidade de Ana tem 0 cortes
    Quando são 15h
    E Ana volta pro app
    Então a fidelidade de Ana tem 1 corte

  Cenário: o corte vai pro banco quando o Luique abre a agenda, e aparece em outro celular
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E no celular do barbeiro também são 15h
    E o Luique abre a agenda
    Então no banco, o cartão de "79999991234" tem 1 corte
    Quando Ana põe o WhatsApp "+55 (79) 99999-1234" num celular novo
    Então o cartão tem 1 de 10

  Cenário: abrir a agenda de novo não conta o mesmo corte duas vezes
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E no celular do barbeiro também são 15h
    E o Luique abre a agenda
    Então no banco, o cartão de "79999991234" tem 1 corte
    Quando o Luique abre a agenda
    Então ele vê o pedido de Ana já aceito
    E no banco, o cartão de "79999991234" tem 1 corte
    Quando são 15h no celular de Ana
    E Ana abre o link
    E Ana abre a parte "Fidelidade"
    Então a fidelidade de Ana tem 1 corte

  Cenário: o Luique vê na agenda que o corte é o grátis
    Dado que Ana já fez 10 cortes
    Quando Ana marca o horário de 10h de hoje
    E o Luique abre a agenda
    Então no pedido de Ana aparece "Corte grátis"

  Cenário: o Luique demorou 20 dias pra abrir a agenda e o corte ainda entra
    Dado que Ana cortou há 20 dias e o Luique tinha confirmado
    Quando o Luique abre a agenda
    Então no banco, o cartão de "79999991234" tem 1 corte

  Cenário: aceitar enquanto a agenda soma cortes não dá erro nem perde corte
    Dado que Ana cortou em 5 dias seguidos e o Luique tinha confirmado
    E que Bia pediu o horário de 10h de hoje
    Quando o barbeiro aceita o pedido de Bia pelo link dele
    Então no banco, o cartão de "79999991234" tem 5 cortes

  Cenário: WhatsApp faltando um número não abre o cartão de outra pessoa
    Quando Ana põe o WhatsApp "79 9999-1234" num celular novo
    Então aparece "Confere o WhatsApp: DDD e os 9 números"

  Cenário: ver o cartão de outro número não muda o WhatsApp do pedido
    Dado que Ana já fez 2 cortes
    E que o cartão de "79988887777" tem 10 cortes
    Quando Ana marca o horário de 10h de hoje
    E Ana abre a parte "Fidelidade"
    E Ana troca o número do cartão pra "(79) 98888-7777"
    Então o cartão tem 10 de 10
    Quando Ana abre a parte "Meu horário"
    Então a mensagem pro Luique não diz "corte grátis"
    Quando Ana remarca pro horário de 11h de hoje
    E o barbeiro abre a agenda
    Então ele vê o pedido de Ana com o zap "(79) 99999-1234"

  Cenário: o pedido ficou sem resposta e a pessoa desiste, a hora volta a ficar livre
    Dado que a resposta do próximo pedido vai se perder
    Quando Ana escolhe 10h de hoje e confirma, sem resposta
    E Ana fecha a gaveta
    Então no banco, ninguém pediu 10h de hoje
    E o horário de 10h está livre

  Cenário: o app fechou antes da resposta e o pedido gravado continua sendo da pessoa
    Dado que a resposta do próximo pedido vai se perder
    Quando Ana escolhe 10h de hoje e confirma, sem resposta
    E o Luique confirma o pedido das 10h de hoje
    E são 9h
    E Ana abre o link
    Então Ana vê "Confirmado"

  Cenário: tocar de novo no horário desmarca
    Quando Ana abre o link
    E Ana toca no horário das 10:00
    Então o horário das 10:00 está escolhido e dá pra marcar
    Quando Ana toca no horário das 10:00
    Então nenhum horário está escolhido
    Quando Ana toca no horário das 11:00
    Então o horário das 11:00 está escolhido e dá pra marcar

  Cenário: corte e barba ocupa dois horários seguidos e é um pedido só
    Quando Ana marca "Corte e barba" às 10h de hoje
    Então aparece "Corte e barba · R$ 60"
    E a mensagem pro Luique diz "Pedi corte e barba"
    Quando Bia abre o link
    Então os horários das 10:00 e das 10:30 estão ocupados
    Quando o barbeiro abre a agenda
    Então ele vê 1 pedido, "10:00, até 11:00 · Ana", de "Corte e barba"
    Quando o barbeiro aceita o pedido de Ana pelo link dele
    Então Ana vê "Confirmado"

  Cenário: barba não conta no cartão, e corte e barba conta um corte
    Quando Ana marca "Barba" às 9h de hoje
    E o Luique confirma o pedido das 9h de hoje
    E Bia marca "Corte e barba" às 10h de hoje com outro WhatsApp
    E o Luique confirma o pedido das 10h de hoje
    E no celular do barbeiro também são 15h
    E o Luique abre a agenda
    Então no banco, o cartão de "79988887777" tem 1 corte
    E no banco, o cartão de "79999991234" tem 0 cortes

  Cenário: com o corte grátis, no corte e barba a pessoa paga só a barba
    Dado que Ana já fez 10 cortes
    Quando Ana marca "Corte e barba" às 10h de hoje
    Então aparece "Corte e barba · R$ 25, com o corte grátis"
    E a mensagem pro Luique diz "É o meu corte grátis da fidelidade"
    Quando o barbeiro abre a agenda
    Então ele vê 1 pedido, "10:00, até 11:00 · Ana", de "Corte e barba, R$ 25"
    E no pedido de Ana aparece "Corte grátis"

  Cenário: depois do corte feito, a agenda ainda mostra o preço com o corte grátis
    Dado que Ana já fez 10 cortes
    Quando Ana marca "Corte e barba" às 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E no celular do barbeiro também são 15h
    E o Luique abre a agenda
    Então no banco, o cartão de "79999991234" tem 11 cortes
    E no pedido de Ana aparece "Corte e barba, R$ 25"
    E no pedido de Ana aparece "Corte grátis"

  Cenário: sem uma hora inteira livre, corte e barba não dá pra escolher
    Dado que Bia pediu o horário de 11h de hoje
    Quando Ana abre o link
    E Ana abre o pedido das 10:30
    Então dá pra escolher "Corte" e "Barba", mas não "Corte e barba"
    E aparece "11:00 ocupado"
    Quando Ana fecha a gaveta
    E Ana abre o pedido das 18:30
    Então dá pra escolher "Corte" e "Barba", mas não "Corte e barba"
    E aparece "fecha às 19h"

  Cenário: remarcando pro lado do próprio horário, o app diz que o seguinte é o da pessoa
    Quando Ana marca "Corte" às 11h de hoje
    E Ana remarca e abre o pedido das 10:30
    Então dá pra escolher "Corte" e "Barba", mas não "Corte e barba"
    E aparece "11:00 é o seu"

  Cenário: se o horário seguinte sai enquanto a pessoa escreve, o app explica
    Quando Ana abre o link
    E Ana abre o pedido das 10:00
    E nisso Bia pega o horário das 10:30
    E Ana confirma "Corte e barba"
    Então aparece "não cabe mais 1 hora aqui"
    E o horário de 10h está livre

  Cenário: se a resposta do corte e barba se perde, o serviço fica travado até fechar
    Dado que a resposta do próximo pedido vai se perder
    Quando Ana abre o link
    E Ana abre o pedido das 10:00
    E Ana confirma "Corte e barba"
    Então aparece "Sem conexão, tenta de novo"
    E o serviço não dá pra trocar
    Quando Ana fecha a gaveta
    Então no banco, ninguém pediu 10h de hoje
    E o horário das 10:30 está livre

  Cenário: outra aba marcou corte e barba por cima do horário aberto nesta
    Quando Ana abre o link
    E Ana abre o pedido das 10:30
    E na outra aba Ana marca "Corte e barba" às 10h de hoje
    E Ana confirma "Corte"
    Então aparece "Corte e barba · R$ 60"
    E no banco, o horário de 10h de hoje é de Ana

  Cenário: remarcar corte e barba solta os dois horários de antes
    Quando Ana marca "Corte e barba" às 10h de hoje
    E Ana remarca pras 15h sem mexer no serviço
    Então aparece "Corte e barba"
    Quando Bia abre o link
    Então os horários das 15:00 e das 15:30 estão ocupados
    E o horário de 10h está livre
    E o horário das 10:30 está livre

  Cenário: trocar de dia desliza os horários pro lado certo
    Quando Ana abre o link
    E Ana toca no dia seguinte
    Então os horários entram pela direita
    E no fim só ficam os horários do dia escolhido
    Quando Ana toca no dia de hoje
    Então os horários entram pela esquerda

  Cenário: quem desligou as animações do celular troca de dia sem movimento
    Dado que o celular está com as animações desligadas
    Quando Ana abre o link
    E Ana toca no dia seguinte
    Então os horários trocam parados

  Cenário: alguém marcou enquanto os horários deslizavam
    Quando Ana abre o link
    E Bia marca 11h de amanhã e Ana toca no dia seguinte
    Então o horário de 11h está ocupado

  Cenário: nome com código escrito dentro aparece como texto na agenda
    Dado que alguém mal-intencionado pediu o horário de 10h com código no nome
    Quando o Luique abre a agenda
    Então o nome aparece escrito como foi digitado e nenhum código rodou

  Cenário: nome e telefone só abrem com a senha do Luique
    Quando Ana marca o horário de 10h de hoje
    Então nem nome nem telefone aparecem pra quem não tem a senha

  Cenário: com 9 cortes falta um pro corte grátis
    Dado que Ana já fez 9 cortes
    Quando Ana abre o link
    E Ana abre a parte "Fidelidade"
    Então o cartão tem 9 de 10
    E aparece "Falta 1 corte pro seu corte grátis"

  Cenário: com 10 cortes o próximo é grátis
    Dado que Ana já fez 10 cortes
    Quando Ana abre o link
    E Ana abre a parte "Fidelidade"
    Então o cartão tem 10 de 10
    E aparece "O próximo é grátis"

  Cenário: marcando o corte grátis, o Luique fica sabendo no WhatsApp
    Dado que Ana já fez 10 cortes
    Quando Ana marca o horário de 10h de hoje
    Então a mensagem pro Luique diz "É o meu corte grátis da fidelidade"

  Cenário: o décimo corte, já feito, não é o grátis
    Dado que Ana já fez 9 cortes
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E são 15h
    E Ana abre a parte "Fidelidade"
    Então o cartão tem 10 de 10
    E aparece "O próximo é grátis"

  Cenário: o corte grátis feito entra no cartão e ele recomeça
    Dado que Ana já fez 10 cortes
    Quando Ana marca o horário de 10h de hoje
    E Ana abre a parte "Fidelidade"
    Então aparece "O corte de ter 10/3 é grátis"
    Quando o Luique confirma o pedido das 10h de hoje
    E são 15h
    E Ana volta pro app
    Então o cartão tem 0 de 10
    E só o último corte aparece como grátis
    Quando Ana abre a parte "Horários"
    E Ana escolhe 17h e confirma
    Então a mensagem pro Luique não diz "corte grátis"

  Cenário: corte grátis que o Luique ainda não confirmou não vira outro grátis
    Dado que Ana já fez 10 cortes
    Quando Ana marca o horário de 10h de hoje
    E são 15h
    E Ana toca em remarcar
    E Ana escolhe 17h e confirma
    Então a mensagem pro Luique não diz "corte grátis"
    Quando Ana abre a parte "Fidelidade"
    Então aparece "Seu último corte espera confirmação"

  Cenário: o décimo corte conta mesmo com o app aberto, e o próximo já sai grátis
    Dado que Ana já fez 9 cortes
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E são 15h
    E Ana toca em remarcar
    E Ana escolhe 17h e confirma
    Então a mensagem pro Luique diz "É o meu corte grátis da fidelidade"

  Cenário: pedido que o barbeiro não confirmou não entra na fidelidade
    Quando Ana marca o horário de 10h de hoje
    E são 15h
    E Ana volta pro app
    E Ana abre a parte "Fidelidade"
    Então a fidelidade de Ana tem 0 cortes

  Cenário: marcar de novo com o app aberto não perde o corte de antes
    Quando Ana marca o horário de 10h de hoje
    E o Luique confirma o pedido das 10h de hoje
    E são 15h
    E Ana toca em remarcar
    E Ana escolhe 17h e confirma
    E Ana abre a parte "Fidelidade"
    Então a fidelidade de Ana tem 1 corte

  Cenário: a barbearia mostra a varanda e volta pro horário
    Quando Bruno abre o link
    E Bruno abre a parte "Barbearia"
    Então aparece "Segunda a sábado, das 9h às 19h"
    E a foto da varanda abriu
    Quando Bruno abre a parte "Horários"
    Então já dá pra escolher o dia

  Esquema do Cenário: em tela baixa, os botões do pedido continuam ao alcance
    Dado que a tela tem <largura> por <altura>
    E que Ana pediu o horário de 10h de hoje
    Quando Ana abre o link
    Então o botão do WhatsApp aparece sem rolar
    E rolando até o fim ela alcança o de remarcar

    Exemplos:
      | largura | altura |
      | 1366    | 641    |
      | 1366    | 561    |
      | 360     | 561    |

  Cenário: com o celular deitado, a página rola até o botão de remarcar
    Dado que a tela tem 932 por 430
    E que Ana pediu o horário de 10h de hoje
    Quando Ana abre o link
    Então rolando até o fim ela alcança o de remarcar

  Cenário: depois do último horário, o primeiro dia já é amanhã
    Dado que hoje é terça, 10/3, às 19h
    Quando Bruno abre o link
    Então o primeiro dia é "qua 11/3"

  Cenário: depois do último horário, o barbeiro vê o pedido do último dia que o cliente alcança
    Dado que hoje é terça, 10/3, às 19h
    E que Caio pediu 10h do último dia que aparece
    Quando o barbeiro abre a agenda
    Então ele vê a agenda com o pedido de Caio pra aceitar

  Cenário: sem internet, a agenda não finge que está vazia
    Dado que o celular está sem internet
    Quando o barbeiro abre a agenda
    Então aparece "Não deu pra ver os pedidos"

  Cenário: o Luique cria a senha pelo link e já cai na agenda
    Dado que o Luique ainda não criou a senha
    Quando o Luique abre o link de criar senha e cria "navalha77"
    Então ele vê a agenda vazia

  Cenário: o link de criar senha só vale uma vez
    Dado que o Luique já criou a senha
    Quando alguém abre o link de criar senha e cria "outra1234"
    Então aparece "a senha já foi criada"

  Cenário: senha errada não abre a agenda
    Dado que o Luique já criou a senha
    E que Ana pediu o horário de 10h de hoje
    Quando alguém abre a agenda e entra com a senha "chute123"
    Então aparece "senha errada"

  Cenário: com a senha, o Luique entra em qualquer celular
    Dado que o Luique já criou a senha
    E que Ana pediu o horário de 10h de hoje
    Quando o Luique entra na agenda num celular novo com a senha certa
    Então ele vê a agenda com o pedido de Ana pra aceitar
