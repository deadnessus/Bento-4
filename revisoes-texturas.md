# Registro da aprovação de texturas

Aqui fica o que já passou pelo aprovador de texturas (`.claude/agents/aprovador-texturas.md`). Regras do dono:
- O aprovador só trabalha quando o jogo ganha textura nova ou quando uma textura muda.
- Textura registrada aqui não é revisada de novo, a menos que o dono peça.
- No máximo 2 rodadas por mudança, e a revisão sempre termina aprovada: APROVADO ou APROVADO COM RECOMENDAÇÕES.
- As recomendações ficam no `pendencias.md`, seção "Texturas".

| Textura | Origem | Cenas | Revisado em | Resultado |
|---|---|---|---|---|
| Pessoa de enfeite: corpo, cor e relevo (#33, #47 no LEIA.md) | `modelos/pessoa.glb` (Microsoft Rocketbox Female_Adult_12, MIT; `modelos/LEIA.txt` e `modelos/rocketbox-LICENSE.txt`), material "corpo", webp 1024 | pessoa-frente, pessoa-rosto, pessoa-frente (celular) | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO COM RECOMENDAÇÕES (T-002) · saiu do jogo em deb416c (22/12/2026) |
| Pessoa de enfeite: cabeça, cor e relevo (#48, #49) | `modelos/pessoa.glb`, material "cabeca", webp 1024 | pessoa-rosto, pessoa-frente | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO COM RECOMENDAÇÕES (T-002) · saiu do jogo em deb416c (22/12/2026) |
| Pessoa de enfeite: cabelo com transparência (#34) | `modelos/pessoa.glb`, material "cabelo" (alphaTest 0,45, dois lados), webp 1024 | pessoa-rosto, pessoa-frente | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO COM RECOMENDAÇÕES (T-001, T-002) · saiu do jogo em deb416c (22/12/2026) |
| Barco (sem textura de imagem: só cores e materiais) | `src/barco.js` | barco | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO (nenhuma textura nova entrou) · saiu do jogo em 63dded7 (22/12/2026), trocado pelo `modelos/barco.glb` |
| Soldado (enfeite que revida): corpo, cor e relevo (#53 cor 1024, #54 relevo 512 na rodada 2; eram #33, #46) | `modelos/soldado.glb` (Microsoft Rocketbox Military_Male_03, MIT; `modelos/LEIA.txt` e `modelos/rocketbox-LICENSE.txt`), material "corpo", webp | soldado-frente, soldado-rosto, soldado-frente (celular) | Rodada 1 · deb416c · 22/12/2026; Rodada 2 (última) · 4cde462 · 22/12/2026 | APROVADO COM RECOMENDAÇÕES (T-003, T-004; T-003 melhorou mas segue aberta) |
| Soldado (enfeite que revida): cabeça, cor e relevo (#55 cor 1024, #56 relevo 512 na rodada 2; eram #47, #48) | `modelos/soldado.glb`, material "cabeca", webp | soldado-rosto, soldado-frente | Rodada 1 · deb416c · 22/12/2026; Rodada 2 (última) · 4cde462 · 22/12/2026 | APROVADO COM RECOMENDAÇÕES (T-003; T-003 melhorou mas segue aberta) |
| Soldado (enfeite que revida): equipamento, cor e relevo (#57 cor 512×256, #58 relevo 512 na rodada 2; eram #49, #50) | `modelos/soldado.glb`, material "equipamento", webp | soldado-frente, soldado-rosto | Rodada 1 · deb416c · 22/12/2026; Rodada 2 (última) · 4cde462 · 22/12/2026 | APROVADO COM RECOMENDAÇÕES (T-003; T-003 melhorou mas segue aberta) |
| Soldado (enfeite que revida): capacete, cor e relevo (#59 cor 512, #60 relevo 512 na rodada 2; eram #51, #52) | `modelos/soldado.glb`, material "capacete", webp | soldado-rosto, soldado-frente | Rodada 1 · deb416c · 22/12/2026; Rodada 2 (última) · 4cde462 · 22/12/2026 | APROVADO COM RECOMENDAÇÕES (T-003, T-004; T-003 melhorou mas segue aberta) |
| Soldado (enfeite que revida): pistola no coldre, cor e relevo (#61, #62, 512 na rodada 2; eram #53, #54) | `modelos/soldado.glb`, material "pistola", webp | soldado-frente | Rodada 1 · deb416c · 22/12/2026; Rodada 2 (última) · 4cde462 · 22/12/2026 | APROVADO COM RECOMENDAÇÕES (T-003; T-003 melhorou mas segue aberta) |
| Barco de pesca: cor, relevo e aspereza/metal (#48, #49, #50, 1024, webp embutido) | `modelos/barco.glb` ("Bass Fishing Boat" do Mint, CC0, feito por IA; anotado em `modelos/LEIA.txt`), material único das malhas "casco" e "motor", carregado em `src/carro.js` (tipo 'barco') | barco, barco (celular) | Rodada 1 · 63dded7 · 22/12/2026 | APROVADO COM RECOMENDAÇÕES (T-003 atualizada, T-005) |
