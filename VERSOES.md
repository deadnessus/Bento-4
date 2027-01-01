# Versões do ERMO guardadas

## ERMO completo (até 27/12/2026)
Antes de o mundo ser limpo, o ERMO tinha: a torre com escadas, a arena com o soldado do futuro (o inimigo),
o soldado de hoje em dia, os três carros e o barco, o lago para nadar, a colina torta e o escorregador,
o prédio em ruínas (com as coisas para pegar, carregar e tacar), as casinhas com portas, as poças, os alvos,
o canhão de treino, os postes e a placa de neon, as caixas de itens e as pedras, plantas e lixo espalhados.

- **Onde está o código:** commit `bd4bcad` da branch `claude/loving-planck-fkbeqs`
  (`git checkout bd4bcad` mostra o jogo inteiro daquele jeito).
- **Onde dá para jogar:** a página privada "Ermo completo (guardado em 27/12)" no Claude.
- Os arquivos de cada parte continuam na pasta `src/` (torre.js, arena.js, inimigo.js, carro.js, lago.js,
  colina.js, predio.js, portas.js, alvos.js, canhao.js, emissivos.js), só não são mais usados pelo jogo.

## ERMO limpo (desde 27/12/2026, a pedido do dono)
O mundo ficou só com o personagem, as coisas dele (pistola, granadas, paraquedas e as roupas de guerreiro),
os movimentos e todos os efeitos de luz e de câmera. O chão é plano no meio, com colinas em volta e montanhas
no fundo (src/mundo.js), e só o capim espalhado.

## A cidade destruída (desde 28/12/2026, a pedido do dono)
No meio do mapa: 4 prédios em ruínas (o prédio do Bento e 3 cópias com outra altura, outra cor de tijolo e outros
móveis, coisas soltas e destroços) e 9 casas destruídas feitas pelo código (src/casas.js), cada uma diferente.
As listas de onde fica cada prédio e cada casa estão em src/main.js (PREDIOS e CASAS).

## O vale inteiro e o acampamento (28/12/2026)
- A cidade enche o vale (src/cidade.js): ruas tortas de asfalto rachado, 70 casas e prédios pequenos e 4 prédios grandes.
- Na praça do meio, o acampamento de guerra (src/acampamento.js) com as pessoas de roupa de soldado (src/gente.js):
  9 andando, 14 dormindo nas camas e o médico, que dá a Re Gun (fuzil que atira seguido, 20% menos dano que a pistola).
- 14 carros nas ruas, entre eles o carro velho, o mais rápido do jogo.
- Céu com nuvens feitas com ruído procedural e o dia e a noite de 11 minutos (5 de manhã, 1 de tarde, 5 de noite).
- Levar tiro faz perder o equilíbrio.

## Chão com areia e entulho, carros de verdade e armas futuristas (28/12/2026)
- O chão da cidade não é mais plano: dunas de areia, ondinhas e montes de entulho (src/mundo.js, definirRelevo).
- Todos os carros são modelos pesquisados (6 do pacote Zuujis Cars, CC0, e o Car Concept).
- Pistola, Re Gun e granada futuristas (Sci-Fi Essentials Kit de Quaternius, CC0).

## Dead Sector 0: o mar, as pessoas que revidam, o baú e a abertura (28/12/2026)
- O jogo se chama Dead Sector 0. A tela inicial tem só o título e o botão Começar.
- A cena de abertura: o personagem acorda deitado, se levanta e pergunta "Onde eu estou? O que aconteceu?".
- Além das montanhas: a praia com 320 coqueiros e o mar (dá para nadar). Uma passagem baixa nas montanhas, a leste.
- Quem leva tiro entra em combate (60 de vida, tiro de 5); esbarrar numa pessoa derruba ela e tira um pouco de vida.
- O baú numa casa sorteada (aparece na bússola, dourado) dá o aparelho de choque, com 3 usos por baú.

## A cidade enche o vale, mais baús, armas nas casas e casas secretas (28/12/2026)
- O vale plano ficou maior (até uns 230 m) e a cidade tem um 4º anel de ruas: 115 casas e prédios (antes 70).
- 6 baús ao mesmo tempo, cada um numa casa sorteada (todos na bússola); abriu, aparece outro em outra casa.
- Armas no chão em 1 de cada 4 construções: o revólver (6 balas, cada tiro vale por dois), o sniper (5 balas,
  tiro 4 vezes mais forte e certeiro) e a Re Gun. Pegou de novo uma arma que já tem: munição cheia.
- 3 casas secretas nas montanhas (cabanas de tábuas num platô escondido, a uns 25 a 32 m de altura), cada uma com um
  baú que não muda de lugar e uma arma em cima da mesa. Elas não aparecem na bússola.
- Os efeitos visuais nas coisas novas: o mar com reflexo planar, 34 poças d'água nas ruas (reflexos em espaço de tela),
  111 postes de luz que acendem de noite (material emissivo com brilho; uns tortos e uns queimados) e o tronco dos
  coqueiros com textura PBR.

## A cidade enche o vale todo, 7 armas diferentes e a arma grande guardada no carro (28/12/2026)
- O vale plano vai até uns 300 m e a cidade enche ele todo: 6 anéis de ruas, 12 ruas que saem do meio e 393 casas e prédios.
- Uma arma em 1 de cada 4 construções, em rodízio (cada grupo de 4 tem uma arma diferente do anterior): 7 tipos.
  Revólver (6 balas, dano x2), Escopeta (8 chumbos, forte de perto, até 30 m), Sniper (5 balas, dano x4, certeiro),
  Submetralhadora (40 balas muito rápidas, dano x0,5), Rifle Laser (raio azul que atravessa até 3 pessoas, dano x2,5),
  Re Gun (30 balas seguidas, dano x0,8) e Lança-granadas (4 granadas que explodem onde batem, até 4,5 m; tira 45 de
  quem estiver perto, você também). As armas novas usam os modelos do pacote de Quaternius com outra cor e tamanho.
- A explosão (da granada e do lança-granadas) agora atinge também as pessoas da cidade.
- Dirigindo, a arma grande (fuzil, sniper, escopeta...) fica guardada e só aparece para mirar ou atirar pela janela:
  antes ela atravessava o carro.

## 4 casas secretas, as duas pessoas que contam os segredos e a física de fratura (28/12/2026)
- 4 casas secretas nas montanhas (cabanas num platô escondido, a uns 17 a 29 m de altura), cada uma com um baú e uma arma.
- Duas casas guardam armas muito boas: o Fuzil Relâmpago (36 balas seguidas, raio amarelo que atravessa até 3 pessoas,
  dano x1,6) e o Canhão de Plasma (8 tiros, bola verde que explode onde bate, até 6 m; tira só 25 de quem atira de perto).
  As outras duas têm o Rifle Laser e o Sniper.
- Duas pessoas paradas na rua em volta da praça contam onde ficam: o Sargento Brasa (o Fuzil Relâmpago) e a Batedora Lia
  (o Canhão de Plasma). Elas dizem o rumo (norte, leste...), a distância e a altura; depois da conversa, o baú daquela
  casa aparece na bússola.
- Física de fratura (src/fratura.js): as coisas soltas da cidade quebram em pedaços com 2 tiros de pistola (1 de revólver
  ou sniper) ou com o fogo de uma explosão; os pedaços voam, giram, quicam e somem depois de uns segundos. A bala que bate
  numa parede arranca lascas dela. Quando o jogo recomeça, tudo volta inteiro.

## O jogo mais suave (28/12/2026)
- As paredes das casas vizinhas (cada quadrado de 64 m) viram uma peça só por material, com a cor de cada casa guardada
  nos vértices: o jogo desenha bem menos coisas por quadro (de umas 3.660 para umas 2.150 chamadas na praça).
- As peças paradas de cada carro também se juntam por material (40 para 28 por carro).
- De longe não se desenham: as casas (no baixo, depois de 270 m), os móveis e as coisas soltas (no baixo, depois de
  65 m e 100 m) e os carros (no baixo, depois de 170 m). Na névoa quase não se nota.
- Baixo mais leve: imagem um pouco menor que a tela (0,85), sem a iluminação global, sem o foco e sem o desfoque de
  movimento (ficam o brilho, a cor, os raios, os reflexos e a luz volumétrica, mais leves).
- Nível novo "Leve" (aparelho fraco): só o brilho, a cor e os raios, imagem menor, sombras menores e sem o reflexo do mar.
- O jogo confere a velocidade o tempo todo: se ficar abaixo de uns 32 quadros por segundo por 3 segundos, desce um nível
  sozinho (até o Leve) e guarda no aparelho.

## Sem opção de gráficos, sempre o melhor, e o jogo mais leve por dentro (28/12/2026)
- Pedido do dono: não tem mais a opção de gráficos nem o ajuste automático. No computador o jogo usa o Alto; no
  celular, todos os efeitos, como no mundo plano (iluminação global, foco, desfoque de movimento, reflexos, luz no ar,
  raios, brilho e cor). Para testes, ?graficos=alto|medio|baixo|celular no endereço.
- O peso saiu do mundo, não dos efeitos: o baú simplificado (103 mil para 10 mil triângulos, cada baú), o carro
  realista (97 mil para 57 mil), as armas no chão sem sombra e só de perto (55 m), os coqueiros só perto da praia,
  as pessoas só até 140 m, o lixo e as pedras das ruas só até 130 m, a grade do chão da cidade de 2 m, e a sombra
  de longe só com as coisas grandes e paradas (chão, casas, prédios). Na praça: de uns 6 milhões para uns 3,9 milhões
  de triângulos por quadro.

## O travamento de verdade: o processador (28/12/2026)
- Medindo o jogo sem desenhar nada, cada quadro gastava uns 58 ms só de JavaScript (o celular trava com isso).
  O maior peso (65%): os 14 carros parados conferiam, a cada quadro, cada caixa de batida da cidade inteira.
  Agora carro parado e sem motorista não confere nada, e o carro andando só olha as caixas a até 30 m dele.
- A câmera (para não entrar nas paredes) conferia cada triângulo das paredes juntadas: agora usa as caixas de batida
  perto e só as paredes a menos de 12 m.
- O capim de perto, quando o jogador muda de quadradinho, conferia as centenas de casas para cada tufo: agora usa uma
  grade de 32 m.
- Resultado medido aqui: de uns 58 ms para uns 19 ms de JavaScript por quadro.

## Duas cabanas realistas nas montanhas (28/12/2026)
- Pedido do dono: "a mais realista possível, umas duas dessas". Mais duas casas secretas (agora são 6), feitas como
  as cabanas de montanha de verdade: base de pedra, paredes de tábuas escuras com esteios nos cantos, telhado de duas
  águas de zinco ondulado com cumeeira e oitões, varanda com degrau e telhadinho, porta entreaberta, janelas com
  batente e venezianas abertas, chaminé de pedra; dentro, cama com cobertor, mesa com lampião, prateleira e fogão a
  lenha com brasa acesa. Texturas escaneadas do Poly Haven (CC0): Dark Planks, Corrugated Iron, Old Wood Floor e
  Old Stone Wall. As 4 casas de antes ficaram iguais e nos mesmos lugares.
- Cabana 5 (sudeste, uns 520 m, 26 m de altura): Lança-granadas e um baú. Cabana 6 (sul, uns 535 m, 24 m): Revólver
  e um baú. Ninguém conta onde elas ficam.

## Nada se atravessa (28/12/2026)
- Pedido do dono: o jogador não atravessa nada. O que dá para pegar (mão ou mochila) é empurrado, como antes; todo o
  resto para o jogador: o lixo, os destroços de concreto, as pedras, as tábuas, os galhos, as latas e os galões das
  ruas e do deserto (os baixinhos, ele sobe por cima, como um degrau), os pés dos coqueiros, os móveis das cabanas
  (mesa, cama, fogão) e os esteios da varanda das cabanas novas. As paredes e as estruturas já eram sólidas.
- Continuam passáveis só o capim, as plantinhas rasteiras e as pedrinhas miúdas do chão.
- Para isso não pesar (são uns 27 mil caixas de batida no mundo), o jogador só confere as caixas a até 14 m dele.

## Paraquedas normal, só bomba quebra as coisas, baús nas casas (28/12/2026)
- O jeito de ficar no paraquedas: o movimento "Glide" do Mesh2Motion deixava o corpo deitado para a frente, como se
  voasse. Agora é o "Pendurado", criado com poses-chave pela skill movimentos-humanos (ferramentas/receita-pendurado.json):
  o corpo em pé, as mãos nas cordas, as pernas juntas com os pés para baixo, balançando de leve.
- As coisas soltas (sacos, caixas, pneus, televisões, cadeiras) só quebram na explosão de uma bomba (a granada e as
  armas que explodem). O tiro nelas só levanta umas lascas.
- Os baús agora ficam só nas casas e prédios normais da cidade: um em cada 4, na mesma casa da arma do chão (98 baús).
  Não mudam de lugar; aberto, o baú some e volta quando o jogo recomeça. As cabanas secretas não têm mais baú (a
  arma continua lá). A bússola mostra os 3 baús fechados mais perto e a casa secreta que alguém contou. O modelo do baú
  é carregado uma vez só e o baú some de longe (70 m).

## A praia em guerra (28/12/2026)
- Em 6 trechos da praia, depois das montanhas (um perto da passagem do leste), tem um acampamento dos soldados de
  roupa azul: 7 guardas no meio da praia, olhando devagar para os lados. Se veem você na praia, todos do acampamento
  vêm atrás de você e atiram (como as pessoas da cidade em combate). Eles não saem da areia.
- Esconder: em pé, eles veem você de até 75 m, para qualquer lado; agachado, só de até 9 m e se você estiver na frente
  deles. As dunas e as paredes tapam a vista (e seguram a bala deles). Se você sai da praia, ou fica agachado onde eles
  não veem, por uns 4 segundos, eles perdem você e voltam para o lugar.
- Na água: o porta-aviões e um navio grande de aço (modelos prontos, licença MIT, ver modelos/LEIA.txt) e uma barcaça
  de desembarque com a rampa na areia. Na areia: dunas pequenas, ouriços tchecos, sacos de areia, blocos de concreto,
  tábuas e chapas de metal (todos sólidos, menos as tábuas).

## Mais coisas que não se atravessam (28/12/2026)
- Conferido com um teste que sorteia pedaços de tudo o que aparece na altura do corpo e vê se tem caixa de batida.
  Passaram a ser sólidos: o pedaço do andar que caiu dentro das casas (virou uma rampa de degraus baixos: dá para
  subir por ele), o pedaço do telhado caído, a frente e a traseira dos carros (a caixa do meio encolhia com o carro
  na diagonal), o tronco dos coqueiros (agora segue o tronco torto), a vitrine tapada com tábuas e a escada de mão
  pendurada do prédio do Bento.

## As pessoas também não atravessam as coisas (28/12/2026)
- As pessoas da cidade e os guardas da praia usam as mesmas caixas de batida do jogador: param nas paredes, nos
  carros, nos destroços e nos móveis. Se uma coisa está no caminho (correndo atrás de você ou voltando para o lugar),
  elas andam ao longo dela para o lado que mais leva aonde querem ir, e depois tentam de novo o caminho direto. Quem
  anda pelas ruas contorna o que estiver no caminho e volta para ele. Quem cai empurrado fica encostado na parede.

## A missão do resgate (28/12/2026)
- Um pai numa casa perto da praça (E para falar): uma cena de conversa em que ele pede para você salvar a família
  dele, presa no navio dos soldados, e pergunta se você aceita (Sim ou Não). Não: nada acontece (dá para falar de novo).
- Sim: a ★ na bússola leva ao navio de carga, num cais da praia do leste, com escada até o convés, contêineres e
  mais 5 guardas de azul. No convés, a casa de metal com a cela: a mãe e o filho sentados no banco. E abre a cela,
  e eles seguem você (andando ou correndo, sem atravessar as coisas; no carro ou nadando, eles vão junto e aparecem
  atrás de você de novo). Durante a missão não dá para usar o paraquedas.
- Na casa do pai: uma cena com o obrigado, a metralhadora (60 balas, atira seguido), o pai escrevendo o seu nome
  (Soldado Real 1324, que fica embaixo do nome VIDA), o abraço, "Onde... onde está o outro?", "Não estava lá...
  sinto muito", e ele senta e chora. Ele chora por um dia do jogo (11 minutos); depois só diz "Você fez tudo o que
  pôde. Eu o respeito.", sem cena.
- A família são pessoas do Microsoft Rocketbox (MIT), com os movimentos da UAL; o choro e o abraço foram criados
  pela skill movimentos-humanos.

## Não perde as coisas ao morrer, e o botão Salvar (29/12/2026)
- Quem morre volta para o começo com a mochila, as armas, o que está vestindo e o que pegou. Os baús abertos e as
  armas pegas não voltam. A missão do resgate continua (se a família estava com você, ela volta para a cela).
- Menu de pausa: botão "Salvar". Guarda o jogo só neste aparelho (localStorage; nada vai para a internet): o lugar,
  a vida, a mochila, o que está vestindo, os baús abertos, as armas pegas, as casas secretas contadas, a missão e a
  hora do dia. Na tela do começo aparece "Continuar" quando há jogo salvo ("Começar" faz um jogo novo).

## Trocar com a mão cheia e salvar tudo (29/12/2026)
- Com a mão cheia (5 coisas pegas), o botão "Segurar na mão" vira "Trocar com o da mão": o que está escolhido na
  barrinha (ou o último que entrou) vai para o chão e o novo fica no lugar dele. Na mochila, "Pôr na mão" também troca:
  o da mão vai para a mochila.
- O jogo salvo guarda tudo o que muda: lugar e câmera, vida e fôlego, mochila, roupas, o que está na mão e o
  quadradinho escolhido, as balas de cada arma, onde está cada coisa solta (as pegas e as quebradas também), os baús,
  as armas pegas, as casas secretas, os carros (lugar, direção, estragos e se você está dentro), as pessoas
  derrubadas e onde cada uma está, a missão (com a família seguindo você) e a hora do dia.

## A casa do pai é uma das casas secretas (29/12/2026)
- O pai da missão do resgate mora na 1ª casa secreta das montanhas: a do leste (a do Fuzil Relâmpago, a uns 535 m
  da praça e 29 m de altura), a mais perto do navio-prisão. A missão começa e termina lá; as cenas usam uma câmera
  dentro da cabana.

## O "Continuar" some na página do Claude (29/12/2026)
- A página de teste do Claude não guarda o localStorage entre uma visita e outra, então o jogo salvo sumia. O jogo
  agora também usa um outro lugar para guardar, quando a página oferece um (`window.__guardaSalvo`): na página do
  Claude é o banco da página, numa parte só do dono. Vale o jogo salvo mais novo dos dois. No queres.games continua
  só o localStorage.

## Pin e trilha até a missão secreta (29/12/2026)
- Um pin vermelho gigante (uns 90 m de altura, girando) em cima da casa secreta do leste, onde o pai pede ajuda,
  e uma trilha de setas amarelas acesas no chão, do começo do jogo até a porta da cabana (as setas que cairiam
  dentro de uma casa não aparecem). Quando o jogador chega na porta, o pin e a trilha somem e não voltam (fica no
  jogo salvo). `src/guia.js`.

## Subir nos navios, nadar dentro da água e o casco fechado (29/12/2026)
- Cada navio grande da praia (o porta-aviões e o navio de aço) tem uma escada de metal no lado virado para a praia.
  Nadando até ela, "Subir no navio" sobe até o convés; lá em cima, "Descer do navio". O convés agora é de verdade
  (a altura dele é medida no modelo): dá para andar em cima do navio.
- Nadar: o corpo ficava em cima da água do mar (um limite antigo de 0,1 m, do lago, segurava o corpo acima da
  água). Agora só o fundo do mar segura, e o corpo fica com a cabeça e os ombros na linha da água.
- O casco dos navios: os materiais têm os dois lados e há um bloco escuro e fechado do fundo do navio até 2 m
  embaixo da água, para não ficar um vazio embaixo do navio.

## Guardas nos navios (30/12/2026)
- Cada navio grande da praia (o porta-aviões e o navio de aço, nos 6 acampamentos) tem 3 guardas de roupa azul no
  convés, em volta da escada, olhando para a praia: 36 ao todo. São os mesmos guardas da praia: se veem você, todos
  do acampamento entram em combate; agachado, eles só veem de perto e de frente. Eles não descem do navio.

## A parte de dentro dos navios, nada atravessa, e os guardas andam e atacam (30/12/2026)
- A batida dos navios grandes agora segue o formato deles: uma grade de 2,5 m com a altura do navio em cada ponto
  (medida por cima, no próprio modelo, em modelos/navios/<nome>-conves.json). O convés, a ilha do porta-aviões, as
  chaminés e as cabines do navio de aço seguram o corpo; antes, a ilha e as cabines eram atravessadas.
- O porta-aviões tem uma parte de dentro: uma sala de carga embaixo do convés, com luzes no teto, canos, caixotes e
  tambores. "Entrar no navio" na escotilha do convés (perto da escada) leva para dentro; "Subir para o convés", no
  pé da escada de dentro, traz de volta. As paredes e os caixotes não deixam passar.
- Os guardas da praia e dos navios fazem ronda (andam devagar uns 8 m para um lado e voltam, parando nas pontas) e,
  em combate, atiram de até 30 m quando veem você (antes, só a 13 m).

## Entrar no navio (30/12/2026)
- A escotilha da parte de dentro agora fica no convés, logo ao lado do alto da escada de subir (3,5 m), com uma luz
  verde e uma seta verde acesa girando em cima dela. "Entrar no navio" leva para a sala de carga.
- O navio de aço também ganhou a sala de carga (embaixo do convés mais baixo dele).
- Uma boia laranja acesa marca o pé da escada na água, para achar a subida nadando.
- A escada vai até a altura do convés (quando a beirada é mais baixa, um degrau de metal cobre a diferença).

## O porão dos navios grandes (30/12/2026)
- Toda a parte de baixo do convés dos navios grandes virou um porão por onde se anda (chão, teto, paredes do casco, colunas, caixotes e luzes no teto). Entra-se pela escotilha ao lado da escada.
- A câmera fica dentro do porão (entre o chão e o teto) e não atravessa o casco.
- Uma lâmpada acompanha você lá dentro, e as paredes têm um brilho fraco próprio.
- 4 guardas a mais em cada porão (7 por navio grande). Só veem você quando você está no porão deles.
- A cela da missão do resgate, com a mãe e o menino, mudou para o porão do porta-aviões da praia do leste.

## O porão mais realista (30/12/2026)
- Chão de chapa xadrez, paredes de aço enferrujado e teto de chapa rebitada, com fotos de chapas de verdade (Poly Haven, CC0).
- Vigas em I no lugar das colunas, barris de óleo e caixas de munição de verdade (Poly Haven, CC0), pilhas de caixotes, canos no teto e luzes com grade.
- A câmera também para nas coisas baixas (caixotes, barris).
- Quando você entra no porão, os guardas de fora desistem na hora: só os de dentro atacam lá dentro.

## Mais guardas nos navios (30/12/2026)
- Cada navio grande agora tem 13 guardas: 4 no convés e 9 no porão (antes eram 3 e 4).
- A lâmpada que acompanha você no porão ficou mais fraca e mais curta, para as paredes perto não ficarem brancas.

## Câmera e menos travadas (30/12/2026)
- A câmera agora confere 5 raios (o do meio e os 4 cantos da lente) contra as paredes e fica 0,35 m antes delas: não vê mais através das paredes quando encosta.
- Os guardas do porão só aparecem e só se mexem com você no porão deles; com você num porão, os de fora não são desenhados.
- As pessoas só animam o esqueleto mais perto (até 60 a 70 m, antes 90 a 120 m).

## Caixotes de verdade, câmera no porão, vento, névoa baixa e cor mais quente (30/12/2026)
- Os caixotes do porão agora são modelos de verdade (Poly Haven, CC0): um caixote militar e um caixote de madeira de navio, em pilhas de 2.
- No porão, a câmera nunca sai para o casco, e o porão continua desenhado enquanto você está nele (antes, com a câmera encostada no casco, o porão sumia e aparecia o lado de fora).
- Vento: o capim, as plantas, os galhos secos e as folhas dos coqueiros balançam, em rajadas.
- Névoa baixa: mais névoa perto do chão (vales, mar, cidade), limpando no alto das montanhas.
- A correção de cor ficou mais quente.

## Porão sem o casco cortando, mais guardas, erosão, sol baixo e perspectiva aérea (30/12/2026)
- Com você no porão, o navio de fora não é desenhado: o casco do modelo, mais estreito embaixo, cortava o porão por dentro (as paredes cinzas e a tela cinza das fotos do dono).
- A câmera: os raios dos cantos que começam dentro de uma coluna ou parede saem do meio.
- 16 guardas no porão de cada navio grande (antes 9).
- Erosão pela água nas montanhas: 60 mil gotas de chuva cavam sulcos e ravinas (src/erosao.js). Não vale na cidade, nas casas secretas, na passagem do leste nem na praia.
- Sol baixo: no máximo uns 30 graus, com sombras compridas o dia todo.
- Perspectiva aérea: o que está longe perde cor e fica azulado e mais claro.

## O beco da foto de referência (01/01/2027)
- O jogo começa num beco estreito (src/beco.js), como a foto que o dono mandou: prédios de concreto dos dois lados, varandas, janelas com tábuas, ar-condicionado, portas de aço, asfalto rachado, calçadas, sacos de areia, grades, jipe abandonado, fios e uma coluna de fumaça.
- Começa em primeira pessoa, com o fuzil tático (src/fuzil-tatico.js: trilhos, carregador curvo, coronha, mira holográfica com retículo vermelho aceso e luvas) e o balanço da arma.
- Texturas desenhadas pelo jogo (src/texturasCanvas.js): concreto e asfalto. Fachadas, blocos e jipes na cidade (src/fachadas.js). Feixes de luz e fumaça baixa (src/atmosfera.js).
- HUD: bússola com graus e pontinhos, AUTO/SEMI, minimapa, objetivo. Imagem mais nítida: menos névoa e menos desfoque.
