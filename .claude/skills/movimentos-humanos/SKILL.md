---
name: movimentos-humanos
description: Cria movimentos humanos realistas para um personagem 3D (three.js) de qualquer jogo — pesquisa em sites de animações grátis (Mesh2Motion, Universal Animation Library, Mixamo, CMU), confere a licença, adapta ao esqueleto do personagem (UAL/Mesh2Motion ou Mixamo), confere em fotos e liga no jogo. Use quando pedirem "pesquise o movimento de...", "ação de subir escada, cair, aterrissar, deslizar, mortal, dirigir, nadar, paraquedas...", "movimento mais realista", "o personagem levantar/sentar/atirar com uma mão", ou quando o jogo precisa de um movimento que ainda não tem.
---

# Movimentos humanos realistas (pesquisar, adaptar, conferir, ligar no jogo)

Esta skill junta o que deu certo no ERMO (`deadnessus/Bento-4`): subir escada, sair da escada, queda, aterrissagem,
dano, planar, paraquedas, deslizar, mortal, pulo correndo e dirigir, todos de fontes grátis (CC0), adaptados ao
personagem do Mixamo. Serve para qualquer jogo em three.js com personagem de gente.

As ferramentas ficam em `ferramentas/` (dentro desta pasta) e **não vão para o jogo**. Elas usam o Playwright
(já vem no ambiente do Claude na nuvem) e o pacote `three` (usam o do projeto; se não houver, baixam um só para
elas, na pasta de rascunho). Abaixo, `F` é o caminho desta pasta `ferramentas/`
(por exemplo `F=.claude/skills/movimentos-humanos/ferramentas`).

## 1. Entender o pedido
- Diga com as suas palavras o movimento e o momento do jogo (no chão, no ar, numa escada, sentado num carro...).
- Veja os movimentos que o jogo já tem: `python3 -I $F/listar-clips.py <personagem.glb> <movimentos.json?>`.
- Traduza para inglês, com sinônimos (tabela em `fontes.md`). Ex.: deslizar = `slide`; mortal = `backflip`, `flip`.

## 2. Baixar as fontes e procurar
- `bash $F/baixar-fontes.sh <pasta de rascunho>` baixa o Mesh2Motion (250 arquivos) e a UAL 1 e 2. **Nunca** baixe para dentro do repositório.
- `python3 -I $F/listar-clips.py <pasta> --procura slide,flip,ladder` mostra os nomes dos movimentos e o esqueleto de cada arquivo.
- Ordem de preferência e licenças: veja `fontes.md`. Só CC0 ou licença clara para jogos. **Nunca** movimentos tirados de jogos comerciais (Fortnite, GTA...), nem marcas.
- Se a versão grátis não tem o movimento, diga isso ao dono e use o mais parecido (ou junte dois, passo 5).

## 3. Adaptar ao personagem
Escreva uma lista (`lista.json`, na pasta de rascunho):
```json
[
  { "arquivo": "UAL1.glb", "clip": "Driving_Loop", "nome": "Dirigir", "soAltura": true },
  { "arquivo": "m2m/backflip.glb", "clip": "Backflip", "nome": "Mortal", "quadril": false },
  { "arquivo": "m2m/ledge-climb-up.glb", "clip": "Ledge Climb Up", "nome": "EscadaSair", "raiz": true }
]
```
- `soAltura: true`: o quadril só sobe e desce (movimento no lugar: agachar, deslizar, sentar, escada).
- `quadril: false`: só os giros dos ossos (o jogo move o corpo: pulo, mortal, queda, planar).
- `raiz: true`: o quanto o corpo sobe e anda fica guardado à parte (`raiz`, curvas de 0 a 1 e o total em metros), para o jogo mover o personagem junto (subir para o andar, escalar).
- Sem nenhum: o quadril se mexe para todos os lados, como na fonte.

Rode:
```
node $F/adaptar.mjs --personagem <personagem.glb> --origem <pasta de rascunho> --lista lista.json --saida <jogo>/modelos/movimentos.json
```
- Funciona de UAL/Mesh2Motion para Mixamo, de Mixamo para UAL e entre esqueletos iguais. Mãos, pés e dedos vão junto.
- A pose de descanso do personagem é o movimento `TPose` do arquivo (se houver; troque com `--repouso <nome>`) ou a pose do próprio arquivo.
- Movimento com o mesmo nome no `--saida` é trocado; os outros ficam. O jogo lê com `THREE.AnimationClip.parse(json)`.
- Outro esqueleto (CMU em BVH, Rigify, VRoid...): acrescente a coluna dele em `PARES` de `ferramentas/esqueletos.js`.

## 4. Conferir em fotos (sempre, antes de ligar no jogo)
```
node $F/fotos.mjs --personagem <personagem.glb> --movimentos <movimentos.json> --clips Mortal,Dirigir --tempos 0,0.25,0.5,0.75 --lados frente,lado --saida <rascunho>/fotos.png
```
Abra a foto e confira (lista completa em `receitas.md`, "Conferir"): corpo virado para o lado certo; pés no chão quando
devem estar; braços e pernas sem atravessar o corpo; cotovelos e joelhos dobrando para o lado certo; mãos e dedos
naturais; o começo e o fim combinam com os movimentos vizinhos.
- `--medir` escreve onde ficam bacia, cabeça, mãos, pés e joelhos em cada momento (x esquerda, y cima, z frente, em metros). Use para encaixar banco e volante, degrau de escada, arma na mão.

## 5. Ligar no jogo
Receitas prontas em `receitas.md`:
- misturar com andar/correr sem tremer (pesos, transições, movimentos "diretos");
- movimento que o jogo comanda quadro a quadro (deslizar, mortal, escada), com a física junto;
- raiz: subir para o andar no alto da escada;
- juntar dois: as pernas de um movimento e um braço mirando pelo IK (atirar deslizando, no paraquedas, pela janela do carro);
- sentar num veículo (assento e volante medidos com `--medir`);
- ganchos de teste e fotos do jogo rodando.
Teste no jogo com o Playwright (movimento, física e nenhum erro na página) antes de salvar.

## 6. Crédito e explicação ao dono
- Escreva no arquivo de créditos do jogo (ex.: `modelos/LEIA.txt`) de onde veio cada movimento: site, nome original e licença. Se juntou dois ou fez parte pelo código, diga.
- Conte ao dono, em português simples: de que site veio, o nome original, o que ficou diferente do pedido e como testar no jogo.

## Lições aprendidas (para não repetir erros)
- A UAL grátis **não tem** subir escada, queda livre, planar nem paraquedas: o Mesh2Motion tem (mesmo esqueleto).
- Não existe movimento grátis de "atirar com uma mão" em cima de outro (paraquedas, deslize, volante): use o IK de um braço (`receitas.md`).
- Movimento muito curto (ex.: "ClimbUp_1m", 0,7 s) quase não sobe: veja a duração e o `raiz.total` antes de escolher.
- O fim exato de um movimento volta ao começo: as ferramentas já leem um pouquinho antes do fim.
- Movimento com `raiz`: comece no ponto certo (ex.: o personagem já está na escada, não pendurado) com `t` inicial no jogo.
- Personagem diferente (outro esqueleto) para um inimigo: prefira o mesmo corpo com outra pintura, para os movimentos ficarem iguais.
- Arquivos do Mesh2Motion vêm comprimidos (meshopt): as ferramentas já abrem; no jogo, só use os `.json` gerados.
- Mixamo: só o dono baixa (login Adobe) e o arquivo não pode ir solto para o repositório público; o movimento adaptado dentro do jogo pode.
