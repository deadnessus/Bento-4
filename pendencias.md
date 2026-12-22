# Pendências

## Texturas

### Abertas

#### T-003 · Soldado de enfeite pesa 29,3 MB na placa de vídeo, também no celular
- **Gravidade:** importante
- **Desde:** deb416c, 22/12/2026 (continua o problema da T-002, que era da moça)
- **Textura e cena:** `modelos/soldado.glb`: #33 (corpo, cor, 1024), #47 (cabeça, cor, 1024), #49 (equipamento, cor, 1024), #51 (capacete, cor, 1024), 5,3 MB cada; #46, #48, #50, #52 (relevos, 512) e #53, #54 (pistola no coldre, 512), 1,3 MB cada · cenas soldado-frente e soldado-frente (celular)
- **O que está errado e o que deveria ser:** o relevo em 512 ficou bom (como pedia a T-002), mas o soldado inteiro pesa 29,3 MB, mais que a moça (26,5 MB). O jogo chega a 105,8 MB e o celular carrega praticamente o mesmo (104,7 MB, sem reduzir nada), bem acima dos uns 60 MB recomendados para celular. As imagens de cor do equipamento (#49) e do capacete (#51) têm mais da metade vazia (preto ou borrões); em 512 ficariam iguais na tela (são pequenas no corpo) e economizam uns 8 MB. No celular, todas as texturas do soldado em 512 bastariam (ele só fica parado de enfeite).
- **Onde mexer:** na conversão do `modelos/soldado.glb` (cor do equipamento e do capacete em 512) e em `src/pessoa.js`, `carregar()`, reduzindo as texturas no celular (usar a mesma regra de qualidade dos gráficos, `gfx.nivel` em `src/main.js`).

#### T-004 · Insígnias reais do exército dos EUA na farda do soldado
- **Gravidade:** menor
- **Desde:** deb416c, 22/12/2026
- **Textura e cena:** #33 (corpo, cor) e #51 (capacete, cor) · cenas soldado-rosto e soldado-frente
- **O que está errado e o que deveria ser:** a farda vem do modelo original com a bandeira dos EUA no ombro direito (bem visível de perto na cena soldado-rosto), o distintivo de uma unidade real do exército americano e a divisa de sargento no outro ombro, e o nome "GARCIA" escrito pequeno na fita do capacete e no colete. Não é marca de empresa nem é proibido, e a licença deixa usar. Mas é um jogo brasileiro para crianças, e o soldado parece "um soldado americano" de verdade. O dono decide: pode ficar assim, ou trocar a bandeira por um retângulo liso de camuflado (ou pela bandeira do Brasil) e apagar o distintivo e o nome. As letras do distintivo e o nome não dá para ler no jogo.
- **Onde mexer:** na imagem de cor do corpo dentro do `modelos/soldado.glb` (a bandeira fica no lado esquerdo do meio da imagem, o distintivo e a divisa no lado direito) e na do capacete (nome na fita), refazendo a conversão para GLB.

### Resolvidas

#### T-001 · Franja da pessoa com uma faixa escura dura, como uma tiara
- **Encerrada em:** deb416c, 22/12/2026. A `modelos/pessoa.glb` saiu do jogo (o dono trocou a moça pelo soldado). O soldado não tem cabelo com transparência, então o problema não existe mais.
- Gravidade era menor; aberta em 38f4685, 21/12/2026 (#34, cabelo da pessoa).

#### T-002 · Pessoa de enfeite pesa 26,5 MB na placa de vídeo, também no celular
- **Encerrada em:** deb416c, 22/12/2026. A `modelos/pessoa.glb` saiu do jogo. Parte da recomendação foi seguida no modelo novo (relevo em 512), mas o soldado pesa ainda mais e o celular continua sem reduzir: o problema segue na **T-003**.
- Gravidade era importante; aberta em 38f4685, 21/12/2026.
