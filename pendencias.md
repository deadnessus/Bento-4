# Pendências

## Texturas

### Abertas

#### T-003 · Soldado, barco e prédio: o celular carrega as mesmas texturas do computador (celular em 145 MB, computador em 161,5 MB)
- **Gravidade:** importante
- **Desde:** deb416c, 22/12/2026 (continua o problema da T-002, que era da moça) · atualizado na rodada 2, 4cde462, 22/12/2026
- **Textura e cena:** `modelos/soldado.glb`: #53 (corpo, cor, 1024) e #55 (cabeça, cor, 1024), 5,3 MB cada; #57 (equipamento, cor, 512×256), 0,7 MB; #59 (capacete, cor, 512), #54, #56, #58, #60 (relevos, 512) e #61, #62 (pistola no coldre, 512), 1,3 MB cada · cenas soldado-frente e soldado-frente (celular)
- **O que já melhorou (rodada 2):** o equipamento e o capacete passaram para 512 como recomendado, sem perder nada na tela. O soldado caiu de 29,3 MB para 20,4 MB e o jogo de 105,8 MB para 96,1 MB.
- **O que ainda está errado e o que deveria ser:** o celular continua carregando a mesma coisa (96,0 MB, sem reduzir nada), bem acima dos uns 60 MB recomendados para celular. No celular, a cor do corpo e da cabeça em 512 bastaria (economiza uns 8 MB). Outra economia grande, que não é do soldado: o inimigo da arena manda para a placa uma segunda cópia das texturas do personagem (#49 igual à #45 e #52 igual à #47, 10,6 MB a mais); se as duas cópias usassem a mesma textura, sobraria esse espaço.
- **Atualização (barco, 63dded7, 22/12/2026):** o barco novo (`modelos/barco.glb`) trouxe 3 imagens de 1024 (#48 cor, #49 relevo, #50 aspereza e metal), 5,3 MB cada, 16 MB a mais. O celular agora carrega 112 MB (antes 96 MB), quase o dobro do recomendado. No celular, as três do barco em 512 bastariam (economiza uns 12 MB).
- **Atualização (prédio em ruínas, bfcfe99, 23/12/2026):** o prédio novo (`src/predio.js`) trouxe mais 56 MB: 33 MB das texturas de `modelos/predio/` (#48 a #57: cinco cores de 1024 e cinco relevos de 512) e 23 MB das 54 imagens embutidas no `modelos/predio/entulho.glb` (#61 a #114). O celular agora carrega **152 MB** (antes 112 MB), duas vezes e meia o recomendado, e o computador passou de 150 MB (168,5 MB; veja a T-009). No celular, as cinco cores do prédio em 512 bastariam (economiza uns 20 MB).
- **Atualização (prédio, rodada 2, 81e87c2, 23/12/2026):** o prédio ficou mais leve (teto em 512, relevos do chão e do teto em 256) e a placa de chão molhado saiu. O celular agora carrega **145 MB** (antes 152 MB) e o computador 161,5 MB: ainda mais que o dobro do recomendado no celular. Continua valendo: no nível baixo, as cores do prédio (#48, #50, #52, #56) em 512 economizariam uns 16 MB.
- **Onde mexer:** `src/modelo.js`, `carregarModelo()` (o `src/pessoa.js` não existe mais) Para o barco, `src/carro.js` (o carregamento do `modelos/barco.glb`, no tipo 'barco'): no nível baixo, reduzir as três imagens do material para 512.: quando os gráficos estiverem no nível baixo (`gfx.nivel` em `src/main.js`, o mesmo do aviso "Gráficos ajustados para baixo"), reduzir as texturas para 512. Para a cópia repetida, `src/inimigo.js` (carregamento do `modelos/personagem.glb`), reaproveitando as texturas já carregadas pelo jogador.

#### T-004 · Insígnias reais do exército dos EUA na farda do soldado
- **Gravidade:** menor
- **Desde:** deb416c, 22/12/2026
- **Textura e cena:** #53 (corpo, cor) e #59 (capacete, cor) na rodada 2 (eram #33 e #51 na rodada 1) · cenas soldado-rosto e soldado-frente
- **Rodada 2 (4cde462, 22/12/2026):** sem mudança; continua para o dono decidir. A bandeira ainda aparece no ombro na cena soldado-rosto.
- **O que está errado e o que deveria ser:** a farda vem do modelo original com a bandeira dos EUA no ombro direito (bem visível de perto na cena soldado-rosto), o distintivo de uma unidade real do exército americano e a divisa de sargento no outro ombro, e o nome "GARCIA" escrito pequeno na fita do capacete e no colete. Não é marca de empresa nem é proibido, e a licença deixa usar. Mas é um jogo brasileiro para crianças, e o soldado parece "um soldado americano" de verdade. O dono decide: pode ficar assim, ou trocar a bandeira por um retângulo liso de camuflado (ou pela bandeira do Brasil) e apagar o distintivo e o nome. As letras do distintivo e o nome não dá para ler no jogo.
- **Onde mexer:** na imagem de cor do corpo dentro do `modelos/soldado.glb` (a bandeira fica no lado esquerdo do meio da imagem, o distintivo e a divisa no lado direito) e na do capacete (nome na fita), refazendo a conversão para GLB.

#### T-005 · Barco: falta uma foto de perto (de dentro do barco) e o relevo quase não aparece
- **Gravidade:** menor
- **Desde:** 63dded7, 22/12/2026
- **Textura e cena:** `modelos/barco.glb`, material único do casco e do motor: #48 (cor, 1024), #49 (relevo, 1024), #50 (aspereza e metal, 1024) · cenas barco e barco (celular)
- **O que está errado e o que deveria ser:** a cena "barco" mostra o barco a uns 6 m, de lado, e a mira cobre o painel. De longe está bonito, mas quem pilota senta no banco e vê o piso, o painel e o motor a 1 m; com uma imagem só de 1024 para o barco inteiro (5 m), o piso pode ficar borrado de perto, e isso ficou **não conferido**. Também falta ver o motor por trás. Além disso, o relevo (#49) é quase liso (contraste 1,5): gasta 5,3 MB para quase nada; em 512 ficaria igual na tela e economizaria 4 MB também no computador. O metal (#50, canal azul) nunca passa de 0,37, então o barco inteiro é "não metálico"; está bom assim (não fica espelhado), só não precisa de mais resolução.
- **Onde mexer:** `texturas.config.json`, criar a cena "barco-dentro" (câmera na altura do banco do piloto, olhando o painel e o piso, e outra por trás do motor, sem a mira na frente); e refazer o `modelos/barco.glb` com o relevo em 512.

#### T-006 · Fachada de tijolo do prédio forma um "xadrez" de longe (fora resolvido; falta a parede de dentro)
- **Gravidade:** menor (era importante; baixou na rodada 2)
- **Desde:** bfcfe99, 23/12/2026
- **Textura e cena:** #48 (`modelos/predio/parede-fora-cor.jpg`, "Red Brick Plaster Patch 02", 1024, repete a cada 1,5 m) e, mais fraco, #50 (`parede-dentro-cor.jpg`, repete a cada 1,85 m) · cenas predio-fora e predio-fora (celular); a de dentro aparece na predio-topo (parede da esquerda)
- **O que está errado e o que deveria ser:** de perto o tijolo é bonito e sem emenda, mas a foto tem manchas fortes (o buraco no tijolo, a mancha de reboco cinza, a faixa escura) que se repetem iguais a cada 1,5 m. Como a fachada tem uns 20 m, de longe aparece uma grade de quadrados iguais, como papel de parede, e é a primeira coisa que o jogador vê do prédio. Na parede de dentro, os pedaços de tijolo aparecendo se repetem em fila. Deveria parecer uma parede só: por exemplo, misturar a mesma foto numa escala maior (a 5 ou 6 m) por cima, para quebrar a fila; ou deslocar e girar a textura em cada parede e em cada andar; ou pôr manchas de sujeira, fuligem e marcas de tiro espalhadas por cima. Escolher uma foto com menos manchas marcantes também ajuda.
- **Onde mexer:** `src/predio.js`, `caixa()` (as coordenadas pelo mundo, `x / m, y / m`) e o `material()` de `M.fora` e `M.dentro`.
- **Rodada 2 (81e87c2, 23/12/2026):** **por fora, resolvido.** Com um tom diferente em cada caixa, os pilares, as faixas entre os andares, as vergas e o formato em L, a fachada não forma mais grade de quadrados nas cenas predio-fora, predio-fora (celular) e predio-lado; parece um prédio velho remendado. Algumas caixas vizinhas ficam com tons bem diferentes e aparecem como painéis retos (perto do anexo), mas isso passa por reboco remendado. **Por dentro, continua:** na predio-andar (parede da esquerda) e na predio-alto (parede do fundo, 4º piso), os pedaços de tijolo aparecendo (#50) se repetem iguais em fila a cada 1,85 m, e lá o tom quase não muda porque a parede é uma caixa comprida só. Deveria: dar um deslocamento diferente da textura em cada parede e em cada andar, ou dividir as paredes compridas em trechos com tons diferentes, ou girar a textura 180° em paredes alternadas.

#### T-007 · Montes de entulho com a textura esticada nos lados (de fora resolvido; de perto ainda parece lascas e triângulos)
- **Gravidade:** importante
- **Desde:** bfcfe99, 23/12/2026
- **Textura e cena:** #56 e #57 (`modelos/predio/entulho-cor.jpg` e `entulho-relevo.jpg`, "Rubble", 2 m) · cenas predio-terreo (o monte em primeiro plano), predio-fora e predio-fora (celular) (o monte grande do lado de fora)
- **O que está errado e o que deveria ser:** a foto do entulho é boa (pedaços de concreto, sem emenda), mas nos montes ela é posta "de cima para baixo": nos lados inclinados ela estica em riscos e manchas compridas, e de perto o monte parece um amontoado de triângulos marrons borrados, não pedras e pedaços de concreto. Do lado de fora, o monte grande parece um morro de terra. Deveria ter pedrinhas do mesmo tamanho em todo o monte: pôr a textura também pelos lados (projeção pelos três eixos, ou pelas coordenadas da própria esfera) e, para ficar mais de "prédio caído", espalhar por cima alguns blocos de concreto e tijolos soltos (já existem as pedras e as placas).
- **Onde mexer:** `src/predio.js`, função `monte()`, a linha `uv.setXY(i, (cx + x * rx) / 2, (cz + z * rz) / 2)`.
- **Rodada 2 (81e87c2, 23/12/2026):** melhorou, mas não resolveu. De fora (predio-fora e celular) os montes agora parecem entulho, sem riscos compridos. De perto (predio-terreo, o monte embaixo do buraco), ainda parece um amontoado de lascas e triângulos pontudos, com a textura riscada nas dobras mais íngremes. A causa agora é a forma: cada ponto do monte é empurrado por um sorteio sozinho (`ruido` com `r2()` por ponto), então pontos vizinhos sobem e descem muito diferente e formam pontas e vincos. Deveria: usar um ruído suave (que muda devagar de um ponto para o outro, por exemplo somando senos da posição) em vez de um sorteio por ponto, ou diminuir o ruído para uns 5% e espalhar blocos e tijolos soltos por cima para dar o volume irregular. O tom sorteado por ponto (`cores`) também deixa a superfície manchada em triângulos; o mesmo ruído suave resolveria.
- **Onde mexer (rodada 2):** `src/predio.js`, `monte()`, as linhas do `ruido` e do `cores`.

#### T-009 · Prédio pesa uns 50 MB na placa de vídeo e o jogo passou de 150 MB no computador (era 56 MB)
- **Gravidade:** importante
- **Desde:** bfcfe99, 23/12/2026
- **Textura e cena:** #48 a #57 (`modelos/predio/*.jpg`, 33 MB) e #61 a #114 (`modelos/predio/entulho.glb`, 23 MB) · todas as cenas do prédio
- **O que está errado e o que deveria ser:** o jogo inteiro agora usa 168,5 MB de texturas no computador (acima dos uns 150 MB). Dá para economizar sem perder nada na tela: (1) o teto #54 é quase liso (contraste 3,1) e fica no alto, em 512 fica igual (economiza 4 MB); (2) os relevos do teto #55 (contraste 0,9) e do chão #53 (2,0) quase não fazem diferença: podem ir para 256 ou sair (até 2,5 MB); (3) dentro do `entulho.glb` há três imagens repetidas (#94, #95 e #96 são iguais às #85, #86 e #87: um móvel com as texturas duas vezes), 1 MB à toa; (4) o arquivo `entulho.glb` tem 6,7 MB para baixar, mais do que o soldado e o barco juntos (a maior parte é forma, não imagem): vale simplificar os móveis que ficam no chão. Para o celular, veja a T-003.
- **Onde mexer:** os arquivos em `modelos/predio/` (refazer `teto-cor.jpg` em 512 e os relevos em 256) e a conversão do `entulho.glb` (juntar as imagens repetidas, simplificar as formas); em `src/predio.js`, `material()`, dá para não pôr `normalMap` no teto.
- **Rodada 2 (81e87c2, 23/12/2026):** os itens (1) e (2) foram feitos: teto em 512 (#54) e os relevos do chão (#53) e do teto (#55) em 256, sem diferença na tela. As texturas de `modelos/predio/` caíram de 33 MB para 27 MB e o jogo de 168,5 MB para **161,5 MB**, ainda acima dos uns 150 MB. Continuam: (3) as três imagens repetidas dentro do `entulho.glb` (agora #88, #89 e #90, iguais às #82, #83 e #84) e (4) o `entulho.glb` com 6,7 MB para baixar. Fora do prédio, a maior economia é a cópia repetida das texturas do personagem no inimigo (#113 igual à #33 e #116 igual à #47, 10,6 MB; veja a T-003): sozinha, ela traria o jogo para baixo dos 150 MB.

#### T-010 · Teto parece papelão liso, pouco destruído
- **Gravidade:** menor
- **Desde:** bfcfe99, 23/12/2026
- **Textura e cena:** #54 e #55 (`modelos/predio/teto-cor.jpg` e `teto-relevo.jpg`, "Concrete Wall 008", 2,7 m) · cenas predio-andar e predio-topo (o teto ocupa metade de cima da foto), predio-fora (pedaços de laje caídos)
- **O que está errado e o que deveria ser:** a foto é de um concreto novo e limpo de obra (placas retas com furinhos), e com a luz amarela de dentro o teto fica marrom-claro e liso, parecendo papelão ou madeira. Num prédio destruído, o teto deveria ter manchas de umidade, fuligem, rachaduras e reboco caído, e ser mais cinza. Dá para trocar por uma foto de concreto mais estragado (o próprio "Concrete Floor Damaged" do chão, mais claro, ou outra do Poly Haven) ou ao menos multiplicar a cor por um cinza (por exemplo 0xa8a8a4).
- **Onde mexer:** `src/predio.js`, `M.teto` (no `material('teto', 2.7)`), ou o arquivo `modelos/predio/teto-cor.jpg`.
- **Rodada 2 (81e87c2, 23/12/2026):** a imagem ficou cinza (#54, na prancha 3), mas no jogo, com a luz amarela de dentro, o teto ainda aparece bege-marrom e liso, com as linhas retas das placas (cenas predio-andar, predio-topo e predio-alto). Está melhor que antes, mas ainda parece pouco destruído. Falta o desgaste: manchas de umidade, fuligem perto dos buracos, rachaduras. Pode ficar assim; é gosto.

### Resolvidas

#### T-011 · Coisas do entulho: sofá branco demais e placa "CAUTION WET FLOOR" em inglês
- **Resolvida em:** 81e87c2, 23/12/2026 (rodada 2). A placa "CAUTION WET FLOOR" não é mais usada no jogo (a imagem dela não aparece mais entre as texturas carregadas) e o sofá ficou escuro e sujo (predio-andar), combinando com a ruína. O debrum escuro em volta do sofá ainda parece meio grosso, mas agora mistura com a cor do sofá.
- **Gravidade:** menor
- **Desde:** bfcfe99, 23/12/2026
- **Textura e cena:** #61 (cor do sofá "Sofa 01", 512) e #112 (cor da placa "Wet Floor Sign 01", 256), dentro do `modelos/predio/entulho.glb` · cenas predio-andar (sofá em primeiro plano) e predio-terreo (placa amarela à esquerda)
- **O que está errado e o que deveria ser:** (1) o sofá é o objeto mais claro da cena, quase branco e limpo, e o debrum escuro das bordas aparece como mangueiras pretas grossas em volta dele; numa ruína de guerra ele deveria estar sujo e mais escuro (cor do material multiplicada por um bege acinzentado, como já se faz no entulho). (2) A placa amarela de chão molhado tem "CAUTION" e "WET FLOOR" escritos em inglês; no jogo quase não dá para ler, mas as placas devem ser em português, e placa de "chão molhado" combina pouco com um prédio bombardeado. Trocar o texto por "CUIDADO / PISO MOLHADO" (ou "PERIGO") ou tirar a placa.
- **Onde mexer:** `src/predio.js`, `carregar()` (dá para escurecer o material do sofá ao clonar), e a imagem da placa dentro do `entulho.glb`.

#### T-008 · Linhas claras finas no piso dos andares, a cada 50 cm
- **Resolvida em:** 81e87c2, 23/12/2026 (rodada 2). As tiras do piso foram juntadas; nas cenas predio-topo e predio-alto o piso dos andares está liso e contínuo, sem as linhas claras a cada 50 cm.
- **Gravidade:** importante
- **Desde:** bfcfe99, 23/12/2026
- **Textura e cena:** #52 (`chao-cor.jpg`) e #54 (`teto-cor.jpg`) nas lajes dos andares · cena predio-topo (bem visível no piso do 1º andar, à esquerda e no fundo)
- **O que está errado e o que deveria ser:** o piso dos andares aparece riscado por linhas finas e claras, paralelas, a cada meio metro, e algumas atravessadas. Não é a foto: a laje é montada em tiras de 50 cm, cada tira é uma caixa inteira, e onde uma encosta na outra os lados (com o concreto claro do teto) ficam no mesmo lugar e aparecem pela fresta. O piso deveria ser liso e contínuo, como no térreo (cena predio-andar, que não tem as linhas).
- **Onde mexer:** `src/predio.js`, o laço "a laje é montada em tiras de 50 cm" (perto de `const PASSO = 0.5`): juntar as tiras vizinhas numa caixa só quando a linha de cima e a de baixo são iguais, ou deixar `caixa()` pular os lados que encostam em outra tira (só desenhar os lados das beiradas quebradas).

#### T-001 · Franja da pessoa com uma faixa escura dura, como uma tiara
- **Encerrada em:** deb416c, 22/12/2026. A `modelos/pessoa.glb` saiu do jogo (o dono trocou a moça pelo soldado). O soldado não tem cabelo com transparência, então o problema não existe mais.
- Gravidade era menor; aberta em 38f4685, 21/12/2026 (#34, cabelo da pessoa).

#### T-002 · Pessoa de enfeite pesa 26,5 MB na placa de vídeo, também no celular
- **Encerrada em:** deb416c, 22/12/2026. A `modelos/pessoa.glb` saiu do jogo. Parte da recomendação foi seguida no modelo novo (relevo em 512), mas o soldado pesa ainda mais e o celular continua sem reduzir: o problema segue na **T-003**.
- Gravidade era importante; aberta em 38f4685, 21/12/2026.
