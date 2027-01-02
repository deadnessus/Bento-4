// A luz calculada no Blender para as casas da cidade (02/01/2027, pedido do dono: o gráfico como as fotos do
// Poly Haven). O Blender calcula a luz que rebate (do chão, das paredes vizinhas e do céu) em cada parede, com o
// sol parado no fim de tarde, e grava numa imagem por bloco de casas (texturas/luz/bloco-<n>.jpg). O jogo usa
// essa luz no lugar da luz ambiente simples.
//
// Para cada pedaço de parede ter o seu lugar na imagem, os dois lados (o jogo e a ferramenta que manda as casas
// para o Blender) montam o mesmo "mapa": cada triângulo, ou cada par de triângulos que forma um retângulo, vira
// um retângulo na imagem, arrumados em prateleiras. Como a conta é sempre a mesma, a imagem serve para as casas
// que o jogo monta. Se as casas mudarem no código, o número de vértices muda e o jogo deixa de usar a luz
// calculada até ela ser calculada de novo (ferramentas/blender/assar-luz.py).
import * as THREE from 'three';

export const TAM_LUZ = 1024; // tamanho da imagem de luz de cada bloco (px)
const FOLGA = 1;             // pixels vazios em volta de cada retângulo (para a luz não vazar de um para o outro)

// as partes de um bloco: uma lista de geometrias (sem índice, cada 3 vértices um triângulo), na ordem em que estão no bloco
export function mapaDeLuz(geos) {
  const pedacos = []; // { g: nº da geometria, t0: 1º triângulo, n: 1 ou 2, u, v, w, h, minU, minV }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), N = new THREE.Vector3(), N2 = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const lerTri = (pos, t, a, b, c) => { a.fromBufferAttribute(pos, t * 3); b.fromBufferAttribute(pos, t * 3 + 1); c.fromBufferAttribute(pos, t * 3 + 2); };
  const normalTri = (a, b, c, n) => n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
  const mesmo = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) + Math.abs(p.z - q.z) < 1e-4;
  geos.forEach((geo, gi) => {
    const pos = geo.getAttribute('position'), nt = pos.count / 3;
    for (let t = 0; t < nt; t++) {
      lerTri(pos, t, A, B, C); normalTri(A, B, C, N);
      let n = 1;
      if (t + 1 < nt) {
        const P = [A.clone(), B.clone(), C.clone()];
        lerTri(pos, t + 1, B, C, D); normalTri(B, C, D, N2);
        let comuns = 0; for (const q of [B, C, D]) if (P.some((p) => mesmo(p, q))) comuns++;
        if (comuns === 2 && N.dot(N2) > 0.999) n = 2;
        lerTri(pos, t, A, B, C);
      }
      // o plano mais perto da direção da parede
      const ax = Math.abs(N.x), ay = Math.abs(N.y), az = Math.abs(N.z);
      const eixo = ay >= ax && ay >= az ? 'y' : ax >= az ? 'x' : 'z';
      let minU = Infinity, minV = Infinity, maxU = -Infinity, maxV = -Infinity;
      for (let k = t * 3; k < (t + n) * 3; k++) {
        const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
        const u = eixo === 'x' ? z : x, v = eixo === 'y' ? z : y;
        minU = Math.min(minU, u); maxU = Math.max(maxU, u); minV = Math.min(minV, v); maxV = Math.max(maxV, v);
      }
      pedacos.push({ g: gi, t0: t, n, eixo, minU, minV, w: maxU - minU, h: maxV - minV });
      t += n - 1;
    }
  });
  // a escala (pixels por metro) que faz tudo caber, arrumado em prateleiras
  let area = 0; for (const p of pedacos) area += p.w * p.h;
  let esc = Math.sqrt((TAM_LUZ * TAM_LUZ * 0.7) / Math.max(area, 1e-6));
  const ordem = pedacos.map((p, i) => i).sort((i, j) => (pedacos[j].h - pedacos[i].h) || (i - j));
  for (let tentativa = 0; tentativa < 40; tentativa++) {
    let x = 0, y = 0, alturaLinha = 0, coube = true;
    for (const i of ordem) {
      const p = pedacos[i];
      const pw = Math.max(1, Math.ceil(p.w * esc)) + FOLGA * 2, ph = Math.max(1, Math.ceil(p.h * esc)) + FOLGA * 2;
      if (x + pw > TAM_LUZ) { x = 0; y += alturaLinha; alturaLinha = 0; }
      if (y + ph > TAM_LUZ) { coube = false; break; }
      p.px = x + FOLGA; p.py = y + FOLGA; p.pw = pw - FOLGA * 2; p.ph = ph - FOLGA * 2;
      x += pw; alturaLinha = Math.max(alturaLinha, ph);
    }
    if (coube) break;
    esc *= 0.92;
  }
  // as coordenadas de cada vértice na imagem
  const uvs = geos.map((geo) => new Float32Array(geo.getAttribute('position').count * 2));
  for (const p of pedacos) {
    const pos = geos[p.g].getAttribute('position'), uv = uvs[p.g];
    const su = p.w > 1e-6 ? p.pw / p.w : 0, sv = p.h > 1e-6 ? p.ph / p.h : 0;
    for (let k = p.t0 * 3; k < (p.t0 + p.n) * 3; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const u = p.eixo === 'x' ? z : x, v = p.eixo === 'y' ? z : y;
      uv[k * 2] = (p.px + (u - p.minU) * su) / TAM_LUZ;
      uv[k * 2 + 1] = (p.py + (v - p.minV) * sv) / TAM_LUZ;
    }
  }
  return { uvs, escala: esc, pedacos: pedacos.length };
}

// ---- no jogo: carrega as imagens e liga a luz calculada em cada bloco de casas
export const LUZ = { forca: 1.0, mistura: 1.0 }; // força da luz calculada; mistura 1 = só a luz calculada, 0 = a luz ambiente de antes
const uniLuz = { luzForca: { value: LUZ.forca }, luzMistura: { value: LUZ.mistura } };
export function ajustarLuz() { uniLuz.luzForca.value = LUZ.forca; uniLuz.luzMistura.value = LUZ.mistura; }

const CODIGO_LUZ = `
  #ifdef LUZ_ASSADA
  {
    vec3 luzA = texture2D(luzMapa, vUvLuz).rgb; luzA = luzA * luzA * LUZ_ESCALA;
    vec3 calc = diffuseColor.rgb * luzA * luzForca * LUZ_AO;
    reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, calc, luzMistura);
    reflectedLight.indirectSpecular *= mix(1.0, clamp(dot(luzA, vec3(0.333)) * 2.5, 0.15, 1.0), luzMistura);
  }
  #endif
`;

export function ligarLuzAssada(blocos, pasta = 'texturas/luz/') {
  // (na página do Claude, que não serve arquivos de dados, a lista vem num arquivo .js: texturas/luz/blocos-json.js)
  const lerInfo = () => fetch(pasta + 'blocos.json').then((r) => (r.ok ? r.json() : Promise.reject()))
    .catch(() => import('../texturas/luz/blocos-json.js').then((m) => m.default).catch(() => null));
  return lerInfo().then((info) => {
    if (!info) return 0;
    const carregador = new THREE.TextureLoader(); let ligados = 0;
    blocos.forEach((b, i) => {
      const ms = []; b.g.traverse((m) => { if (m.isMesh) ms.push(m); });
      const conta = info.blocos[i];
      if (!conta || conta.length !== ms.length || conta.some((v, k) => v !== ms[k].geometry.getAttribute('position').count)) return; // as casas mudaram: sem luz calculada
      const { uvs } = mapaDeLuz(ms.map((m) => m.geometry));
      const tex = carregador.load(pasta + 'bloco-' + i + '.jpg');
      tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
      ms.forEach((m, k) => {
        m.geometry.setAttribute('uvLuz', new THREE.BufferAttribute(uvs[k], 2));
        const mt = m.material.clone(), antes = m.material.onBeforeCompile, chaveAntes = m.material.customProgramCacheKey;
        mt.defines = { ...(mt.defines || {}), LUZ_ASSADA: '', LUZ_ESCALA: info.escala.toFixed(3), LUZ_AO: 'ambientOcclusion' };
        mt.onBeforeCompile = (sh, r) => {
          if (antes) antes.call(mt, sh, r);
          sh.uniforms.luzMapa = { value: tex }; sh.uniforms.luzForca = uniLuz.luzForca; sh.uniforms.luzMistura = uniLuz.luzMistura;
          sh.vertexShader = 'attribute vec2 uvLuz;\nvarying vec2 vUvLuz;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvLuz = uvLuz;');
          sh.fragmentShader = 'uniform sampler2D luzMapa; uniform float luzForca; uniform float luzMistura;\nvarying vec2 vUvLuz;\n' + sh.fragmentShader;
          const marca = 'reflectedLight.indirectDiffuse *= ambientOcclusion;';
          if (sh.fragmentShader.includes(marca)) sh.fragmentShader = sh.fragmentShader.replace(marca, marca + CODIGO_LUZ);
          else sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n#define ambientOcclusion 1.0\n' + CODIGO_LUZ + '\n#undef ambientOcclusion');
        };
        mt.customProgramCacheKey = () => (chaveAntes ? chaveAntes.call(mt) : '') + '-luz-assada';
        m.material = mt;
      });
      ligados++;
    });
    return ligados;
  }).catch(() => 0);
}

// a luz do chão da cidade (uma imagem vista de cima, 600 x 600 m): vai para o material do chão (src/mundo.js, LUZ_CHAO)
export function ligarLuzChao(LUZ_CHAO, pasta = 'texturas/luz/') {
  new THREE.TextureLoader().load(pasta + 'chao.jpg', (tex) => {
    tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    LUZ_CHAO.mapa.value = tex; LUZ_CHAO.peso.value = 1;
  }, undefined, () => {});
}
