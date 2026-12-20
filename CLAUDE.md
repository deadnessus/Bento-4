# queres.games: medição de uso, boas práticas e melhorias

Este repositório é de um jogo dos irmãos Jojô e Bento, publicado em https://queres.games/jogar/<nome-do-jogo>/ por outro repositório (`deadnessus/queres-games`). Repositório novo: começa com o jogo-modelo (index.html, style.css, src/main.js), que deve ser trocado pelo jogo de verdade.

## Skills deste repositório (em `.claude/skills/`)
Use-as: elas têm o passo a passo e um verificador automático.
- **`preparar-jogo-para-queres-games`**: antes de pedir para publicar, ao começar um jogo ou ao conferir. Rode o verificador e siga o checklist.
- **`telemetria-queres-games`**: botões com nomes claros e `QG.evento`.
- **`privacidade-infantil`**: o que nunca coletar (LGPD, crianças), conta de apelido, online sem chat.
- **`melhorias-por-issues`**: como transformar os números do painel em issues.
- **`movimentos-humanos`**: criar movimentos realistas para o personagem (pesquisar em sites de animações grátis, adaptar ao esqueleto, conferir em fotos e ligar no jogo). Serve para qualquer jogo 3D em three.js. No ERMO, a lista dos movimentos do jogo fica em `ferramentas/adaptar-movimentos.mjs`.

## Regras que nunca mudam
- É um site para **crianças**: sem dado pessoal, sem chat, sem texto livre enviado a servidor, sem rastreadores.
- **Tudo dentro do jogo**: nada de CDN, Google Fonts ou outro site. Caminhos relativos.
- **A telemetria é automática pelo site.** Não crie analytics próprio nem importe script de medição.
- Login e ranking só pela conta do site (`/conta.js`); nada de telas de login próprias.
- Português do Brasil, linguagem simples (o dono não é programador).

## Medição (resumo)
O site mede, de forma anônima, sessões, tempo de uso, erros de JavaScript, celular ou computador, tamanho de tela, retorno em outro dia, **quantas vezes cada botão é usado** (pelo `id` ou `data-...`, nunca pelo texto) e a versão (commit) do jogo. Por isso dê **`id` ou `data-...` claros e estáveis** aos botões, sem dado pessoal.

Avisar um acontecimento do jogo (opcional): `window.QG?.evento?.('fase_concluida', { fase: 3 });`. O nome precisa estar em `qg-eventos.json` na **raiz** deste repositório (`{ "eventos": ["fase_concluida"] }`; até 12 nomes, minúsculas/números/`_`). Dados: até 2 pares, número inteiro ou palavra curta, **nunca** nome de pessoa, texto digitado, pontuação exata ou código de sala. Só aplique eventos a pedido do dono.

## Sugestões de melhoria ficam nas issues deste repositório
Quando alguém (uma pessoa ou uma rotina automática) achar um problema ou uma ideia a partir dos números do site, a sugestão vira uma **issue** aqui, em português simples, com: o que foi observado, em qual versão (commit), e uma ideia do que mudar. Não faça a mudança sem que alguém aprove a issue.

## Texturas: aprovação antes de subir para o jogo
O agente **`aprovador-texturas`** (`.claude/agents/aprovador-texturas.md`) confere **toda textura nova ou que mudou** antes de ela subir para o jogo (prévia, site ou merge), do mesmo jeito que o revisor 3D (decisão do dono, 29/11/2026).
- **Quando chamar:** imagem nova ou trocada, textura desenhada pelo código (canvas), mapas de material (cor, relevo, aspereza, brilho, transparência, reflexo) ou mudança de tamanho e repetição. **Não chamar** para interface 2D (botões, menus), som ou regras do jogo.
- **Fotos:** `node .claude/skills/aprovar-texturas/fotos-texturas.mjs` (todas as cenas) ou `... cena1,cena2`. Vão para `fotos-texturas/` (fora do git), com a lista `fotos-texturas/LEIA.md`. As cenas ficam no `texturas.config.json` (ver a skill `aprovar-texturas`).
- **No máximo 2 rodadas por mudança.** Avise o aprovador de qual rodada se trata (1 ou 2). Não existe 3ª.
- **Termina sempre aprovado:** **APROVADO** (nada a corrigir) ou **APROVADO COM RECOMENDAÇÕES** (o que vale melhorar vai para o `pendencias.md`, seção "Texturas", que o aprovador atualiza; faça o commit desse arquivo junto). Depois da 1ª rodada, dá para corrigir e chamar a 2ª.
- **Registro:** o que já foi aprovado fica no `revisoes-texturas.md`. Textura registrada não é revisada de novo, a menos que o dono peça.
- Salvar o trabalho na branch antes do veredito pode, desde que a mensagem do commit diga "em aprovação de texturas".
