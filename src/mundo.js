// O mundo de teste: um chão plano no meio (onde se joga), colinas em volta e montanhas no fundo.
// - plano: até uns 115 m do começo (centro do mapa), onde fica a cidade destruída;
// - colinas: de 115 a 260 m, morros baixos e redondos (até uns 14 m), dá para subir andando;
// - montanhas: depois de uns 285 m, sobem até 120 a 190 m, com cristas e vales.
// O chão é uma grade de triângulos de 3 km x 3 km (um a cada 10 m). A física usa a MESMA conta dos
// triângulos (altura()), então os pés ficam sempre em cima do chão que aparece.
// A cor: a terra seca do deserto no plano e nas colinas; nas encostas íngremes e no alto, a rocha
// "Cliff Side" (Poly Haven, CC0: paredões de Namaqualand, o mesmo deserto da foto do céu).
// "solidos" e "malhasSolidas" ficam vazios: no mundo não há nada em cima do chão.
import * as THREE from 'three';
import { erodir } from './erosao.js';
import { mapaNormaisAgua } from './mapas.js';
import { texTerra } from './texturas.js';

export const solidos = [];        // { min: Vector3, max: Vector3 }
export const malhasSolidas = [];  // para a câmera não entrar nas paredes
export const lugaresCaixas = [];  // onde ficariam caixas de itens (nenhuma por enquanto)

const TAM = 3000, CEL = 10, N = TAM / CEL; // 300 x 300 quadradinhos
const PLANO = 300, COLINAS_FIM = 400, MONTANHAS = 420; // a cidade enche o plano do meio (o vale todo, desde 28/12/2026)
// além das montanhas: elas descem, vem a praia de areia e o mar (28/12/2026). A borda da praia muda com o ângulo.
export const MAR = { descida: 600, praia: 760, agua: 860 };
// uma passagem entre as montanhas, para o leste (+x), por onde dá para chegar à praia
const PASSAGEM = 0;

// ---- ruído (sempre igual: o mundo é o mesmo toda vez)
function hash(i, j) { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function ruido(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, n) { let s = 0, a = 0.5, f = 1; for (let k = 0; k < n; k++) { s += ruido(x * f, z * f) * a; f *= 2.03; a *= 0.5; } return s; }
// cristas: o ruído "dobrado" (as pontas viram arestas, como serras de verdade)
function cristas(x, z) { let s = 0, a = 0.55, f = 1; for (let k = 0; k < 5; k++) { const r = 1 - Math.abs(ruido(x * f + 11, z * f - 7) * 2 - 1); s += r * r * a; f *= 2.1; a *= 0.48; } return s; }
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// a altura "ideal" de cada ponto (os vértices da grade usam esta conta): o terreno bruto, com os platôs das
// casas secretas achatados
function alturaIdeal(x, z) {
  let h = alturaBruta(x, z);
  for (const c of CASAS_SECRETAS) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d < 26) { const k = 1 - suave(10, 26, d); h = h * (1 - k) + c.y * k; }
  }
  return h;
}
function alturaBruta(x, z) {
  const r = Math.hypot(x, z);
  if (r < PLANO) return 0;
  // colinas: morros redondos
  const kc = suave(PLANO, PLANO + 60, r) * (1 - suave(COLINAS_FIM, COLINAS_FIM + 60, r) * 0.6);
  const colinas = Math.max(0, fbm(x / 70, z / 70, 3) - 0.38) * 34 * kc;
  // montanhas: sobem depois de 230 m; a altura muda em volta (umas mais altas, uns vales)
  const km = suave(MONTANHAS, MONTANHAS + 190, r);
  const ang = Math.atan2(z, x);
  const grandeza = 0.55 + 0.45 * fbm(Math.cos(ang) * 2.2 + 5, Math.sin(ang) * 2.2 + 5, 2) * 1.6;
  // a passagem: um vale baixo entre as montanhas, para o leste
  let dA = ang - PASSAGEM; dA = Math.atan2(Math.sin(dA), Math.cos(dA));
  const vale = 1 - 0.92 * Math.exp(-((dA / 0.075) ** 2)) * suave(400, 470, r);
  // depois das montanhas: elas descem até a praia, e a praia desce até o fundo do mar
  const rr = r + (fbm(Math.cos(ang) * 3 + 2, Math.sin(ang) * 3 - 4, 3) - 0.5) * 90; // a costa não é um círculo
  const desce = 1 - suave(MAR.descida, MAR.praia + 30, rr);
  const montanhas = cristas(x / 260, z / 260) * 230 * grandeza * km * vale * desce;
  const praia = 4.5 * suave(MAR.descida + 40, MAR.praia + 30, rr) * (1 - suave(MAR.praia + 30, MAR.agua + 20, rr));
  const fundo = -9 * suave(MAR.agua - 10, MAR.agua + 140, rr);
  // colinas pequenas de areia (dunas) no meio da praia (28/12/2026): morrinhos de até uns 2,5 m, dá para se
  // esconder atrás deles
  const kDuna = suave(MAR.descida + 90, MAR.praia - 20, rr) * (1 - suave(MAR.agua - 70, MAR.agua - 25, rr));
  const dunas = kDuna > 0 ? Math.max(0, fbm(x / 26 + 31, z / 26 - 17, 2) - 0.42) * 9 * kDuna : 0;
  return colinas + montanhas + praia + fundo + dunas;
}

// ---- as casas secretas na montanha (28/12/2026): 4 platôs escondidos no meio das montanhas, entre 18 m e 120 m
// de altura. Cada lugar é escolhido para dar para chegar andando: descendo em linha reta até o vale, o chão
// nunca fica íngreme demais (até 55%).
export const CASAS_SECRETAS = (() => {
  const lista = [];
  const subida = (x, z) => { const e = 3; return Math.hypot(alturaBruta(x + e, z) - alturaBruta(x - e, z), alturaBruta(x, z + e) - alturaBruta(x, z - e)) / (2 * e); };
  const candidatos = [];
  for (let k = 0; k < 72; k++) {
    const a = k / 72 * Math.PI * 2;
    for (let r = MONTANHAS + 20; r < MAR.descida - 30; r += 8) {
      const x = Math.cos(a) * r, z = Math.sin(a) * r, y = alturaBruta(x, z);
      if (y < 14 || y > 120 || subida(x, z) > 0.45) continue;
      // o caminho até o vale, descendo em linha reta para o meio
      let ok = true;
      for (let q = r - 6; q > PLANO && ok; q -= 6) {
        const h1 = alturaBruta(Math.cos(a) * q, Math.sin(a) * q), h2 = alturaBruta(Math.cos(a) * (q + 6), Math.sin(a) * (q + 6));
        if (Math.abs(h2 - h1) / 6 > 0.55) ok = false;
      }
      if (ok) candidatos.push({ x, z, y, a, r });
    }
  }
  // os mais altos primeiro, bem separados um do outro
  candidatos.sort((p, q) => q.y - p.y);
  const longeDe = (c, sep) => lista.every((o) => Math.abs(Math.atan2(Math.sin(o.a - c.a), Math.cos(o.a - c.a))) > sep);
  for (const c of candidatos) { if (lista.length >= 4) break; if (longeDe(c, 0.8)) lista.push(c); }
  // mais duas (28/12/2026): as cabanas realistas (src/cabana.js criarCabanaReal), nos vãos que sobraram
  for (const c of candidatos) { if (lista.length >= 6) break; if (longeDe(c, 0.5)) lista.push(c); }
  return lista;
})();

// a luz do chão da cidade calculada no Blender (02/01/2027; src/luz-assada.js, ligarLuzChao): 600 x 600 m em volta do meio
export const LUZ_CHAO = { mapa: { value: new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1) }, peso: { value: 0 }, forca: { value: 1 } };
LUZ_CHAO.mapa.value.needsUpdate = true;
export function criarMundo(cena) {
  // ---- a grade (vértices a cada 10 m; o meio é plano de verdade)
  const L = N + 1, alt = new Float32Array(L * L);
  const pos = new Float32Array(L * L * 3), uv = new Float32Array(L * L * 2);
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const x = -TAM / 2 + i * CEL, z = -TAM / 2 + j * CEL, h = alturaIdeal(x, z), k = j * L + i;
    alt[k] = h; pos.set([x, h, z], k * 3); uv.set([x / 7.5, z / 7.5], k * 2); // uma repetição da foto da terra a cada 7,5 m
  }
  // ---- a erosão pela água nas montanhas (sulcos e ravinas). Não vale no vale da cidade, nas casas secretas, na
  // passagem do leste nem na praia (ali o chão tem de ficar como é)
  erodir(alt, L, CEL, (i, j) => {
    const x = -TAM / 2 + i * CEL, z = -TAM / 2 + j * CEL, r = Math.hypot(x, z);
    let w = suave(MONTANHAS + 10, MONTANHAS + 110, r) * (1 - suave(MAR.descida - 40, MAR.descida + 30, r));
    for (const c of CASAS_SECRETAS) w *= suave(30, 60, Math.hypot(x - c.x, z - c.z));
    let dA = Math.atan2(z, x) - PASSAGEM; dA = Math.atan2(Math.sin(dA), Math.cos(dA));
    w *= 1 - Math.exp(-((dA / 0.1) ** 2));
    return w;
  });
  for (let k = 0; k < L * L; k++) pos[k * 3 + 1] = alt[k];
  const ind = new Uint32Array(N * N * 6);
  let n = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * L + i, b = a + 1, c = a + L, d = c + 1; // a=(i,j) b=(i+1,j) c=(i,j+1) d=(i+1,j+1)
    ind.set([a, c, b, c, d, b], n); n += 6;              // a diagonal vai de c a b (a mesma da altura())
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(ind, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  // ---- o material: terra seca (com manchas grandes de cor) e a rocha nas encostas e no alto
  const t = texTerra();
  const carregador = new THREE.TextureLoader();
  const foto = (nome, cor) => { const tx = carregador.load('texturas/' + nome); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; if (cor) tx.colorSpace = THREE.SRGBColorSpace; return tx; };
  const rocha = { cor: foto('rocha-cor.jpg', true), relevo: foto('rocha-relevo.jpg'), arm: foto('rocha-arm.jpg') };
  // (02/01/2027) o chão da cidade: o concreto sujo e empoeirado do Poly Haven ("Dirty Concrete", CC0), em manchas, como a foto de referência
  const cidadeCor = foto('chao-cidade-cor.jpg', true), cidadeArm = foto('chao-cidade-arm.jpg');
  const mat = new THREE.MeshStandardMaterial({ ...t, roughness: 1, normalScale: new THREE.Vector2(1.4, 1.4) });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.cidadeCor = { value: cidadeCor }; sh.uniforms.cidadeArm = { value: cidadeArm };
    sh.uniforms.rochaCor = { value: rocha.cor }; sh.uniforms.rochaRelevo = { value: rocha.relevo }; sh.uniforms.rochaArm = { value: rocha.arm };
    sh.vertexShader = 'varying vec3 vPosMundo; varying vec3 vNorMundo;\n' + sh.vertexShader
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vPosMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vNorMundo = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = `varying vec3 vPosMundo; varying vec3 vNorMundo;
      uniform sampler2D rochaCor, rochaRelevo, rochaArm, cidadeCor, cidadeArm;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += rn(p) * a; p *= 2.03; a *= 0.5; } return s; }
      // a rocha vista dos 3 lados (triplanar): nas encostas a foto não estica
      vec3 pesos(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
      vec4 tri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }
      // quanto deste ponto é rocha: encosta íngreme e lugar alto (com manchas, para a borda não ficar reta)
      float quantoRocha() {
        vec3 n = normalize(vNorMundo);
        float manchas = fbm(vPosMundo.xz * 0.02) - 0.5;
        float ingreme = smoothstep(0.9, 0.72, n.y + manchas * 0.12);
        float alto = smoothstep(45.0, 90.0, vPosMundo.y + manchas * 30.0);
        return clamp(max(ingreme, alto * 0.85), 0.0, 1.0);
      }
      ` + sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
        float grande = fbm(vPosMundo.xz * 0.018);
        float medio = fbm(vPosMundo.xz * 0.09 + 7.0);
        diffuseColor.rgb *= mix(0.78, 1.18, grande) * mix(0.9, 1.08, medio);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.95, 0.9), smoothstep(0.55, 0.7, medio));
        float kRocha = quantoRocha();
        // o concreto da cidade: no plano do vale (até uns 300 m do meio), em manchas grandes, com a areia nas beiradas
        float kCidade = (1.0 - smoothstep(270.0, 320.0, length(vPosMundo.xz))) * smoothstep(0.16, 0.3, fbm(vPosMundo.xz * 0.035 + 3.0)) * (1.0 - kRocha); // (02/01/2027: a cidade quase toda de concreto e asfalto, como a foto de referência)
        vec2 pC = vPosMundo.xz / 4.0;
        vec3 corCidade = texture2D(cidadeCor, pC).rgb * vec3(1.02, 1.0, 0.96) * mix(0.9, 1.08, medio);
        diffuseColor.rgb = mix(diffuseColor.rgb, corCidade, kCidade * 0.92);
        // a praia: areia clara perto do mar (molhada e mais escura na beira da água, com a espuma branca)
        float rMar = length(vPosMundo.xz);
        float kPraia = smoothstep(560.0, 700.0, rMar) * (1.0 - smoothstep(5.0, 16.0, vPosMundo.y));
        kRocha *= 1.0 - kPraia;
        vec3 wR = pesos(normalize(vNorMundo)), pR = vPosMundo / 14.0; // uma repetição da rocha a cada 14 m
        // a rocha ganha um tom mais acinzentado (a foto é bem laranja) e muda devagar de cor
        vec3 corRocha = tri(rochaCor, pR, wR).rgb * vec3(0.86, 0.8, 0.76) * mix(0.8, 1.15, grande);
        diffuseColor.rgb = mix(diffuseColor.rgb, corRocha, kRocha);
        vec3 areia = vec3(0.86, 0.77, 0.58) * mix(0.88, 1.08, medio);
        float molhada = kPraia * (1.0 - smoothstep(0.05, 1.0, vPosMundo.y));
        areia = mix(areia, areia * vec3(0.62, 0.6, 0.58), molhada);
        diffuseColor.rgb = mix(diffuseColor.rgb, areia, kPraia);
        float espuma = kPraia * smoothstep(-0.25, 0.0, vPosMundo.y) * (1.0 - smoothstep(0.0, 0.3, vPosMundo.y)) * smoothstep(0.35, 0.6, fbm(vPosMundo.xz * 0.6));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.95), espuma);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, tri(rochaArm, pR, wR).g, kRocha);
        roughnessFactor = mix(roughnessFactor, texture2D(cidadeArm, vPosMundo.xz / 4.0).g, kCidade);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (kRocha > 0.01) {
          // o relevo da rocha (whiteout dos 3 lados), levado para a câmera
          vec3 nw = normalize(vNorMundo);
          vec3 tx = texture2D(rochaRelevo, pR.zy).xyz * 2.0 - 1.0, ty = texture2D(rochaRelevo, pR.xz).xyz * 2.0 - 1.0, tz = texture2D(rochaRelevo, pR.xy).xyz * 2.0 - 1.0;
          tx = vec3(tx.xy * 1.3 + nw.zy, abs(tx.z) * nw.x); ty = vec3(ty.xy * 1.3 + nw.xz, abs(ty.z) * nw.y); tz = vec3(tz.xy * 1.3 + nw.xy, abs(tz.z) * nw.z);
          vec3 nr = normalize(tx.zyx * wR.x + ty.xzy * wR.y + tz.xyz * wR.z);
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(nr, 0.0)).xyz), kRocha));
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        { float ao = mix(1.0, tri(rochaArm, pR, wR).r, kRocha); reflectedLight.indirectDiffuse *= ao; }
        {
          vec2 uvL = vec2((vPosMundo.x + 300.0) / 600.0, 1.0 - (vPosMundo.z + 300.0) / 600.0);
          float pesoL = chaoLuzPeso * (1.0 - smoothstep(250.0, 295.0, max(abs(vPosMundo.x), abs(vPosMundo.z))));
          vec3 lz = texture2D(chaoLuz, clamp(uvL, 0.0, 1.0)).rgb; lz = lz * lz * 3.0;
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, diffuseColor.rgb * lz * chaoLuzForca, pesoL);
        }`);
    sh.uniforms.chaoLuz = LUZ_CHAO.mapa; sh.uniforms.chaoLuzPeso = LUZ_CHAO.peso; sh.uniforms.chaoLuzForca = LUZ_CHAO.forca;
    sh.fragmentShader = 'uniform sampler2D chaoLuz; uniform float chaoLuzPeso; uniform float chaoLuzForca;\n' + sh.fragmentShader;
  };
  mat.customProgramCacheKey = () => 'chao-montanhas';
  const chao = new THREE.Mesh(geo, mat);
  chao.name = 'chao';
  chao.receiveShadow = true; chao.castShadow = true; // as montanhas e as colinas fazem sombra
  cena.add(chao);

  // ---- a altura do chão num ponto: a mesma conta dos triângulos da grade
  function alturaBase(x, z) {
    const gx = (x + TAM / 2) / CEL, gz = (z + TAM / 2) / CEL;
    const i = Math.floor(gx), j = Math.floor(gz);
    if (i < 0 || j < 0 || i >= N || j >= N) return alturaIdeal(x, z);
    const fx = gx - i, fz = gz - j;
    const a = alt[j * L + i], b = alt[j * L + i + 1], c = alt[(j + 1) * L + i], d = alt[(j + 1) * L + i + 1];
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;       // triângulo a, c, b
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);            // triângulo c, d, b
  }
  // a inclinação do chão (para escorregar morro abaixo): quanto sobe por metro em x e em z
  function inclinacao(x, z) {
    const e = 0.5;
    return { gx: (altura(x + e, z) - altura(x - e, z)) / (2 * e), gz: (altura(x, z + e) - altura(x, z - e)) / (2 * e) };
  }
  // ---- o relevo da cidade (28/12/2026): o chão do meio deixa de ser plano. Uma grade fina (a cada 1,25 m), com
  // o mesmo material, entra no lugar da grade grande do meio, com a altura que a função "relevo" der em cada ponto
  // (os montes de areia e de entulho). A altura do jogo lê a mesma grade, então os pés pisam onde a gente vê.
  const RC = 2.0; // (2 m desde que a cidade enche o vale: a grade fina cobre bem mais chão)
  let relevo = null; // { n, meia, h }
  function alturaRelevo(x, z) {
    const gx = (x + relevo.meia) / RC, gz = (z + relevo.meia) / RC;
    const i = Math.floor(gx), j = Math.floor(gz), n = relevo.n, L2 = n + 1, h = relevo.h;
    if (i < 0 || j < 0 || i >= n || j >= n) return 0;
    const fx = gx - i, fz = gz - j;
    const a = h[j * L2 + i], b = h[j * L2 + i + 1], c = h[(j + 1) * L2 + i], d = h[(j + 1) * L2 + i + 1];
    if (fx + fz <= 1) return a + (b - a) * fx + (c - a) * fz;
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }
  function altura(x, z) {
    const b = alturaBase(x, z);
    return relevo && x * x + z * z < relevo.r2 ? b + alturaRelevo(x, z) : b;
  }
  function definirRelevo(fn, raio) {
    const n = Math.ceil(raio * 2 / RC), meia = n * RC / 2, L2 = n + 1;
    const h = new Float32Array(L2 * L2), pos = new Float32Array(L2 * L2 * 3), uv2 = new Float32Array(L2 * L2 * 2);
    for (let j = 0; j < L2; j++) for (let i = 0; i < L2; i++) {
      const x = -meia + i * RC, z = -meia + j * RC, k = j * L2 + i;
      const v = Math.hypot(x, z) < raio - 2 ? fn(x, z) : 0;
      // na borda, a grade fina fica 1 cm acima da grande (as duas se cruzam ali e piscariam)
      const borda = Math.hypot(x, z) > raio - 22 ? 0.012 : 0;
      h[k] = v; pos.set([x, alturaBase(x, z) + v + borda, z], k * 3); uv2.set([x / 7.5, z / 7.5], k * 2);
    }
    const ind = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const cx = -meia + (i + 0.5) * RC, cz = -meia + (j + 0.5) * RC;
      if (Math.hypot(cx, cz) > raio) continue;
      const a = j * L2 + i, b = a + 1, c = a + L2, d = c + 1;
      ind.push(a, c, b, c, d, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv2, 2));
    g.setIndex(ind); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = 'chao-cidade';
    m.receiveShadow = true; m.castShadow = true; cena.add(m);
    // tira da grade grande os quadradinhos que ficam inteiros dentro da grade fina
    const velho = geo.getIndex().array, novo = [];
    for (let q = 0; q < velho.length; q += 6) {
      const pa = velho[q], pd = velho[q + 4];
      const dentro = [pa, pd].every((k) => Math.hypot(pos0(k, 0), pos0(k, 2)) < raio - 1.5);
      if (!dentro) for (let t = 0; t < 6; t++) novo.push(velho[q + t]);
    }
    geo.setIndex(novo);
    relevo = { n, meia, h, r2: (raio - 2) * (raio - 2) };
    return m;
  }
  const pos0 = (k, eixo) => geo.getAttribute('position').array[k * 3 + eixo];
  // ---- o mar: um anel de água em y = 0 em volta de tudo, com o mapa de normais das ondas andando
  const ondas = mapaNormaisAgua();
  ondas.repeat.set(900, 900);
  const matMar = new THREE.MeshStandardMaterial({ color: 0x1a5670, roughness: 0.07, metalness: 0.05, transparent: true, opacity: 0.9, normalMap: ondas, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 1.2 });
  const mar = new THREE.Mesh(new THREE.RingGeometry(MAR.descida, 9000, 160, 12).rotateX(-Math.PI / 2), matMar);
  mar.name = 'mar'; mar.receiveShadow = true; mar.renderOrder = 1;
  cena.add(mar);
  function atualizarMar(t) { ondas.offset.set(t * 0.004, t * 0.0025); }
  return { chao, altura, inclinacao, definirRelevo, mar, atualizarMar };
}
