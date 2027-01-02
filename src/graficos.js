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
  // no baixo (o começo do celular) ficam os efeitos que mais aparecem e pesam pouco: o brilho, a cor, os raios,
  // os reflexos e a luz volumétrica, mais leves, numa imagem um pouco menor que a tela (desde 28/12/2026: travava)
  baixo: { pixel: 0.85, sombra: 1024, sombraLonge: 1024, ao: false, bloom: true, amostras: 0, raios: 14, foco: 0, movimento: 0, ssr: 10, gi: null, vol: 8 },
  // o leve: para aparelho fraco (o jogo desce sozinho para ele quando trava): só o brilho, a cor e os raios
  leve: { pixel: 0.65, sombra: 512, sombraLonge: 512, ao: false, bloom: true, amostras: 0, raios: 10, foco: 0, movimento: 0, ssr: 0, gi: null, vol: 0 },
};
export const ORDEM_NIVEIS = ['alto', 'medio', 'baixo'];
// o gráfico fixo do celular (pedido do dono, 28/12/2026: sem opção de gráficos, sempre o melhor): todos os efeitos
// ligados, como no mundo plano (o mesmo baixo daquele dia, com a iluminação global, o foco e o desfoque de movimento)
NIVEIS.celular = { pixel: 0.8, sombra: 2048, sombraLonge: 1024, ao: true, bloom: true, amostras: 0, raios: 14, foco: 8, movimento: 5, ssr: 0, gi: null, vol: 8 }; // (02/01/2027, a direção de arte do dono: sombra de contato (SSAO) e foco suave também no celular) // (02/01/2027: o dono pediu o desfoque de movimento de volta) // (02/01/2027: ainda travava: sem o foco, o desfoque de movimento e os reflexos na tela, que pesam muito e pouco aparecem; ficam a luz dourada, a cor, o brilho, os raios e a poeira no ar) // (02/01/2027: ainda travava: sem a iluminação global, o efeito mais pesado) // (01/01/2027: "está travando": imagem interna um pouco menor e menos passos em cada efeito; os mesmos efeitos ligados)

// direção do sol: baixo no horizonte, na frente de quem começa o jogo (para o norte, -z)
export const DIR_SOL = new THREE.Vector3(-0.38, 0.26, -1).normalize();
export const COR_NEVOA = new THREE.Color(0xd9cdb9); // (01/01/2027: a poeira quente e clara da foto de referência)

// O céu, com o dia e a noite (src/graficos.js: CICLO) e as nuvens.
// As nuvens são feitas com ruído procedural (o "fbm": várias camadas de ruído somadas, cada uma com o dobro do
// detalhe e metade da força), como as nuvens de verdade:
// - cúmulos: as nuvens de tempo bom, em flocos fofos e separados, com o lado do sol mais claro e a barriga
//   mais escura (cada ponto olha um pouco na direção do sol: se ali tem mais nuvem, fica na sombra);
// - cirros: as nuvens altas e finas, em fiapos esticados pelo vento lá de cima.
// As duas andam com o vento. De noite aparecem as estrelas (piscando de leve) e a lua.
// Perto do horizonte o céu tem a cor da névoa (o chão some no céu sem emenda).
const RUIDO_GLSL = `
  float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; mat2 g = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++) { s += a * ruido(p); p = g * p; a *= 0.5; } return s; }
`;
function criarCeu(comSol) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      sol: { value: DIR_SOL.clone() }, lua: { value: new THREE.Vector3(0, 1, 0) },
      cHorizonte: { value: COR_NEVOA.clone() },
      cMeio: { value: new THREE.Color(0xd6aab4) },
      cTopo: { value: new THREE.Color(0x8f93b8) },
      cSol: { value: new THREE.Color(0xffd9b0) },
      cNuvem: { value: new THREE.Color(0xf4e6dc) }, cNuvemSombra: { value: new THREE.Color(0x9a8a96) },
      comSol: { value: comSol ? 1 : 0 }, noite: { value: 0 }, tempo: { value: 0 }, cobertura: { value: 0.4 },
      nuvens: { value: comSol ? 1 : 0 },
    },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 sol, lua, cHorizonte, cMeio, cTopo, cSol, cNuvem, cNuvemSombra; uniform float comSol, noite, tempo, cobertura, nuvens; varying vec3 vDir;
      ${RUIDO_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 c = mix(cHorizonte, cMeio, smoothstep(0.0, 0.18, y));
        c = mix(c, cTopo, smoothstep(0.15, 0.85, y));
        if (y < 0.0) c = cHorizonte;
        float s = max(dot(d, sol), 0.0), acima = smoothstep(-0.12, 0.02, sol.y);
        c += cSol * (pow(s, 14.0) * 0.18 + pow(s, 80.0) * 0.6) * (0.6 + 0.4 * comSol) * acima;   // brilho em volta do sol
        // as estrelas e a lua (de noite)
        if (noite > 0.01 && y > 0.0) {
          vec3 g = floor(d * 320.0); float h = fract(sin(dot(g, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
          float brilho = step(0.9965, h) * (0.6 + 0.4 * sin(tempo * (2.0 + h * 9.0) + h * 40.0));
          c += vec3(0.85, 0.9, 1.0) * brilho * noite * smoothstep(0.02, 0.25, y) * 1.4;
          float l = max(dot(d, lua), 0.0);
          c += vec3(0.75, 0.8, 0.95) * (smoothstep(0.99965, 0.99975, l) * 1.6 + pow(l, 200.0) * 0.12) * noite;
        }
        // as nuvens (ruído procedural), num "teto" plano visto de baixo
        if (nuvens > 0.5 && y > 0.0) {
          vec2 p = d.xz / (y + 0.06);
          vec2 vento = vec2(tempo * 0.012, tempo * 0.005);
          // cúmulos: flocos fofos
          vec2 q = p * 0.9 + vento;
          float n = fbm(q) + 0.35 * fbm(q * 3.1 - vento * 2.0);
          float dens = smoothstep(cobertura, cobertura + 0.22, n * 0.8);
          float luz = clamp(1.0 - (fbm(q + sol.xz * 0.12) - fbm(q)) * 3.0, 0.25, 1.0);   // o lado do sol mais claro
          vec3 corN = mix(cNuvemSombra, cNuvem, luz);
          corN += cSol * pow(s, 8.0) * 0.6 * acima;                                     // a beirada acesa perto do sol
          float longe = smoothstep(0.02, 0.22, y);
          c = mix(c, corN, dens * longe * 0.95);
          // cirros: fiapos altos esticados pelo vento
          vec2 r = p * vec2(0.35, 1.6) + vento * 1.5;
          float fi = smoothstep(0.55, 0.85, fbm(r) * 0.75 + 0.3 * ruido(r * 6.0));
          c = mix(c, cNuvem * 1.05, fi * 0.35 * longe * (1.0 - dens));
        }
        c = mix(c, cHorizonte, (1.0 - smoothstep(-0.02, 0.06, y)) * 0.6);            // faixa de névoa no horizonte
        c += cSol * smoothstep(0.9993, 0.9997, s) * 6.0 * comSol * acima;            // disco do sol (forte, para brilhar)
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

// ---- o dia e a noite: um dia tem 11 minutos: 5 de manhã, 1 de tarde e 5 de noite.
// De manhã o sol nasce no leste e sobe; à tarde desce depressa até se pôr no oeste; de noite fica embaixo do
// horizonte e a lua ilumina, fraquinha e azulada. As cores do céu, da névoa e das luzes mudam junto.
// Névoa baixa (30/12/2026, "height fog"): além da névoa de sempre (mais forte quanto mais longe), uma névoa
// que fica perto do chão, nos vales, no mar e na cidade, e afina subindo: o alto das montanhas fica limpo.
// É feita nos pedaços de código que todos os materiais usam para a névoa (por isso vale para tudo de uma vez).
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying float vFogY;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogY = ((mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix)).y;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = THREE.ShaderChunk.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth;\n varying float vFogY;');
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix(',
  'float nevoaBaixa = exp( - max( vFogY - 1.0, 0.0 ) * 0.045 ) * ( 1.0 - exp( - vFogDepth * 0.0065 ) ) * 0.15;\n\tfogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - nevoaBaixa );\n' +
  // perspectiva aérea ("aerial perspective"): o que está longe perde cor e fica azulado e mais claro, como as
  // montanhas vistas através de muito ar; o ar longe tem a cor do céu, um pouco mais azul que a névoa
  '\tfloat ar = 1.0 - exp( - vFogDepth * 0.0022 );\n\tfloat cinzaAr = dot( gl_FragColor.rgb, vec3( 0.299, 0.587, 0.114 ) );\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( cinzaAr ), ar * 0.15 );\n\tvec3 corAr = mix( fogColor, fogColor * vec3( 0.82, 0.95, 1.22 ), 0.7 );\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, corAr, ar * 0.12 );\n\tgl_FragColor.rgb = mix(');
export const CICLO = { manha: 300, tarde: 60, noite: 300, t: 262, parado: true }; // (02/01/2027, pedido do dono: "quero o gráfico", como a foto "The Shed" do Poly Haven: a hora fica parada no fim de tarde dourado, com o sol baixo, sombras compridas e luz quente; para voltar o dia e a noite, parado: false) // (01/01/2027: começa com o sol já alto, a luz da foto de referência)
const C = (h) => new THREE.Color(h);
const PALETA = {
  dia: { h: C(0xd8cbbd), m: C(0xa8bad0), t: C(0x6c8cbf), n: C(0xf6f1ea), ns: C(0xa4a8b4), sol: C(0xfff1de) },
  por: { h: C(0xcfc3b8), m: C(0xd6aab4), t: C(0x8f93b8), n: C(0xf4d8c8), ns: C(0x8a7a8c), sol: C(0xffb880) },
  noite: { h: C(0x1c2232), m: C(0x121a2e), t: C(0x070b18), n: C(0x2a3044), ns: C(0x141a28), sol: C(0x9fb4ff) },
};
export function estadoDoCiclo(t) {
  const { manha: M, tarde: T, noite: N } = CICLO, dia = M + T + N;
  t = ((t % dia) + dia) % dia;
  let e, az, parte;
  // (30/12/2026, "low sun shadows") o sol fica sempre baixo (no máximo uns 30 graus): as sombras ficam compridas
  if (t < M) { const k = t / M; e = -0.08 + 0.58 * Math.sin(k * Math.PI / 2); az = 1.45 * k; parte = 'manhã'; }
  else if (t < M + T) { const k = (t - M) / T; e = 0.5 - 0.6 * (k * k * (3 - 2 * k)); az = 1.45 + (Math.PI - 1.45) * k; parte = 'tarde'; }
  else { const k = (t - M - T) / N; e = -0.10 - 0.5 * Math.sin(Math.PI * k) + 0.02 * k; az = Math.PI + Math.PI * k; parte = 'noite'; }
  const sinE = Math.max(-1, Math.min(1, e)), cosE = Math.sqrt(1 - sinE * sinE);
  return { t, parte, sinE, sol: new THREE.Vector3(Math.cos(az) * cosE, sinE, -Math.sin(az) * cosE).normalize() };
}

export function criarGraficos(canvas, cena, camera) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // (01/01/2027, visual de filme) sombras de borda macia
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
  cena.fog = new THREE.FogExp2(COR_NEVOA, 0.0011); // (02/01/2027: ar limpo e nítido, como as fotos do Poly Haven) // (01/01/2027: um pouco menos de névoa, o meio da cena mais nítido)

  // ---- luzes
  // a luz que rebate (01/01/2027): céu azulado de cima e o chão quente de baixo, para as sombras não ficarem pretas
  const luzCeu = new THREE.HemisphereLight(0xc9ccc8, 0xa8967c, 1.5); // (02/01/2027: menos luz do céu: sombras fundas, como "The Shed") // (01/01/2027: como a foto: o chão claro devolve luz quente e as sombras não ficam pretas) // (sombras azuladas e chão neutro: menos marrom)
  cena.add(luzCeu);
  // Mapas de sombras: o sol é dividido em duas luzes na mesma direção, cada uma com o seu mapa.
  // - perto (68 m em volta do jogador): mapa detalhado, refeito a cada quadro;
  // - longe (300 m em volta): mapa maior e menos detalhado, refeito só quando o jogador anda uns metros
  //   ou a cada segundo. Perto, a sombra fica cheia (as duas luzes no escuro); longe, só a luz de longe
  //   faz sombra, então ela fica um pouco mais clara, como a sombra difusa de longe.
  const FORCA_SOL = 3.7; // (01/01/2027) o sol mais forte, como nos jogos de guerra: luz dura e contraste
  const sol = new THREE.DirectionalLight(0xffc9a0, FORCA_SOL * 0.4);
  sol.castShadow = true;
  const S = 34;
  Object.assign(sol.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 260 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03;
  const solLonge = new THREE.DirectionalLight(0xffc9a0, FORCA_SOL * 0.6);
  solLonge.castShadow = true;
  const L = 150;
  Object.assign(solLonge.shadow.camera, { left: -L, right: L, top: L, bottom: -L, near: 1, far: 600 });
  // a sombra de longe só desenha as coisas grandes e paradas (a camada 3: o chão, as casas, os prédios, as
  // montanhas); gente, carros e coisas pequenas fazem sombra só na sombra de perto (desde 28/12/2026: travava)
  solLonge.shadow.camera.layers.set(3);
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
  const RAIOS = { forca: 0.35 };

  // Correção de cor: exposição, contraste, saturação, temperatura (quente ou frio), sombras, meios-tons
  // e luzes separados (lift, gamma e gain), cantos escuros e um grão leve. Os números ficam em CORRECAO
  // (dá para mexer pelo console: __ermo.gfx.correcao).
  // (01/01/2027, "estilo Call of Duty"): mais contraste, um pouco menos de cor, sombras frias (azul-petróleo) e as
  // luzes diretas quentes, cantos escuros leves e o grão de filme
  // (02/01/2027, as fotos "Hidden Alley" e "The Shed" do Poly Haven: cor natural, sol quente e sombras frias e fundas)
  const CORRECAO = { exposicao: 0.95, contraste: 1.2, saturacao: 1.02, vibracao: 0.1, temperatura: -0.01,
    sombras: [0.0, 0.005, 0.016],
    meios: [0.99, 0.99, 1.0], luzes: [1.08, 1.0, 0.9], cantos: 0.5, grao: 0.025 };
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
        // (01/01/2027) a fumaça e a poeira (sprites) não entram na conta das sombras de contato: senão viram quadrados escuros
        { const rend = aoPass.render.bind(aoPass), escondidos = []; aoPass.render = function (...args) { cena.traverse((o) => { if (o.isSprite && o.visible) { o.visible = false; escondidos.push(o); } }); try { rend(...args); } finally { for (const o of escondidos) o.visible = true; escondidos.length = 0; } }; }
        aoPass.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1, thickness: 1, scale: 1.2 });
        aoPass.blendIntensity = 0.9;
        composer.addPass(aoPass);
      } else aoPass = null;
      if (n.ssr) { ssr.qualidade(n.ssr); composer.addPass(ssr.passe); }
      if (n.gi) { gi.qualidade(n.gi[0], n.gi[1]); composer.addPass(gi.passe); }
      if (n.vol) { volumetrica.qualidade(n.vol); composer.addPass(volumetrica.passe); }
      if (n.bloom) { bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.4, 0.5, 0.86); composer.addPass(bloomPass); }
      if (n.foco || n.movimento) {
        lente.qualidade(n.foco || 4, n.movimento || 3);
        if (n.foco) composer.addPass(lente.foco);
        if (n.movimento) composer.addPass(lente.movimento);
      }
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
      raios.uniforms.forca.value = RAIOS.forca * THREE.MathUtils.smoothstep(olha, 0.15, 0.6) * CIC.raios;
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
  // ---- o dia e a noite (CICLO, lá em cima): a cada quadro o sol (ou a lua) anda e as cores mudam
  const CIC = { amb: 1, expo: 1, raios: 1, parte: 'manhã', relogio: 0 };
  const _p = { h: new THREE.Color(), m: new THREE.Color(), t: new THREE.Color(), n: new THREE.Color(), ns: new THREE.Color(), sol: new THREE.Color() };
  const corCeuDia = new THREE.Color(0xa8bbd8), corCeuNoite = new THREE.Color(0x6a7cb8), luaDir = new THREE.Vector3();
  const sstep = THREE.MathUtils.smoothstep;
  function ciclo(dt) {
    if (!CICLO.parado) CICLO.t += dt;
    const st = estadoDoCiclo(CICLO.t), e = st.sinE;
    const dia = sstep(e, -0.12, 0.2), por = Math.exp(-(((e - 0.05) / 0.14) ** 2)), noite = 1 - sstep(e, -0.2, -0.03);
    for (const k of Object.keys(_p)) { _p[k].copy(PALETA.noite[k]).lerp(PALETA.dia[k], dia).lerp(PALETA.por[k], por * 0.85); }
    const u = ceu.material.uniforms;
    u.cHorizonte.value.copy(_p.h); u.cMeio.value.copy(_p.m); u.cTopo.value.copy(_p.t); u.cNuvem.value.copy(_p.n); u.cNuvemSombra.value.copy(_p.ns);
    u.cSol.value.copy(PALETA.por.sol).lerp(PALETA.dia.sol, sstep(e, 0.05, 0.5));
    u.sol.value.copy(st.sol); u.noite.value = noite; u.tempo.value += dt;
    luaDir.set(-st.sol.x, Math.max(0.3, -st.sol.y), -st.sol.z).normalize(); u.lua.value.copy(luaDir);
    COR_NEVOA.copy(_p.h); cena.fog.color.copy(_p.h);
    // a luz que faz sombra: o sol de dia, a lua de noite (as duas fracas na hora de trocar, para não pular)
    const comSol = e > -0.06;
    if (comSol) DIR_SOL.set(st.sol.x, Math.max(0.05, st.sol.y), st.sol.z).normalize(); else DIR_SOL.copy(luaDir);
    const k = comSol ? sstep(e, -0.06, 0.12) : 0.14 * (1 - sstep(e, -0.2, -0.06));
    sol.intensity = FORCA_SOL * 0.4 * k; solLonge.intensity = FORCA_SOL * 0.6 * k;
    const corLuz = comSol ? u.cSol.value : PALETA.noite.sol;
    sol.color.copy(corLuz); solLonge.color.copy(corLuz);
    luzCeu.color.copy(corCeuNoite).lerp(corCeuDia, dia);
    CIC.amb = 0.08 + 0.92 * dia; CIC.expo = THREE.MathUtils.lerp(1.9, 1, dia); CIC.raios = comSol ? sstep(e, -0.04, 0.1) : 0;
    CIC.parte = st.parte; CIC.relogio = st.t;
    return CIC;
  }
  function adaptar(abertura, dt) {
    if (!ADAPTA.ligado) abertura = 1;
    ADAPTA.abertura += (abertura - ADAPTA.abertura) * (1 - Math.exp(-dt * 3));
    const a = ADAPTA.abertura;
    luzCeu.intensity = baseCeu * (0.2 + 0.8 * a) * CIC.amb;
    cena.environmentIntensity = baseAmbiente * (0.3 + 0.7 * a) * CIC.amb;
    const alvo = THREE.MathUtils.lerp(ADAPTA.maximo, 1, a);
    const tau = alvo > ADAPTA.olho ? 1.4 : 0.45; // o olho abre devagar e fecha depressa
    ADAPTA.olho += (alvo - ADAPTA.olho) * (1 - Math.exp(-dt / tau));
    renderer.toneMappingExposure = 0.78 * ADAPTA.olho * CIC.expo; // de noite o olho também abre (dá para enxergar)
    if (bloomPass) { bloomPass.threshold = 0.95 / Math.sqrt(ADAPTA.olho); bloomPass.strength = 0.26 + 0.1 * (ADAPTA.olho - 1); } // (o brilho pega as luzes fortes, as explosões e os reflexos do metal)
  }

  // o céu anda junto com a câmera (fica sempre longe)
  function moverCeu(p) { ceu.position.copy(p); }

  return { renderer, moverCeu, adaptar, ciclo, cicloEstado: CIC, adaptacao: ADAPTA, sol, solLonge, estado, aplicarNivel, ajustar, desenhar, seguir, correcao: CORRECAO, raios: RAIOS, lente: lente.config, ssr, gi: gi.config, volumetrica: volumetrica.config, passeRaios: raios, get composer() { return composer; }, get nivel() { return nivelAtual; } };
}
