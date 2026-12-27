// Gráficos: céu realista, névoa, luz do sol, reflexos do céu e efeitos de tela
// (reflexos em espaço de tela, iluminação global, luz volumétrica, brilho das coisas que acendem, raios de luz do sol, profundidade de campo, desfoque de movimento,
// correção de cor, sombra nos cantos e grão).
// Tem 3 níveis: alto, médio e baixo; os efeitos ficam ligados nos 3 (no baixo, mais leves).
import * as THREE from 'three';
import { lerHDR } from './hdr.js';
import { criarLente } from './lente.js';
import { criarSSR } from './ssr.js';
import { criarGI, criarVolumetrica } from './luzglobal.js';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, GTAOPass, ShaderPass } from '../vendor/three-extras.min.js';

export const NIVEIS = {
  alto: { pixel: 2, sombra: 4096, sombraLonge: 2048, ao: true, bloom: true, amostras: 4, raios: 48, foco: 16, movimento: 8, ssr: 36, gi: [8, 6], vol: 32 },
  medio: { pixel: 1.5, sombra: 2048, sombraLonge: 1024, ao: true, bloom: true, amostras: 4, raios: 32, foco: 12, movimento: 6, ssr: 28, gi: [6, 5], vol: 24 },
  baixo: { pixel: 1, sombra: 1024, sombraLonge: 1024, ao: false, bloom: true, amostras: 0, raios: 20, foco: 8, movimento: 5, ssr: 18, gi: [4, 4], vol: 14 }, // efeitos ligados também no baixo (mais leves)
};

// direção do sol: baixo no horizonte, na frente de quem começa o jogo (para o norte, -z)
export const DIR_SOL = new THREE.Vector3(-0.38, 0.26, -1).normalize();
export const COR_NEVOA = new THREE.Color(0xd9b9b0);

// Céu de fim de tarde enevoado: perto do horizonte tem exatamente a cor da névoa
// (o chão some no céu sem emenda), rosado no meio, lilás em cima, e o sol com brilho grande.
function criarCeu(comSol) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      sol: { value: DIR_SOL.clone() },
      cHorizonte: { value: COR_NEVOA.clone() },
      cMeio: { value: new THREE.Color(0xd6aab4) },
      cTopo: { value: new THREE.Color(0x8f93b8) },
      cSol: { value: new THREE.Color(0xffd9b0) },
      comSol: { value: comSol ? 1 : 0 },
    },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 sol, cHorizonte, cMeio, cTopo, cSol; uniform float comSol; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 c = mix(cHorizonte, cMeio, smoothstep(0.0, 0.18, y));
        c = mix(c, cTopo, smoothstep(0.15, 0.85, y));
        if (y < 0.0) c = cHorizonte;
        float s = max(dot(d, sol), 0.0);
        c += cSol * (pow(s, 6.0) * 0.35 + pow(s, 40.0) * 0.6) * (0.6 + 0.4 * comSol);   // brilho em volta do sol
        c = mix(c, cHorizonte, (1.0 - smoothstep(-0.02, 0.06, y)) * 0.6);            // faixa de névoa no horizonte
        c += cSol * smoothstep(0.9993, 0.9997, s) * 6.0 * comSol;                    // disco do sol (forte, para brilhar)
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

export function criarGraficos(canvas, cena, camera) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.78;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  // ---- céu
  const ceu = criarCeu(true);
  cena.add(ceu);

  // reflexos e luz ambiente tirados do próprio céu
  const pmrem = new THREE.PMREMGenerator(renderer);
  const cenaCeu = new THREE.Scene();
  cenaCeu.add(criarCeu(false));
  cena.environment = pmrem.fromScene(cenaCeu, 0, 1, 2000).texture;
  cena.environmentIntensity = 0.6;
  let baseCeu = 1.1, baseAmbiente = 0.6; // a luz do céu em campo aberto (numa sala fechada entra menos)
  const estado = { luzImagem: false };
  // Luz baseada em imagem: assim que a foto HDR de um deserto de verdade chega (texturas/ceu-deserto.hdr,
  // "Aarfontein Pan", Poly Haven, CC0), a luz ambiente e os reflexos passam a vir dela: o céu azul
  // de cima, o chão claro de baixo (a luz que volta do chão) e o sol baixo no horizonte.
  // A foto é girada para o sol dela ficar do mesmo lado do sol do jogo, e ganha um tom mais quente
  // (o céu do jogo é rosado). Até ela chegar, vale o céu desenhado acima.
  fetch('texturas/ceu-deserto.hdr').then((r) => { if (!r.ok) throw new Error('sem a foto do céu'); return r.arrayBuffer(); }).then((buf) => {
    const { largura: W, altura: H, dados } = lerHDR(buf);
    const TOM = [1.12, 0.96, 0.82];
    const meio = new Uint16Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const de = ((H - 1 - y) * W + x) * 4, para = (y * W + x) * 4; // de cabeça para cima (a foto vem de cima para baixo)
      for (let c = 0; c < 3; c++) meio[para + c] = THREE.DataUtils.toHalfFloat(Math.min(dados[de + c] * TOM[c], 60000));
      meio[para + 3] = THREE.DataUtils.toHalfFloat(1);
    }
    const t = new THREE.DataTexture(meio, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
    t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace;
    t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const env = pmrem.fromEquirectangular(t).texture;
    t.dispose();
    cena.environment = env;
    // o sol da foto está a 0,629 rad (de x para z); o do jogo, na direção DIR_SOL
    cena.environmentRotation.set(0, Math.atan2(DIR_SOL.z, DIR_SOL.x) - 0.629, 0);
    baseAmbiente = 0.35; baseCeu = 0.6; // a luz do céu agora vem quase toda da foto
    estado.luzImagem = true;
  }).catch((e) => console.warn('Luz baseada em imagem: ficou o céu desenhado.', e.message));

  // névoa que engrossa com a distância (mais fina desde que o mundo ganhou montanhas: elas ficam lá no fundo,
  // apagadas pelo ar, como montanhas de verdade vistas de longe)
  cena.fog = new THREE.FogExp2(COR_NEVOA, 0.0034);

  // ---- luzes
  const luzCeu = new THREE.HemisphereLight(0xd8c4d8, 0x8a705a, 1.1);
  cena.add(luzCeu);
  // Mapas de sombras: o sol é dividido em duas luzes na mesma direção, cada uma com o seu mapa.
  // - perto (68 m em volta do jogador): mapa detalhado, refeito a cada quadro;
  // - longe (300 m em volta): mapa maior e menos detalhado, refeito só quando o jogador anda uns metros
  //   ou a cada segundo. Perto, a sombra fica cheia (as duas luzes no escuro); longe, só a luz de longe
  //   faz sombra, então ela fica um pouco mais clara, como a sombra difusa de longe.
  const FORCA_SOL = 3.2;
  const sol = new THREE.DirectionalLight(0xffc9a0, FORCA_SOL * 0.4);
  sol.castShadow = true;
  const S = 34;
  Object.assign(sol.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 260 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03;
  const solLonge = new THREE.DirectionalLight(0xffc9a0, FORCA_SOL * 0.6);
  solLonge.castShadow = true;
  const L = 150;
  Object.assign(solLonge.shadow.camera, { left: -L, right: L, top: L, bottom: -L, near: 1, far: 600 });
  solLonge.shadow.bias = -0.0008; solLonge.shadow.normalBias = 0.12;
  solLonge.shadow.autoUpdate = false;
  cena.add(sol, sol.target, solLonge, solLonge.target);
  const longe = { pos: new THREE.Vector3(1e9, 0, 0), tempo: 0 };

  // ---- efeitos de tela
  let composer = null, aoPass = null, bloomPass = null, nivelAtual = null, tempoAntes = 0;
  // profundidade de campo e desfoque de movimento (src/lente.js)
  const lente = criarLente(camera);
  // reflexos em espaço de tela (src/ssr.js): a tinta com verniz e as poças refletem o que está na tela
  const ssr = criarSSR(cena, camera, lente.profundidade);
  // iluminação global na tela e luz volumétrica com o mapa de sombras (src/luzglobal.js)
  const gi = criarGI(ShaderPass, camera, lente.profundidade);
  const volumetrica = criarVolumetrica(ShaderPass, camera, lente.profundidade, sol, solLonge, DIR_SOL);

  // Luz volumétrica ("raios de sol"): a partir de cada ponto da tela, o efeito caminha em direção ao sol
  // e soma o que é muito claro no caminho (o céu em volta do sol). Onde uma torre ou um prédio fica na
  // frente, o caminho fica escuro e aparece a sombra do raio; nas frestas, a luz passa em faixas.
  const raios = new ShaderPass({
    defines: { AMOSTRAS: 48 },
    uniforms: { tDiffuse: { value: null }, solTela: { value: new THREE.Vector2(0.5, 0.5) }, forca: { value: 0 },
      cor: { value: new THREE.Color(0xffc9a0) }, aspecto: { value: 1 }, limiar: { value: 1.1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 solTela; uniform float forca, aspecto, limiar; uniform vec3 cor; varying vec2 vUv;
      void main(){
        vec4 base = texture2D(tDiffuse, vUv);
        if (forca <= 0.0) { gl_FragColor = base; return; }
        vec2 passo = (vUv - solTela) * (0.9 / float(AMOSTRAS));
        // começa cada caminho num ponto um pouco diferente (tira os degraus)
        float j = fract(sin(dot(vUv * 913.0, vec2(12.9898, 78.233))) * 43758.5453);
        vec2 p = vUv - passo * j; float decai = 1.0, soma = 0.0;
        for (int i = 0; i < AMOSTRAS; i++) {
          p -= passo;
          vec3 s = texture2D(tDiffuse, clamp(p, 0.001, 0.999)).rgb;
          float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
          vec2 d = (p - solTela) * vec2(aspecto, 1.0);
          float perto = 1.0 - smoothstep(0.05, 0.45, length(d));     // só a luz do céu perto do sol vira raio
          soma += smoothstep(limiar, limiar + 0.5, lum) * perto * decai;
          decai *= 0.955;
        }
        soma /= float(AMOSTRAS);
        gl_FragColor = vec4(base.rgb + cor * soma * forca, base.a);
      }`,
  });
  const solTela = new THREE.Vector3(), frente = new THREE.Vector3();
  const RAIOS = { forca: 0.7 };

  // Correção de cor: exposição, contraste, saturação, temperatura (quente ou frio), sombras, meios-tons
  // e luzes separados (lift, gamma e gain), cantos escuros e um grão leve. Os números ficam em CORRECAO
  // (dá para mexer pelo console: __ermo.gfx.correcao).
  const CORRECAO = { exposicao: 1.04, contraste: 1.1, saturacao: 0.92, vibracao: 0.18, temperatura: 0.06,
    sombras: [0.02, 0.0, 0.045], meios: [1.0, 0.98, 0.97], luzes: [1.05, 1.0, 0.93], cantos: 0.45, grao: 0.025 };
  // cor de filme: sombras puxando para o roxo, luzes quentes, cantos escuros e um grão leve
  const filme = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tempo: { value: 0 },
      exposicao: { value: 1 }, contraste: { value: 1 }, saturacao: { value: 1 }, vibracao: { value: 0 }, temperatura: { value: 0 },
      sombras: { value: new THREE.Vector3() }, meios: { value: new THREE.Vector3(1, 1, 1) }, luzes: { value: new THREE.Vector3(1, 1, 1) },
      cantos: { value: 0 }, grao: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float tempo, exposicao, contraste, saturacao, vibracao, temperatura, cantos, grao;
      uniform vec3 sombras, meios, luzes; varying vec2 vUv;
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + tempo) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb * exposicao;
        c *= vec3(1.0 + temperatura, 1.0, 1.0 - temperatura);           // temperatura: mais quente ou mais fria
        c = (c - 0.5) * contraste + 0.5;                                 // contraste em volta do meio
        c = clamp(c, 0.0, 1.0);
        c = pow(c * luzes + sombras * (1.0 - c), 1.0 / meios);           // lift (sombras), gamma (meios) e gain (luzes)
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
        c = mix(vec3(l), c, saturacao + vibracao * (1.0 - sat));         // saturação, mais forte no que tem pouca cor
        float d = distance(vUv, vec2(0.5));
        c *= 1.0 - smoothstep(0.45, 0.95, d) * cantos;                   // cantos escuros
        c += (rnd(vUv * 731.0) - 0.5) * grao;                            // grão
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
      }`,
  });

  function aplicarNivel(nome) {
    const n = NIVEIS[nome] || NIVEIS.medio;
    nivelAtual = nome;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, n.pixel));
    sol.shadow.mapSize.set(n.sombra, n.sombra);
    if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
    solLonge.shadow.mapSize.set(n.sombraLonge, n.sombraLonge);
    if (solLonge.shadow.map) { solLonge.shadow.map.dispose(); solLonge.shadow.map = null; }
    solLonge.shadow.needsUpdate = true;
    if (composer) { composer.dispose?.(); composer = null; }
    const w = innerWidth, h = innerHeight;
    if (n.bloom || n.ao) {
      // com a profundidade guardada (a distância de cada ponto), para o foco e o desfoque de movimento
      const alvo = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: n.amostras, depthTexture: new THREE.DepthTexture(w, h) });
      composer = new EffectComposer(renderer, alvo);
      composer.addPass(new RenderPass(cena, camera));
      composer.addPass(lente.passeProf);
      if (n.ao) {
        aoPass = new GTAOPass(cena, camera, w, h);
        aoPass.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1, thickness: 1, scale: 1.2 });
        aoPass.blendIntensity = 0.9;
        composer.addPass(aoPass);
      } else aoPass = null;
      ssr.qualidade(n.ssr); composer.addPass(ssr.passe);
      gi.qualidade(n.gi[0], n.gi[1]); composer.addPass(gi.passe);
      volumetrica.qualidade(n.vol); composer.addPass(volumetrica.passe);
      if (n.bloom) { bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.34, 0.55, 0.92); composer.addPass(bloomPass); }
      lente.qualidade(n.foco, n.movimento);
      composer.addPass(lente.foco); composer.addPass(lente.movimento);
      if (n.raios) { raios.material.defines.AMOSTRAS = n.raios; raios.material.needsUpdate = true; composer.addPass(raios); }
      composer.addPass(new OutputPass());
      composer.addPass(filme);
    }
    ajustar();
    return n;
  }

  function ajustar() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
    lente.tamanho(w, h, renderer.getPixelRatio());
    gi.tamanho(w, h, renderer.getPixelRatio());
  }

  function desenhar(tempo) {
    if (composer) {
      filme.uniforms.tempo.value = tempo % 100;
      const u = filme.uniforms;
      for (const k of ['exposicao', 'contraste', 'saturacao', 'vibracao', 'temperatura', 'cantos', 'grao']) u[k].value = CORRECAO[k];
      u.sombras.value.fromArray(CORRECAO.sombras); u.meios.value.fromArray(CORRECAO.meios); u.luzes.value.fromArray(CORRECAO.luzes);
      // onde o sol está na tela; os raios somem quando a câmera olha para longe dele
      camera.getWorldDirection(frente);
      const olha = frente.dot(DIR_SOL);
      solTela.copy(camera.position).addScaledVector(DIR_SOL, 500).project(camera);
      raios.uniforms.solTela.value.set(solTela.x * 0.5 + 0.5, solTela.y * 0.5 + 0.5);
      raios.uniforms.aspecto.value = camera.aspect;
      raios.uniforms.forca.value = RAIOS.forca * THREE.MathUtils.smoothstep(olha, 0.15, 0.6);
      const dt = tempoAntes ? Math.min(0.25, Math.max(0.001, tempo - tempoAntes)) : 1 / 60; tempoAntes = tempo;
      camera.updateMatrixWorld();
      lente.antes(dt); gi.antes(tempo); volumetrica.antes(tempo);
      composer.render();
      lente.depois();
    }
    else renderer.render(cena, camera);
  }

  // o sol acompanha o jogador para as sombras ficarem sempre por perto
  function seguir(pos) {
    sol.position.copy(pos).addScaledVector(DIR_SOL, 120);
    sol.target.position.copy(pos);
    // a de longe só anda (e refaz o mapa) depois de uns metros, ou a cada segundo (coisas que se mexem)
    const agora = performance.now();
    if (longe.pos.distanceTo(pos) > 6 || agora - longe.tempo > 1000) {
      longe.pos.copy(pos); longe.tempo = agora;
      solLonge.position.copy(pos).addScaledVector(DIR_SOL, 300);
      solLonge.target.position.copy(pos);
      solLonge.shadow.needsUpdate = true;
    }
  }

  // Brilho HDR e a luz de dentro e de fora:
  // a cena é desenhada com a luz "de verdade" (HDR: o sol, o céu e as lâmpadas passam muito do branco), e o
  // olho do jogador se acostuma (a exposição, como numa câmera). Numa sala fechada entra pouca luz do céu,
  // então a sala fica mais escura e o olho abre aos poucos (uns 2 s): aí, o que se vê lá fora pela porta ou
  // pela janela fica claríssimo e brilha (o brilho só pega o que passa do branco depois do olho aberto).
  // Ao sair para o sol, o olho ainda está aberto: tudo estoura de claro e vai voltando ao normal em meio
  // segundo. "abertura" vem de src/ambiente.js (0 = sala toda fechada, 1 = campo aberto).
  const ADAPTA = { ligado: true, abertura: 1, olho: 1, maximo: 1.7 };
  function adaptar(abertura, dt) {
    if (!ADAPTA.ligado) abertura = 1;
    ADAPTA.abertura += (abertura - ADAPTA.abertura) * (1 - Math.exp(-dt * 3));
    const a = ADAPTA.abertura;
    luzCeu.intensity = baseCeu * (0.2 + 0.8 * a);
    cena.environmentIntensity = baseAmbiente * (0.3 + 0.7 * a);
    const alvo = THREE.MathUtils.lerp(ADAPTA.maximo, 1, a);
    const tau = alvo > ADAPTA.olho ? 1.4 : 0.45; // o olho abre devagar e fecha depressa
    ADAPTA.olho += (alvo - ADAPTA.olho) * (1 - Math.exp(-dt / tau));
    renderer.toneMappingExposure = 0.78 * ADAPTA.olho;
    if (bloomPass) { bloomPass.threshold = 0.92 / Math.sqrt(ADAPTA.olho); bloomPass.strength = 0.34 + 0.14 * (ADAPTA.olho - 1); }
  }

  // o céu anda junto com a câmera (fica sempre longe)
  function moverCeu(p) { ceu.position.copy(p); }

  return { renderer, moverCeu, adaptar, adaptacao: ADAPTA, sol, solLonge, estado, aplicarNivel, ajustar, desenhar, seguir, correcao: CORRECAO, raios: RAIOS, lente: lente.config, ssr, gi: gi.config, volumetrica: volumetrica.config, passeRaios: raios, get composer() { return composer; }, get nivel() { return nivelAtual; } };
}
