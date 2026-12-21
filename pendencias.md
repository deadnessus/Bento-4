# Pendências

## Texturas

### Abertas

#### T-001 · Franja da pessoa com uma faixa escura dura, como uma tiara
- **Gravidade:** menor
- **Desde:** 38f4685 (fotos tiradas sobre 157b1a5 + as mudanças desse commit), 21/12/2026
- **Textura e cena:** #34 (cabelo da `modelos/pessoa.glb`, material "cabelo", 1024×1024 com transparência) · cenas pessoa-rosto e pessoa-frente
- **O que está errado e o que deveria ser:** de perto, logo acima da franja aparece uma faixa escura, grossa e de borda reta, que parece uma tiara preta; perto da orelha esquerda há uma mancha escura parecida. A tira da franja na imagem do cabelo é toda opaca até uma borda reta (embaixo), e com o corte de transparência (alphaTest 0,45) e os dois lados desenhados, o verso da tira fica escuro e duro. Deveria parecer cabelo solto, sem faixa.
- **Onde mexer:** `src/pessoa.js`, no `carregar()` (no `traverse`, só para o material "cabelo"): testar `side: THREE.FrontSide` (ou desenhar o verso com a mesma luz), `alphaToCoverage: true`, ou um `alphaTest` um pouco maior (0,5 a 0,6). Se não resolver, refazer a tira da franja na conversão para GLB (bordas da tira com transparência suave).

#### T-002 · Pessoa de enfeite pesa 26,5 MB na placa de vídeo, também no celular
- **Gravidade:** importante
- **Desde:** 38f4685, 21/12/2026
- **Textura e cena:** #33 (corpo, cor), #47 (corpo, relevo), #48 (cabeça, cor), #49 (cabeça, relevo), #34 (cabelo) · todas 1024×1024, 5,3 MB cada · cenas pessoa-frente e pessoa-frente (celular)
- **O que está errado e o que deveria ser:** a pessoa só fica parada de enfeite, mas as 5 texturas somam 26,5 MB. O jogo todo chega a 102 MB e o celular carrega a mesma coisa (102 MB, sem reduzir), bem acima dos uns 60 MB recomendados para celular. Os dois mapas de relevo (#47 e #49) já são borrados (vieram aumentados), então em 512 ficariam iguais na tela e economizam 8 MB. No celular, as 5 em 512 (ou só cor em 1024) bastariam.
- **Onde mexer:** na conversão do `modelos/pessoa.glb` (relevo do corpo e da cabeça em 512) e/ou em `src/pessoa.js`, `carregar()`, reduzindo as texturas no celular (o jogo já tem o aviso "Gráficos ajustados para baixo": usar a mesma regra de qualidade).

### Resolvidas
