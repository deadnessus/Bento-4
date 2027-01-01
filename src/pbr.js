// Materiais PBR de verdade (cor, relevo e aspereza/metal) para tudo que era só cor lisa.
// As imagens são do Poly Haven (CC0), em texturas/<nome>-cor.jpg, -relevo.jpg e -arm.jpg (512):
//   concreto, piso, madeira, tabuas, metal, ferrugem, metal-pintado, terra, lama, tecido e reboco.
// A imagem é posta pela posição no mundo, vista de 3 lados (x, y e z) e misturada pela direção da
// superfície ("triplanar"). Assim ela não estica em peças de tamanhos diferentes, não precisa de
// coordenadas de textura e funciona igual nas cópias instanciadas. Cada imagem é carregada uma vez só.
import * as THREE from 'three';

const carregador = new THREE.TextureLoader();
const cache = new Map();
function imagem(arquivo, cor) {
  if (!cache.has(arquivo)) {
    const t = carregador.load(arquivo);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (cor) t.colorSpace = THREE.SRGBColorSpace;
    cache.set(arquivo, t);
  }
  return cache.get(arquivo);
}

const VERTICE = `
  vec4 tpP = vec4(transformed, 1.0);
  vec3 tpN = objectNormal;
  #ifdef USE_INSTANCING
    tpP = instanceMatrix * tpP;
    tpN = mat3(instanceMatrix) * tpN;
  #endif
  #ifdef TP_LOCAL
    vPosMundo = tpP.xyz; vNorMundo = normalize(tpN);   // presa à peça: anda e gira junto com ela
    mat3 tpM = normalMatrix;
    #ifdef USE_INSTANCING
      tpM = normalMatrix * mat3(instanceMatrix);
    #endif
    tpEixoX = tpM * vec3(1.0, 0.0, 0.0); tpEixoY = tpM * vec3(0.0, 1.0, 0.0); tpEixoZ = tpM * vec3(0.0, 0.0, 1.0);
  #else
    vPosMundo = (modelMatrix * tpP).xyz;
    vNorMundo = normalize(mat3(modelMatrix) * tpN);
  #endif`;

const FUNCOES = `
  varying vec3 vPosMundo;
  varying vec3 vNorMundo;
  varying vec3 tpEixoX; varying vec3 tpEixoY; varying vec3 tpEixoZ;
  uniform float tpEscala;
  uniform float tpAO;
  uniform float dgDesgaste;
  uniform float dgMetal;
  vec3 tpNormalMundo() {
    #ifdef FLAT_SHADED
      vec3 n = normalize(cross(dFdx(vPosMundo), dFdy(vPosMundo)));
    #else
      vec3 n = normalize(vNorMundo) * (gl_FrontFacing ? 1.0 : -1.0);
    #endif
    return n;
  }
  vec3 tpPesos(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
  vec3 tpSinal(vec3 n) { return vec3(n.x < 0.0 ? -1.0 : 1.0, n.y < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0); }
  // ---- desgaste feito pelo código (01/01/2027, "estilo Call of Duty"): ruído 3D pela posição no mundo, para cada
  // pedaço de parede, chão ou chapa ter manchas, poeira, riscos e partes mais lisas e mais ásperas diferentes
  float dgHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dgRuido(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dgHash(i), dgHash(i + vec3(1,0,0)), f.x), mix(dgHash(i + vec3(0,1,0)), dgHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dgHash(i + vec3(0,0,1)), dgHash(i + vec3(1,0,1)), f.x), mix(dgHash(i + vec3(0,1,1)), dgHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float dgFbm(vec3 p) { return dgRuido(p) * 0.55 + dgRuido(p * 2.3 + 7.1) * 0.3 + dgRuido(p * 5.1 + 3.7) * 0.15; }
  // riscos: linhas finas e compridas em várias direções
  float dgRiscos(vec3 p) {
    float r = 0.0;
    for (int k = 0; k < 3; k++) {
      vec3 q = p * (6.0 + float(k) * 3.0);
      float a = float(k) * 2.1;
      float linha = abs(fract(q.x * cos(a) + q.z * sin(a) + q.y * 0.7 + dgRuido(q * 0.15) * 3.0) - 0.5);
      r = max(r, smoothstep(0.02, 0.0, linha) * step(0.72, dgRuido(q * 0.35 + float(k) * 11.0)));
    }
    return r;
  }
  vec4 tpAmostra(sampler2D t) {
    vec3 n = tpNormalMundo(), w = tpPesos(n), p = vPosMundo * tpEscala, sg = tpSinal(n);
    return texture2D(t, vec2(p.z * sg.x, p.y)) * w.x + texture2D(t, vec2(p.x * sg.y, p.z)) * w.y + texture2D(t, vec2(-p.x * sg.z, p.y)) * w.z;
  }`;

/**
 * Um material PBR com uma das texturas do jogo.
 * @param {string} nome  concreto, piso, madeira, tabuas, metal, ferrugem, metal-pintado, terra, lama, tecido ou reboco
 * @param {object} op    cor (tom por cima da foto), metros (tamanho de uma repetição), metal (usa o mapa de metal),
 *                       relevo (força do relevo), local (a foto presa à peça, para o que anda ou gira),
 *                       aspereza, verniz (0 a 1: uma camada brilhante e transparente por cima, como madeira
 *                       envernizada) e qualquer outra opção do MeshStandardMaterial
 */
export function materialPBR(nome, { cor = 0xffffff, metros = 2, metal = false, relevo = 1, local = false, aspereza = 1, verniz = 0, desgaste = 1, imagens = null, ...extra } = {}) {
  // (01/01/2027) imagens: { map, normalMap, roughnessMap } desenhadas pelo jogo (texturasCanvas.js), no lugar das fotos
  const base = 'texturas/' + nome;
  const arm = imagens ? imagens.roughnessMap : imagem(base + '-arm.jpg', false);
  // com verniz, o material ganha a camada de verniz (clearcoat) por cima da foto
  const Classe = verniz > 0 ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const vern = verniz > 0 ? { clearcoat: verniz, clearcoatRoughness: 0.08 } : {};
  const mat = new Classe({
    ...vern, color: cor, map: imagens ? imagens.map : imagem(base + '-cor.jpg', true), normalMap: imagens ? imagens.normalMap : imagem(base + '-relevo.jpg', false),
    roughnessMap: arm, roughness: aspereza, metalnessMap: metal ? arm : null, metalness: metal ? 1 : 0,
    normalScale: new THREE.Vector2(relevo, relevo), ...extra,
  });
  mat.name = 'pbr-' + nome;
  if (local) mat.defines = { TP_LOCAL: '' };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tpEscala = { value: 1 / metros };
    sh.uniforms.tpAO = { value: 1 };
    sh.uniforms.dgDesgaste = { value: desgaste };
    sh.uniforms.dgMetal = { value: metal ? 1 : 0 };
    sh.vertexShader = 'varying vec3 vPosMundo;\nvarying vec3 vNorMundo;\nvarying vec3 tpEixoX; varying vec3 tpEixoY; varying vec3 tpEixoZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VERTICE);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + FUNCOES)
      .replace('#include <map_fragment>', `diffuseColor *= tpAmostra(map);
        {
          vec3 dgN = tpNormalMundo();
          float dgM = dgFbm(vPosMundo * 0.35);
          diffuseColor.rgb *= mix(0.82, 1.1, dgM);                                   // manchas de sujeira e de sol
          float poeira = smoothstep(0.35, 0.9, dgN.y) * smoothstep(0.35, 0.75, dgFbm(vPosMundo * 0.8 + 3.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.55, 0.45), poeira * 0.45 * dgDesgaste); // a poeira que assenta em cima
        }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * tpAmostra(roughnessMap).g;
        {
          vec3 dgN = tpNormalMundo();
          roughnessFactor *= mix(0.7, 1.3, dgFbm(vPosMundo * 1.3 + 11.0)) * 1.0;     // reflexo irregular (partes gastas e sujas)
          roughnessFactor = mix(roughnessFactor, 0.95, smoothstep(0.35, 0.9, dgN.y) * 0.35 * dgDesgaste); // a poeira em cima é fosca
          float risco = dgRiscos(vPosMundo) * dgDesgaste;
          roughnessFactor = mix(roughnessFactor, 0.18, risco * 0.75);                   // os riscos brilham
          // os cantos gastos: onde a superfície faz curva (a direção muda depressa), o metal fica polido
          float canto = clamp(length(fwidth(dgN)) * 6.0, 0.0, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.15, canto * 0.6 * dgDesgaste * dgMetal);
          roughnessFactor = clamp(roughnessFactor, 0.04, 1.0);
        }`)
      // oclusão ambiental da própria foto (o canal vermelho do mapa "arm"): as frestas e os cantos recebem menos luz do céu
      .replace('#include <aomap_fragment>', '{ float ambientOcclusion = (tpAmostra(roughnessMap).r - 1.0) * tpAO + 1.0;\n reflectedLight.indirectDiffuse *= ambientOcclusion;\n reflectedLight.indirectSpecular *= mix(1.0, ambientOcclusion, 0.6); }')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness;\n#ifdef USE_METALNESSMAP\n metalnessFactor *= tpAmostra(metalnessMap).b;\n metalnessFactor = max(metalnessFactor, dgRiscos(vPosMundo) * dgDesgaste * 0.9);\n metalnessFactor = max(metalnessFactor, clamp(length(fwidth(tpNormalMundo())) * 6.0, 0.0, 1.0) * 0.8 * dgDesgaste);\n#endif')
      .replace('#include <normal_fragment_maps>', `{
        // relevo visto dos 3 lados, juntado do jeito "whiteout" e levado para a câmera
        vec3 n = tpNormalMundo(), w = tpPesos(n), p = vPosMundo * tpEscala, sg = tpSinal(n);
        vec3 tx = texture2D(normalMap, vec2(p.z * sg.x, p.y)).xyz * 2.0 - 1.0;
        vec3 ty = texture2D(normalMap, vec2(p.x * sg.y, p.z)).xyz * 2.0 - 1.0;
        vec3 tz = texture2D(normalMap, vec2(-p.x * sg.z, p.y)).xyz * 2.0 - 1.0;
        tx.xy *= normalScale; ty.xy *= normalScale; tz.xy *= normalScale;
        // o relevo segue o mesmo lado da foto
        tx.x *= sg.x; ty.x *= sg.y; tz.x *= -sg.z;
        tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x);  // whiteout: o relevo somado à direção da superfície
        ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y);
        tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
        vec3 nm = normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z);
        // relevo feito pelo código: amassados leves, grãos e os sulcos dos riscos (a inclinação do ruído)
        {
          vec3 q = vPosMundo * 2.2; float e = 0.08;
          float h0 = dgFbm(q) + dgRiscos(vPosMundo) * -0.4;
          vec3 g = vec3(dgFbm(q + vec3(e, 0.0, 0.0)), dgFbm(q + vec3(0.0, e, 0.0)), dgFbm(q + vec3(0.0, 0.0, e))) - h0;
          g -= dot(g, nm) * nm;
          nm = normalize(nm - g * 0.9 * dgDesgaste);
        }
        #ifdef TP_LOCAL
          normal = normalize(tpEixoX * nm.x + tpEixoY * nm.y + tpEixoZ * nm.z);
        #else
          normal = normalize((viewMatrix * vec4(nm, 0.0)).xyz);
        #endif
      }`);
  };
  mat.customProgramCacheKey = () => 'triplanar-desgaste' + (local ? '-local' : '');
  return mat;
}


// ---- desgaste para os outros materiais (01/01/2027): armas, carros e peças de metal que vêm prontas dos
// modelos. As mesmas manchas, poeira em cima, riscos que brilham e cantos polidos dos materiais PBR, pela posição
// da peça (presos a ela: andam junto com a arma e com o carro)
const DG = `
  varying vec3 vDgPos; varying vec3 vDgNor;
  uniform float dgForca; uniform float dgMetalico;
  float dgHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dgRuido(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dgHash(i), dgHash(i + vec3(1,0,0)), f.x), mix(dgHash(i + vec3(0,1,0)), dgHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dgHash(i + vec3(0,0,1)), dgHash(i + vec3(1,0,1)), f.x), mix(dgHash(i + vec3(0,1,1)), dgHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float dgFbm(vec3 p) { return dgRuido(p) * 0.55 + dgRuido(p * 2.3 + 7.1) * 0.3 + dgRuido(p * 5.1 + 3.7) * 0.15; }
  float dgRiscos(vec3 p) {
    float r = 0.0;
    for (int k = 0; k < 3; k++) {
      vec3 q = p * (6.0 + float(k) * 3.0); float a = float(k) * 2.1;
      float linha = abs(fract(q.x * cos(a) + q.z * sin(a) + q.y * 0.7 + dgRuido(q * 0.15) * 3.0) - 0.5);
      r = max(r, smoothstep(0.02, 0.0, linha) * step(0.72, dgRuido(q * 0.35 + float(k) * 11.0)));
    }
    return r;
  }`;
/** Põe o desgaste num material pronto. escala: o tamanho das manchas (maior = manchas menores, para peças pequenas). */
export function desgastar(mat, { forca = 1, metalico = true, escala = 1 } = {}) {
  if (!mat || mat.userData.desgastado || !mat.isMeshStandardMaterial) return mat;
  mat.userData.desgastado = true;
  const antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (antes) antes(sh, r);
    sh.uniforms.dgForca = { value: forca }; sh.uniforms.dgMetalico = { value: metalico ? 1 : 0 };
    sh.vertexShader = 'varying vec3 vDgPos; varying vec3 vDgNor;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vDgPos = transformed * ${escala.toFixed(3)}; vDgNor = objectNormal;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + DG)
      .replace('#include <map_fragment>', `#include <map_fragment>
        diffuseColor.rgb *= mix(0.8, 1.08, dgFbm(vDgPos * 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.5, 0.42), smoothstep(0.4, 0.95, normalize(vDgNor).y) * smoothstep(0.4, 0.8, dgFbm(vDgPos * 5.0 + 3.0)) * 0.35 * dgForca);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        {
          roughnessFactor *= mix(0.65, 1.35, dgFbm(vDgPos * 7.0 + 11.0));
          float risco = dgRiscos(vDgPos * 2.5) * dgForca;
          roughnessFactor = mix(roughnessFactor, 0.12, risco * 0.8);
          float canto = clamp(length(fwidth(normalize(vDgNor))) * 5.0, 0.0, 1.0) * dgForca;
          roughnessFactor = mix(roughnessFactor, 0.1, canto * 0.7 * dgMetalico);
          roughnessFactor = clamp(roughnessFactor, 0.04, 1.0);
        }`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = max(metalnessFactor, max(dgRiscos(vDgPos * 2.5), clamp(length(fwidth(normalize(vDgNor))) * 5.0, 0.0, 1.0)) * 0.85 * dgForca * dgMetalico);`);
  };
  const chave = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => chave() + '|desgaste' + escala;
  mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, 1.3); // (reflete mais o céu: os reflexos especulares do metal)
  mat.needsUpdate = true;
  return mat;
}
