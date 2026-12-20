---
name: pesquisar-movimentos
description: Pesquisa movimentos (animações) realistas para o personagem 3D do ERMO em sites de animações grátis (Universal Animation Library, Mesh2Motion, Mixamo, CMU e outros), confere a licença, adapta ao esqueleto do personagem e confere em fotos. Use quando pedirem um movimento novo ("pesquise o movimento de...", "ação de pular, deslizar, escalar, nadar, cair..."), um movimento mais realista, ou quando nenhum movimento que o jogo já tem serve.
---

# Pesquisar movimentos mais realistas

O personagem do jogo é o "Vanguard" do Mixamo (esqueleto do Mixamo, ossos `mixamorig*`). Os movimentos dele
ficam em `modelos/movimentos.json` (os extras) e em `modelos/personagem.glb` (parado, andar e correr).
A ferramenta `ferramentas/adaptar-movimentos.mjs` adapta movimentos de outro esqueleto para esse.

## 1. Antes de procurar
- Diga, com as suas palavras, o movimento pedido e em que momento do jogo ele aparece (no chão, no ar, preso numa escada...).
- Veja se o jogo já tem algo parecido: `python3 -I .claude/skills/pesquisar-movimentos/listar-clips.py modelos/personagem.glb` e a lista no fim do `modelos/LEIA.txt`.
- Faça uma lista de nomes em inglês para procurar, com sinônimos. Exemplos: deslizar = `slide`; mortal = `backflip`, `flip`; rolar = `roll`, `dodge`; escalar = `climb`, `ledge`; pendurar = `hang`; cair = `fall`, `freefall`; aterrissar = `land`; levantar = `get up`, `stand up`, `laytoidle`; ajoelhar = `kneel`; atirar = `shoot`, `fire`, `aim`; nadar = `swim`; empurrar = `push`; chutar = `kick`.

## 2. Onde procurar (nesta ordem)
| Site | Licença | Como pegar |
|---|---|---|
| **Mesh2Motion** (github.com/Mesh2Motion/mesh2motion-app, pasta `static/assets/human/animations/`) | CC0 (domínio público) | Mais de 200 arquivos `.glb`, um movimento por arquivo, no mesmo esqueleto da UAL. Baixe pelo GitHub (`git clone --depth 1` ou `raw.githubusercontent.com`). Os arquivos vêm comprimidos (meshopt): a ferramenta já sabe abrir. |
| **Universal Animation Library 1 e 2** (Quaternius, quaternius.com) | CC0 | Arquivos `UAL1_Standard.glb` e `UAL2_Standard.glb` (versão grátis), com dezenas de movimentos cada. |
| **Mixamo** (mixamo.com, da Adobe) | Grátis para usar em jogos, mas precisa de conta Adobe e não pode ser redistribuído solto | Só o dono pode baixar (precisa de login). Peça para ele baixar no formato FBX ou GLB, "Without Skin", e mandar o arquivo. Mesmo esqueleto do personagem: não precisa adaptar. |
| **CMU Motion Capture Database** (mocap.cs.cmu.edu; cópias em `.bvh` no GitHub) | Livre para usar | Captura de movimento de pessoas de verdade (muito realista), mas em BVH, com outro esqueleto: dá mais trabalho para adaptar. Use quando nada acima servir. |
| **Kenney** (kenney.nl), **OpenGameArt** (opengameart.org), **Poly Pizza** (poly.pizza) | Veja item por item | Prefira CC0. CC-BY pode, com o crédito no `modelos/LEIA.txt`. |

**Nunca use:** movimentos tirados de jogos comerciais (Fortnite, GTA...), arquivos sem licença clara, licenças "NC" (não comercial), "ND" ou "NoAI", nem nada que copie um jogo específico. "Parecido com o do Fortnite" quer dizer um movimento do mesmo tipo, de um site acima.

**Internet desta sessão:** só alguns sites abrem (GitHub abre). Se um site for recusado ("Host not in allowlist"), procure o mesmo arquivo no GitHub ou peça ao dono para liberar o site nas configurações do ambiente. Nunca peça para ele colar senha ou chave na conversa.

## 3. Achar o movimento dentro dos arquivos
Baixe para a pasta de rascunho da sessão (nunca para dentro do repositório) e liste os nomes:
```
python3 -I .claude/skills/pesquisar-movimentos/listar-clips.py <pasta-com-os-glb> --procura slide,flip,roll
```
O script mostra também o esqueleto de cada arquivo (Mixamo, UAL/Mesh2Motion ou outro).

## 4. Adaptar ao personagem
1. Copie o arquivo para a pasta de origem da ferramenta (a que tem `UAL1.glb`, `UAL2.glb` e os do Mesh2Motion; a lista dos arquivos está no começo de `ferramentas/adaptar-movimentos.mjs`).
2. Acrescente uma linha na `LISTA` de `ferramentas/adaptar-movimentos.mjs`: `{ arquivo, clip, nome }` e, se precisar:
   - `soAltura: true`: o quadril só sobe e desce (movimentos no lugar: agachar, deslizar, cair no chão);
   - `quadril: false`: só os giros, sem mexer o quadril (o jogo move o corpo: pulos, mortal, planar);
   - `raiz: true`: guarda quanto o corpo sobe e anda (para o jogo mover o corpo junto, como no subir para o andar).
3. Rode `node ferramentas/adaptar-movimentos.mjs <pasta de origem>` (precisa do Playwright, que já vem no ambiente do Claude).

## 5. Conferir em fotos
- `ferramentas/ver-movimentos.html?mov=<nome>&t=<segundos>&lado=1` mostra o personagem parado num instante (lado: 0 de frente, 1 de lado, 2 de costas). Tire fotos de vários instantes com o Playwright e olhe todas.
- No jogo, `window.__ermo.poseTeste = { nome, t, peso: 1 }` mostra o movimento parado no personagem do jogo, e `window.__ermo.camFixa = { pos, alvo }` deixa a câmera parada.
- Confira: pés no chão (não afundam nem flutuam muito), mãos e braços sem atravessar o corpo, o corpo virado para o lado certo e a velocidade do movimento combinando com a do corpo no jogo.

## 6. Ligar no jogo
- Movimentos que o jogo controla quadro a quadro (deslizar, mortal) entram pela lista `especiais` (função `especiais()` em `src/main.js`), com o instante e o peso de cada um. Os nomes desses movimentos precisam estar em `DIRETOS`, em `src/modelo.js`.
- Se não existir um movimento pronto (ex.: atirar deslizando ou com uma mão no paraquedas), junte dois: as pernas e o corpo de um movimento e os braços mirando pelo IK (`poseArma`, em `src/modelo.js`). Diga ao dono que foi feito assim.
- Teste com o Playwright (movimento, física e sem erros na página) antes de salvar.

## 7. Crédito e explicação
- Escreva no `modelos/LEIA.txt` de onde veio cada movimento (site, nome original e licença).
- Conte ao dono, em português simples: de que site veio, o nome original, se teve que juntar movimentos e o que ficou diferente do pedido.
