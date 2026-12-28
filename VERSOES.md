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
