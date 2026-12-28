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
