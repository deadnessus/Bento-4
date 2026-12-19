// Gráficos: céu realista, névoa, luz do sol, reflexos do céu e efeitos de tela
// (brilho do sol, sombra nos cantos, cor de filme). Tem 3 níveis: alto, médio e baixo.
import * as THREE from 'three';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass, GTAOPass, ShaderPass } from '../vendor/three-extras.min.js';

export const NIVEIS = {
  alto: { pixel: 2, sombra: 4096, ao: true, bloom: true, amostras: 4 },
  medio: { pixel: 1.5, sombra: 2048, ao: false, bloom: true, amostras: 4 },
  baixo: { pixel: 1, sombra: 1024, ao: false, bloom: false, amostras: 0 },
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

  cena.fog = new THREE.FogExp2(COR_NEVOA, 0.0085); // névoa que engrossa com a distância

  // ---- luzes
  const luzCeu = new THREE.HemisphereLight(0xd8c4d8, 0x8a705a, 1.1);
  cena.add(luzCeu);
  const sol = new THREE.DirectionalLight(0xffc9a0, 3.2);
  sol.castShadow = true;
  const S = 34;
  Object.assign(sol.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 260 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03;
  cena.add(sol, sol.target);

  // ---- efeitos de tela
  let composer = null, aoPass = null, bloomPass = null, nivelAtual = null;
  // cor de filme: sombras puxando para o roxo, um pouco menos de saturação, cantos escuros e um grão leve
  const filme = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, tempo: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float tempo; varying vec2 vUv;
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + tempo) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.299,0.587,0.114));
        c = mix(vec3(l), c, 0.88);                          // menos saturado
        c += vec3(0.035, 0.0, 0.05) * (1.0 - l);            // sombras arroxeadas
        c = mix(c, c * vec3(1.04, 0.98, 0.95), l);          // luzes quentes
        float d = distance(vUv, vec2(0.5));
        c *= 1.0 - smoothstep(0.45, 0.95, d) * 0.45;        // cantos escuros
        c += (rnd(vUv * 731.0) - 0.5) * 0.025;              // grão
        gl_FragColor = vec4(c, 1.0);
      }`,
  });

  function aplicarNivel(nome) {
    const n = NIVEIS[nome] || NIVEIS.medio;
    nivelAtual = nome;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, n.pixel));
    sol.shadow.mapSize.set(n.sombra, n.sombra);
    if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
    if (composer) { composer.dispose?.(); composer = null; }
    const w = innerWidth, h = innerHeight;
    if (n.bloom || n.ao) {
      const alvo = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: n.amostras });
      composer = new EffectComposer(renderer, alvo);
      composer.addPass(new RenderPass(cena, camera));
      if (n.ao) {
        aoPass = new GTAOPass(cena, camera, w, h);
        aoPass.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1, thickness: 1, scale: 1.2 });
        aoPass.blendIntensity = 0.9;
        composer.addPass(aoPass);
      } else aoPass = null;
      if (n.bloom) { bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.7, 0.92); composer.addPass(bloomPass); }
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
  }

  function desenhar(tempo) {
    if (composer) { filme.uniforms.tempo.value = tempo % 100; composer.render(); }
    else renderer.render(cena, camera);
  }

  // o sol acompanha o jogador para as sombras ficarem sempre por perto
  function seguir(pos) {
    sol.position.copy(pos).addScaledVector(DIR_SOL, 120);
    sol.target.position.copy(pos);
  }

  // o céu anda junto com a câmera (fica sempre longe)
  function moverCeu(p) { ceu.position.copy(p); }

  return { renderer, moverCeu, sol, aplicarNivel, ajustar, desenhar, seguir, get nivel() { return nivelAtual; } };
}
