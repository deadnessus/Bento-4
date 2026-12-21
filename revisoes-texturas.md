# Registro da aprovação de texturas

Aqui fica o que já passou pelo aprovador de texturas (`.claude/agents/aprovador-texturas.md`). Regras do dono:
- O aprovador só trabalha quando o jogo ganha textura nova ou quando uma textura muda.
- Textura registrada aqui não é revisada de novo, a menos que o dono peça.
- No máximo 2 rodadas por mudança, e a revisão sempre termina aprovada: APROVADO ou APROVADO COM RECOMENDAÇÕES.
- As recomendações ficam no `pendencias.md`, seção "Texturas".

| Textura | Origem | Cenas | Revisado em | Resultado |
|---|---|---|---|---|
| Pessoa de enfeite: corpo, cor e relevo (#33, #47 no LEIA.md) | `modelos/pessoa.glb` (Microsoft Rocketbox Female_Adult_12, MIT; `modelos/LEIA.txt` e `modelos/rocketbox-LICENSE.txt`), material "corpo", webp 1024 | pessoa-frente, pessoa-rosto, pessoa-frente (celular) | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO COM RECOMENDAÇÕES (T-002) |
| Pessoa de enfeite: cabeça, cor e relevo (#48, #49) | `modelos/pessoa.glb`, material "cabeca", webp 1024 | pessoa-rosto, pessoa-frente | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO COM RECOMENDAÇÕES (T-002) |
| Pessoa de enfeite: cabelo com transparência (#34) | `modelos/pessoa.glb`, material "cabelo" (alphaTest 0,45, dois lados), webp 1024 | pessoa-rosto, pessoa-frente | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO COM RECOMENDAÇÕES (T-001, T-002) |
| Barco (sem textura de imagem: só cores e materiais) | `src/barco.js` | barco | Rodada 1 · 38f4685 · 21/12/2026 | APROVADO (nenhuma textura nova entrou) |
