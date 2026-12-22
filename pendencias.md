# Pendências

## Texturas

### Abertas

#### T-003 · Soldado e barco: o celular carrega as mesmas texturas do computador (jogo todo em 112 MB)
- **Gravidade:** importante
- **Desde:** deb416c, 22/12/2026 (continua o problema da T-002, que era da moça) · atualizado na rodada 2, 4cde462, 22/12/2026
- **Textura e cena:** `modelos/soldado.glb`: #53 (corpo, cor, 1024) e #55 (cabeça, cor, 1024), 5,3 MB cada; #57 (equipamento, cor, 512×256), 0,7 MB; #59 (capacete, cor, 512), #54, #56, #58, #60 (relevos, 512) e #61, #62 (pistola no coldre, 512), 1,3 MB cada · cenas soldado-frente e soldado-frente (celular)
- **O que já melhorou (rodada 2):** o equipamento e o capacete passaram para 512 como recomendado, sem perder nada na tela. O soldado caiu de 29,3 MB para 20,4 MB e o jogo de 105,8 MB para 96,1 MB.
- **O que ainda está errado e o que deveria ser:** o celular continua carregando a mesma coisa (96,0 MB, sem reduzir nada), bem acima dos uns 60 MB recomendados para celular. No celular, a cor do corpo e da cabeça em 512 bastaria (economiza uns 8 MB). Outra economia grande, que não é do soldado: o inimigo da arena manda para a placa uma segunda cópia das texturas do personagem (#49 igual à #45 e #52 igual à #47, 10,6 MB a mais); se as duas cópias usassem a mesma textura, sobraria esse espaço.
- **Atualização (barco, 63dded7, 22/12/2026):** o barco novo (`modelos/barco.glb`) trouxe 3 imagens de 1024 (#48 cor, #49 relevo, #50 aspereza e metal), 5,3 MB cada, 16 MB a mais. O celular agora carrega 112 MB (antes 96 MB), quase o dobro do recomendado. No celular, as três do barco em 512 bastariam (economiza uns 12 MB).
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

### Resolvidas

#### T-001 · Franja da pessoa com uma faixa escura dura, como uma tiara
- **Encerrada em:** deb416c, 22/12/2026. A `modelos/pessoa.glb` saiu do jogo (o dono trocou a moça pelo soldado). O soldado não tem cabelo com transparência, então o problema não existe mais.
- Gravidade era menor; aberta em 38f4685, 21/12/2026 (#34, cabelo da pessoa).

#### T-002 · Pessoa de enfeite pesa 26,5 MB na placa de vídeo, também no celular
- **Encerrada em:** deb416c, 22/12/2026. A `modelos/pessoa.glb` saiu do jogo. Parte da recomendação foi seguida no modelo novo (relevo em 512), mas o soldado pesa ainda mais e o celular continua sem reduzir: o problema segue na **T-003**.
- Gravidade era importante; aberta em 38f4685, 21/12/2026.
