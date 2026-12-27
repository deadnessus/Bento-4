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
export function materialPBR(nome, { cor = 0xffffff, metros = 2, metal = false, relevo = 1, local = false, aspereza = 1, verniz = 0, ...extra } = {}) {
  const base = 'texturas/' + nome;
  const arm = imagem(base + '-arm.jpg', false);
  // com verniz, o material ganha a camada de verniz (clearcoat) por cima da foto
  const Classe = verniz > 0 ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  const vern = verniz > 0 ? { clearcoat: verniz, clearcoatRoughness: 0.08 } : {};
  const mat = new Classe({
    ...vern, color: cor, map: imagem(base + '-cor.jpg', true), normalMap: imagem(base + '-relevo.jpg', false),
    roughnessMap: arm, roughness: aspereza, metalnessMap: metal ? arm : null, metalness: metal ? 1 : 0,
    normalScale: new THREE.Vector2(relevo, relevo), ...extra,
  });
  mat.name = 'pbr-' + nome;
  if (local) mat.defines = { TP_LOCAL: '' };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tpEscala = { value: 1 / metros };
    sh.uniforms.tpAO = { value: 1 };
    sh.vertexShader = 'varying vec3 vPosMundo;\nvarying vec3 vNorMundo;\nvarying vec3 tpEixoX; varying vec3 tpEixoY; varying vec3 tpEixoZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + VERTICE);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>' + FUNCOES)
      .replace('#include <map_fragment>', 'diffuseColor *= tpAmostra(map);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * tpAmostra(roughnessMap).g;')
      // oclusão ambiental da própria foto (o canal vermelho do mapa "arm"): as frestas e os cantos recebem menos luz do céu
      .replace('#include <aomap_fragment>', '{ float ambientOcclusion = (tpAmostra(roughnessMap).r - 1.0) * tpAO + 1.0;\n reflectedLight.indirectDiffuse *= ambientOcclusion;\n reflectedLight.indirectSpecular *= mix(1.0, ambientOcclusion, 0.6); }')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness;\n#ifdef USE_METALNESSMAP\n metalnessFactor *= tpAmostra(metalnessMap).b;\n#endif')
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
        #ifdef TP_LOCAL
          normal = normalize(tpEixoX * nm.x + tpEixoY * nm.y + tpEixoZ * nm.z);
        #else
          normal = normalize((viewMatrix * vec4(nm, 0.0)).xyz);
        #endif
      }`);
  };
  mat.customProgramCacheKey = () => 'triplanar' + (local ? '-local' : '');
  return mat;
}
