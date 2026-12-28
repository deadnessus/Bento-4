// Prédio de 5 andares em ruínas, no estilo das cidades destruídas dos jogos de pós-guerra (feito para este jogo).
// - Fachada de tijolo vermelho envelhecido, reboco caindo por dentro, concreto rachado nos pisos e tetos e pilhas
//   de entulho: texturas fotografadas do Poly Haven (CC0), em modelos/predio/.
// - A parte de cima do lado direito desabou: as paredes terminam em degraus quebrados, os andares de cima acabam
//   numa beirada irregular com ferros tortos para fora, e o que caiu virou um monte de entulho do lado de fora.
// - Por dentro: escada de concreto em zigue-zague do térreo até o 4º piso (3º andar), buracos onde a laje caiu
//   (com o entulho embaixo), paredes quebradas, móveis tombados e coisas espalhadas por todo lado (modelos do
//   Poly Haven em modelos/predio/entulho.glb).
// As balas param nas paredes; o jogador e as granadas batem nelas (caixas sólidas, como o resto do jogo).
import * as THREE from 'three';
import { materialPBR } from './pbr.js';
import { GLTFLoader, mergeGeometries } from '../vendor/three-extras.min.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PREDIO = { x: 0, z: 46, largura: 18, fundo: 12, andar: 3.2, andares: 5, parede: 0.35, laje: 0.25 };

// números "aleatórios" sempre iguais (o prédio fica igual toda vez que o jogo abre)
export function sorteio(semente) { let s = semente; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

// as imagens e os móveis são carregados uma vez só, e todos os prédios (e as casas) usam os mesmos
const cacheTex = new Map();
let cacheEntulho = null;
export function carregarEntulho() {
  if (!cacheEntulho) cacheEntulho = new GLTFLoader().loadAsync('modelos/predio/entulho.glb');
  return cacheEntulho;
}
// as coisas leves (as mesmas versões leves do lixo espalhado, modelos/espalhados/lixo.glb: 5 a 70 vezes menos
// triângulos), com os materiais (as fotos) das coisas do prédio. Os prédios novos e as casas usam estas, e deixam de
// fora os móveis muito pesados (para a cidade caber no celular).
let cacheModelos = null;
export const PESADOS = ['old_bed_frame', 'drawer_cabinet', 'plastic_crate_01', 'WoodenChair_01', 'metal_trash_can', 'metal_jerrycan'];
export function carregarModelos() {
  if (!cacheModelos) {
    cacheModelos = Promise.all([carregarEntulho(), new GLTFLoader().loadAsync('modelos/espalhados/lixo.glb').catch(() => null)]).then(([a, b]) => {
      const raiz = a.scene.getObjectByName('entulho') || a.scene, modelos = {}, mats = new Map(), leves = {};
      for (const n of raiz.children) { modelos[n.name] = n; n.traverse((m) => { if (m.isMesh) for (const x of [].concat(m.material)) mats.set(x.name, x); }); }
      if (b) for (const nome of ['trashbag', 'cardboard_box_01', 'old_tyre', 'television_02', 'SchoolChair_01']) {
        const o = b.scene.getObjectByName(nome); if (!o) continue;
        b.scene.updateMatrixWorld(true);
        const escala = new THREE.Vector3(); o.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), escala);
        const c = o.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.copy(escala);
        // as fotos (os materiais) são as das coisas do prédio, achadas pelo nome
        c.traverse((m) => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map((x) => mats.get(x.name) || x) : (mats.get(m.material.name) || m.material); });
        leves[nome] = c;
      }
      return { modelos, leves };
    });
  }
  return cacheModelos;
}
export function texturaRuina(arq, cor) {
  if (!cacheTex.has(arq)) {
    const t = new THREE.TextureLoader().load('modelos/predio/' + arq);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    cacheTex.set(arq, t);
  }
  return cacheTex.get(arq);
}

/**
 * Um prédio em ruínas. Opções (para fazer vários prédios diferentes na cidade):
 * x, z: onde fica o meio dele; andares: de 4 a 6; semente: o número dos sorteios (tons, destroços, móveis e
 * coisas soltas, cada prédio com os seus); tom: a cor por cima do tijolo de fora; luzes: quantas luzes fracas
 * lá dentro (0 a 5).
 */
export function criarPredio(cena, solidos, malhasSolidas, op = {}) {
  const P = { ...PREDIO, x: op.x ?? PREDIO.x, z: op.z ?? PREDIO.z, andares: Math.min(6, Math.max(4, op.andares ?? PREDIO.andares)) };
  const H = P.andar, E = P.parede, L = P.laje, N = P.andares;
  const semente = op.semente ?? 4242, diferente = semente !== 4242;
  const rv = sorteio(semente * 7 + 13); // os sorteios do que muda de um prédio para o outro
  const X0 = P.x - P.largura / 2, X1 = P.x + P.largura / 2, Z0 = P.z - P.fundo / 2, Z1 = P.z + P.fundo / 2;
  const xi0 = X0 + E / 2, xi1 = X1 - E / 2, zi0 = Z0 + E / 2, zi1 = Z1 - E / 2;
  const TOPO = N * H + 0.9;                               // altura da mureta do telhado
  const grupo = new THREE.Group(); grupo.name = 'predio'; cena.add(grupo);
  const malhas = [];
  const rnd = sorteio(semente);

  // ---------------------------------------------------------------- materiais (cor 1024, relevo 512)
  const tex = texturaRuina;
  const material = (nome, metros, extra = {}) => {
    const mt = new THREE.MeshStandardMaterial({ map: tex(nome + '-cor.jpg', true), normalMap: tex(nome + '-relevo.jpg'), roughness: 0.93, metalness: 0, vertexColors: true, ...extra });
    mt.userData.metros = metros; // o tamanho de verdade da foto, para a textura não esticar
    return mt;
  };
  const M = {
    fora: material('parede-fora', 1.5),
    dentro: material('parede-dentro', 1.85),
    chao: material('chao', 5),
    teto: material('teto', 2.7),
    entulho: material('entulho', 2),
  };
  M.entulho.normalScale = new THREE.Vector2(1.2, 1.2); M.entulho.color.setHex(0x9c9284);
  M.fora.color.setHex(op.tom ?? 0xd9cfc6);
  const LAJE = [M.teto, M.teto, M.chao, M.teto, M.teto, M.teto]; // em cima o piso, nos outros lados o concreto

  // caixa com a textura no tamanho certo: cada face recebe coordenadas pelo mundo (lados: +x, -x, +y, -y, +z, -z).
  // Para o jogo ficar leve, as caixas não viram peças separadas: cada face vai para o "balde" do seu material
  // e, no fim, cada balde vira uma peça só (fechar()).
  const baldes = new Map(); // material -> { p: [], n: [], u: [] }
  const tmp = new THREE.Vector3(), tmpN = new THREE.Vector3(), mN = new THREE.Matrix3();
  function caixa(x0, y0, z0, x1, y1, z1, mat, { solida = true, lados = null, matriz = null, escuro = false } = {}) {
    // cada caixa recebe um tom um pouco diferente (sujeira, sol, umidade): quebra a repetição da foto de longe
    const tom = escuro ? 0.55 + rnd() * 0.25 : 0.78 + rnd() * 0.27, quente = (rnd() - 0.5) * 0.06;
    const cr = tom * (1 + quente), cg = tom, cb = tom * (1 - quente);
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
    const pos = g.attributes.position, nor = g.attributes.normal;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    if (matriz) mN.getNormalMatrix(matriz);
    for (let f = 0; f < 6; f++) {
      const mt = (lados && lados[f]) || mat, m = mt.userData.metros || 2;
      if (!baldes.has(mt)) baldes.set(mt, { p: [], n: [], u: [], c: [] });
      const bd = baldes.get(mt);
      for (let k = 0; k < 6; k++) {
        const i = f * 6 + k;
        const x = pos.getX(i) + cx, y = pos.getY(i) + cy, z = pos.getZ(i) + cz;
        if (f < 2) bd.u.push(z / m, y / m); else if (f < 4) bd.u.push(x / m, z / m); else bd.u.push(x / m, y / m);
        tmp.set(x, y, z); tmpN.set(nor.getX(i), nor.getY(i), nor.getZ(i));
        if (matriz) { tmp.applyMatrix4(matriz); tmpN.applyMatrix3(mN).normalize(); }
        bd.p.push(tmp.x, tmp.y, tmp.z); bd.n.push(tmpN.x, tmpN.y, tmpN.z); bd.c.push(cr, cg, cb);
      }
    }
    g.dispose();
    if (solida) solidos.push({ min: V(x0, y0, z0), max: V(x1, y1, z1) });
  }
  function fechar() {
    for (const [mt, bd] of baldes) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bd.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(bd.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(bd.u, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(bd.c, 3));
      g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, mt); m.castShadow = true; m.receiveShadow = true;
      grupo.add(m); malhas.push(m); malhasSolidas.push(m);
    }
    baldes.clear();
  }

  // forma qualquer, já no lugar certo do mundo: cada triângulo vai para o balde do material escolhido pela direção dele
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nT = new THREE.Vector3();
  function forma(g, escolher, escuro = false) {
    const tom = escuro ? 0.5 + rnd() * 0.28 : 0.78 + rnd() * 0.27, quente = (rnd() - 0.5) * 0.06;
    const cr = tom * (1 + quente), cg = tom, cb = tom * (1 - quente);
    const gg = g.index ? g.toNonIndexed() : g, p = gg.attributes.position;
    for (let i = 0; i + 2 < p.count; i += 3) {
      va.fromBufferAttribute(p, i); vb.fromBufferAttribute(p, i + 1); vc.fromBufferAttribute(p, i + 2);
      nT.crossVectors(e1.subVectors(vb, va), e2.subVectors(vc, va));
      if (nT.lengthSq() < 1e-12) continue;
      nT.normalize();
      const mt = escolher(nT), m = mt.userData.metros || 2;
      if (!baldes.has(mt)) baldes.set(mt, { p: [], n: [], u: [], c: [] });
      const bd = baldes.get(mt), ax = Math.abs(nT.x), ay = Math.abs(nT.y), az = Math.abs(nT.z);
      for (const v of [va, vb, vc]) {
        if (ax >= ay && ax >= az) bd.u.push(v.z / m, v.y / m); else if (ay >= az) bd.u.push(v.x / m, v.z / m); else bd.u.push(v.x / m, v.y / m);
        bd.p.push(v.x, v.y, v.z); bd.n.push(nT.x, nT.y, nT.z); bd.c.push(cr, cg, cb);
      }
    }
    if (gg !== g) gg.dispose();
  }
  const extrudar = (pts, grossura) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: grossura, bevelEnabled: false, curveSegments: 1 });
  // polígono no plano de uma parede (pontos [a, y]), com a grossura da parede
  function placaParede(eixo, c, pts, grossura, escolher) {
    const g = extrudar(pts, grossura);
    g.applyMatrix4(eixo === 'x' ? new THREE.Matrix4().makeTranslation(0, 0, c - grossura / 2)
      : new THREE.Matrix4().set(0, 0, -1, c + grossura / 2, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    forma(g, escolher); g.dispose();
  }
  const escolherLaje = (n) => (n.y > 0.7 ? M.chao : M.teto);
  // polígono deitado (pontos [x, z]) de y0 até y1; `cair(x, z)` = quanto aquele ponto desce (a beirada quebrada pendendo)
  function placaLaje(pts, y0, y1, cair = null) {
    const g = extrudar(pts.map(([x, z]) => [x, -z]), y1 - y0);
    g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, y0, 0, -1, 0, 0, 0, 0, 0, 1));
    if (cair) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - cair(p.getX(i), p.getZ(i))); }
    forma(g, escolherLaje); g.dispose();
  }
  // contorno de um retângulo w x h todo lascado nas bordas (para pedaços caídos)
  function contornoQuebrado(w, h, fundo = 0.25) {
    const pts = [], lados = [[-w / 2, -h / 2, w / 2, -h / 2], [w / 2, -h / 2, w / 2, h / 2], [w / 2, h / 2, -w / 2, h / 2], [-w / 2, h / 2, -w / 2, -h / 2]];
    for (const [x0, y0, x1, y1] of lados) {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / 0.28)), nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
      for (let j = 0; j < n; j++) { const t = j / n, d = rnd() * fundo * (j === 0 ? 1.6 : 1); pts.push([x0 + (x1 - x0) * t + nx * d, y0 + (y1 - y0) * t + ny * d]); }
    }
    return pts;
  }
  // beirada quebrada de laje: do segmento (xa,za)-(xb,zb) sai uma língua recortada para o lado (dx,dz), pendendo para baixo
  function lingua(xa, za, xb, zb, dx, dz, y0, fundo = 0.6) {
    const len = Math.hypot(xb - xa, zb - za), n = Math.max(2, Math.round(len / 0.22)), pts = [];
    const recuo = 0.03, pend = 0.15 + rnd() * 0.45;
    pts.push([xa - dx * recuo, za - dz * recuo]);
    for (let j = 0; j <= n; j++) {
      const t = j / n, ponta = Math.sin(Math.PI * t), d = (0.08 + rnd() * fundo) * (0.35 + 0.65 * ponta);
      pts.push([xa + (xb - xa) * t + dx * d, za + (zb - za) * t + dz * d]);
    }
    pts.push([xb - dx * recuo, zb - dz * recuo]);
    // a ordem dos pontos precisa girar no sentido certo: confere pela área
    let area = 0; for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; area += x1 * -z2 - x2 * -z1; }
    if (area < 0) pts.reverse();
    placaLaje(pts, y0, y0 + L * (0.6 + rnd() * 0.4), (x, z) => Math.max(0, (x - xa) * dx + (z - za) * dz) * pend);
  }

  // ---------------------------------------------------------------- paredes com janelas e topo quebrado
  // eixo 'x': a parede corre em x na linha z = c; eixo 'z': corre em z na linha x = c.
  // buracos: [a, b, y0, y1]; topo(a) = até onde a parede vai naquele ponto (quebrada em degraus no lado que caiu)
  const pecas = [], janelasFora = [];   // pedaços de parede que existem (para os enfeites) e as janelas de fora
  function parede(eixo, c, a0, a1, buracos, topo, foraPositivo, interna = false) {
    const fora = interna ? M.dentro : M.fora;
    const lados = eixo === 'x'
      ? [M.dentro, M.dentro, M.dentro, M.dentro, foraPositivo ? fora : M.dentro, foraPositivo ? M.dentro : fora]
      : [foraPositivo ? fora : M.dentro, foraPositivo ? M.dentro : fora, M.dentro, M.dentro, M.dentro, M.dentro];
    lados[2] = fora; // o topo quebrado mostra o tijolo
    const cortes = new Set([a0, a1]);
    for (const [a, b] of buracos) { if (a > a0 && a < a1) cortes.add(a); if (b > a0 && b < a1) cortes.add(b); }
    for (let a = a0 + 1.1; a < a1 - 0.3; a += 0.9 + rnd() * 0.9) cortes.add(a); // pedaços para o topo quebrar irregular
    const cs = [...cortes].sort((p, q) => p - q);
    const hc = cs.map((a) => topo(a)), hMax = Math.max(...hc);   // a altura em cada corte: os pedaços vizinhos se encontram
    const sinal = foraPositivo ? 1 : -1;
    const escolher = (n) => { const d = (eixo === 'x' ? n.z : n.x) * sinal; return d > 0.7 ? fora : d < -0.7 ? M.dentro : fora; };
    for (let i = 0; i < cs.length - 1; i++) {
      const a = cs[i], b = cs[i + 1], meio = (a + b) / 2, ha = hc[i], hb = hc[i + 1];
      const quebrada = ha < hMax - 0.01 || hb < hMax - 0.01;
      // o topo quebrado: uma linha em zigue-zague de ha até hb, sem cantos retos
      const linha = [];
      if (quebrada) {
        const n = Math.max(2, Math.round((b - a) / 0.2));
        for (let j = 0; j <= n; j++) {
          const t = j / n; let h = ha + (hb - ha) * t;
          if (j > 0 && j < n) h += (rnd() - 0.62) * 0.75;
          linha.push([a + (b - a) * t + (j > 0 && j < n ? (rnd() - 0.5) * 0.06 : 0), h]);
        }
      }
      const baixo = quebrada ? Math.min(...linha.map((q) => q[1])) : ha;
      const alto = quebrada ? Math.max(0.05, baixo - 0.05) : ha;
      // os buracos que passam por este pedaço viram vãos na altura
      const vaos = buracos.filter(([ba, bb]) => ba < meio && bb > meio).map(([, , y0, y1]) => [y0, y1]).sort((p, q) => p[0] - q[0]);
      let y = 0;
      for (const [y0, y1] of vaos) { if (y0 >= alto) break; if (y0 > y + 0.02) pedaco(a, b, y, Math.min(y0, alto)); y = Math.max(y, y1); }
      if (!quebrada) { if (alto > y + 0.02) pedaco(a, b, y, alto); continue; }
      if (y >= Math.max(...linha.map((q) => q[1])) - 0.15) continue;
      const base = y;
      const pts = [[a, base], [b, base], ...linha.slice().reverse().map(([q, h]) => [q, Math.max(h, base + 0.12)])];
      placaParede(eixo, c, pts, E, escolher);
      const yb = Math.max(base + 0.05, baixo);
      pecas.push({ eixo, c, a, b, ya: base, yb });
      if (eixo === 'x') solidos.push({ min: V(a, base, c - E / 2), max: V(b, yb, c + E / 2) });
      else solidos.push({ min: V(c - E / 2, base, a), max: V(c + E / 2, yb, b) });
    }
    // rombos (buracos de explosão): as bordas ficam com os tijolos lascados para dentro do buraco
    const existeAqui = (q, y) => pecas.some((pc) => pc.eixo === eixo && Math.abs(pc.c - c) < 0.01 && q >= pc.a - 0.01 && q <= pc.b + 0.01 && y >= pc.ya - 0.01 && y <= pc.yb + 0.01);
    for (const [ba, bb, by0, by1, rombo] of buracos) {
      // rombos: lascas grandes; janelas e portas: lascas menores (quase todas têm tijolo faltando na beirada)
      const fundo = rombo ? 0.5 : interna ? 0.32 : rnd() < 0.85 ? 0.1 + rnd() * 0.16 : 0;
      if (!fundo) continue;
      const bordas = [[ba, by1, bb, by1, 0, -1, existeAqui((ba + bb) / 2, by1 + 0.1)], [ba, by0, ba, by1, 1, 0, existeAqui(ba - 0.1, (by0 + by1) / 2)], [bb, by1, bb, by0, -1, 0, existeAqui(bb + 0.1, (by0 + by1) / 2)]];
      if (by0 > 0.05) bordas.push([bb, by0, ba, by0, 0, 1, existeAqui((ba + bb) / 2, by0 - 0.1)]);
      for (const [a0_, y0_, a1_, y1_, da, dy, tem] of bordas) {
        if (!tem) continue;
        if (!rombo && rnd() < 0.3) continue; // algumas beiradas de janela ficaram inteiras
        const len = Math.hypot(a1_ - a0_, y1_ - y0_), n = Math.max(3, Math.round(len / 0.16)), pts = [[a0_ - da * 0.02, y0_ - dy * 0.02]];
        for (let j = 0; j <= n; j++) { const t = j / n, d = (0.03 + rnd() * fundo) * (rombo ? 0.3 + 0.7 * Math.sin(Math.PI * t) : rnd() < 0.5 ? 0.25 : 1); pts.push([a0_ + (a1_ - a0_) * t + da * d, y0_ + (y1_ - y0_) * t + dy * d]); }
        pts.push([a1_ - da * 0.02, y1_ - dy * 0.02]);
        let area = 0; for (let k = 0; k < pts.length; k++) { const [x1, y1] = pts[k], [x2, y2] = pts[(k + 1) % pts.length]; area += x1 * y2 - x2 * y1; }
        if (area < 0) pts.reverse();
        placaParede(eixo, c, pts, E * 0.96, escolher);
      }
    }
    if (!interna) for (const [ba, bb, by0, by1, rombo] of buracos) if (!rombo) janelasFora.push({ eixo, c, a: ba, b: bb, y0: by0, y1: by1, fora: foraPositivo ? 1 : -1 });
    function pedaco(a, b, ya, yb) {
      if (yb - ya < 0.02) return;
      pecas.push({ eixo, c, a, b, ya, yb });
      if (eixo === 'x') caixa(a, ya, c - E / 2, b, yb, c + E / 2, M.dentro, { lados });
      else caixa(c - E / 2, ya, a, c + E / 2, yb, b, M.dentro, { lados });
    }
  }
  // até as partes inteiras têm falhas no alto da mureta (tijolos que caíram)
  const falha = (h) => (rnd() < 0.35 ? h - 0.15 - rnd() * 0.7 : h);
  // o lado direito desabou: as paredes vão baixando, com degraus quebrados
  const ruina = (x) => {
    const inicio = P.x - 2.5;
    if (x < inicio) return falha(TOPO);
    return Math.max(2 * H + 0.6, TOPO - (x - inicio) * 1.25 - rnd() * 1.6);
  };
  const cheia = () => falha(TOPO);
  // janelas: uma fileira por andar
  const fileira = (centros, larg, k, y0 = 0.9, y1 = 2.4) => centros.map((c) => [c - larg / 2, c + larg / 2, k * H + y0, k * H + y1]);
  const janelasX = [-7, -4.2, -1.4, 1.4, 4.2, 7].map((d) => P.x + d);
  const janelasZ = [-3.4, 0, 3.4].map((d) => P.z + d);
  const andaresDeCima = (centros, larg) => { const r = []; for (let k = 1; k < N; k++) r.push(...fileira(centros, larg, k)); return r; };
  // frente (z = Z0): porta e duas vitrines de loja no térreo; um rombo de explosão no 2º e 3º andar
  parede('x', Z0, X0, X1, [
    [P.x - 1.1, P.x + 1.1, 0, 2.6], [P.x - 6.2, P.x - 2.8, 0.6, 2.7], [P.x + 2.8, P.x + 6.2, 0.6, 2.7],
    ...andaresDeCima(janelasX, 1.4), [P.x + 2.2, P.x + 6.0, H + 1.0, 2 * H + 2.0, true],
  ], ruina, false);
  // fundo (z = Z1): a parede do térreo caiu num pedaço grande
  parede('x', Z1, X0, X1, [[P.x + 1.0, P.x + 5.5, 0, 2.9, true], [P.x - 1.5, P.x - 0.3, 0, 2.3], ...andaresDeCima(janelasX, 1.4)], ruina, true);
  // lados: o esquerdo inteiro; o direito quebrado bem mais baixo (foi o lado que caiu)
  const portaAnexo = (k) => [P.z + 2.8, P.z + 4.0, k * H, k * H + 2.3];
  parede('z', X0, Z0 + E / 2, Z1 - E / 2, [...fileira(janelasZ.slice(0, 2), 1.4, 0), portaAnexo(0), ...fileira(janelasZ.slice(0, 2), 1.4, 1), portaAnexo(1),
    ...(() => { const r = []; for (let k = 2; k < N; k++) r.push(...fileira(janelasZ, 1.4, k)); return r; })()], cheia, false);

  // ---------------------------------------------------------------- anexo de 2 andares do lado esquerdo (o prédio fica em L)
  const A = { x0: X0 - 7.5, x1: X0, z0: P.z - 1.0, z1: Z1 + 2.5 };
  const AT = 2 * H + 0.7;
  const ax0 = A.x0 + E / 2, az0 = A.z0 + E / 2, az1 = A.z1 - E / 2;
  parede('x', A.z0, A.x0, A.x1 - E / 2, [[A.x0 + 2.4, A.x0 + 3.6, 0, 2.4], [A.x0 + 5.0, A.x0 + 6.4, 0.9, 2.4], ...fileira([A.x0 + 1.6, A.x0 + 5.6], 1.4, 1)], () => falha(AT), false);
  parede('x', A.z1, A.x0, A.x1 - E / 2, [...fileira([A.x0 + 2, A.x0 + 5.2], 1.4, 0), ...fileira([A.x0 + 2, A.x0 + 5.2], 1.4, 1)], (a) => (a < A.x0 + 3.5 ? AT - 0.9 - rnd() * 0.8 : AT), true);
  parede('z', A.x0, A.z0 + E / 2, A.z1 - E / 2, [...fileira([P.z + 1.5, P.z + 5.5], 1.4, 0), ...fileira([P.z + 1.5, P.z + 5.5], 1.4, 1)], () => falha(AT), false);

  parede('z', X1, Z0 + E / 2, Z1 - E / 2, [...fileira(janelasZ, 1.4, 0), ...andaresDeCima(janelasZ, 1.4), [P.z - 1.8, P.z + 2.4, H + 0.4, 2 * H + 1.2, true]],
    () => 2 * H + 0.4 + rnd() * 2.2, true);

  // pisos do anexo (o telhado dele tem um rombo)
  caixa(ax0, 0, az0, A.x1 - E / 2, 0.01, az1, M.chao, { solida: false });
  caixa(ax0, H - L, az0, A.x1 - E / 2, H, az1, M.chao, { lados: LAJE });
  caixa(ax0, 2 * H - L, az0, A.x0 + 3.0, 2 * H, az1, M.teto);
  caixa(A.x0 + 3.0, 2 * H - L, az0, A.x1 - E / 2, 2 * H, P.z + 2.5, M.teto);
  caixa(A.x0 + 5.6, 2 * H - L, P.z + 2.5, A.x1 - E / 2, 2 * H, az1, M.teto);

  // ---------------------------------------------------------------- enfeites da fachada (como nos prédios comerciais antigos de tijolo)
  // só aparecem onde a parede ainda existe (no lado que desabou eles somem junto)
  const noAnexo = (eixo, c, a, y) => eixo === 'z' && Math.abs(c - X0) < 0.01 && a > A.z0 - 0.2 && y < AT + 0.2; // a parede que fica dentro do anexo
  const coberto = (eixo, c, a, y) => !noAnexo(eixo, c, a, y) && pecas.some((q) => q.eixo === eixo && Math.abs(q.c - c) < 0.01 && a >= q.a - 0.01 && a <= q.b + 0.01 && y >= q.ya - 0.01 && y <= q.yb + 0.01);
  // uma faixa saliente na parede: de a0 a a1, de y0 a y1, saindo `prof` para fora
  function saliencia(eixo, c, fora, a0, a1, y0, y1, prof, mat, conferir = true) {
    const passo = 0.25, f0 = c + fora * (E / 2 - 0.02), f1 = c + fora * (E / 2 + prof);
    const pz0 = Math.min(f0, f1), pz1 = Math.max(f0, f1);
    let ini = null;
    for (let a = a0; a <= a1 + 1e-6; a += passo) {
      const am = Math.min(a + passo / 2, a1);
      const ok = a < a1 - 1e-6 && (!conferir || (coberto(eixo, c, am, y0 + 0.01) && coberto(eixo, c, am, y1 - 0.01)));
      if (ok && ini === null) ini = a;
      if (!ok && ini !== null) { bloco(ini, Math.min(a, a1)); ini = null; }
    }
    // a faixa sai em pedaços: alguns caíram, outros saem mais ou menos da parede e ficam um pouco tortos
    function bloco(a, b) {
      for (let q = a; q < b - 0.01; q += 0.5 + rnd() * 0.7) {
        const r = Math.min(b, q + 0.5 + rnd() * 0.7);
        if (rnd() < 0.12) continue;
        const k = 0.55 + rnd() * 0.6, ya = y0 + (rnd() - 0.5) * 0.03, yb = y1 + (rnd() - 0.6) * 0.05;
        const f1b = c + fora * (E / 2 + prof * k), qz0 = Math.min(f0, f1b), qz1 = Math.max(f0, f1b);
        const giro = new THREE.Matrix4().makeRotationAxis(eixo === 'x' ? V(0, 0, 1) : V(1, 0, 0), (rnd() - 0.5) * 0.05);
        const centro = eixo === 'x' ? V((q + r) / 2, (ya + yb) / 2, (qz0 + qz1) / 2) : V((qz0 + qz1) / 2, (ya + yb) / 2, (q + r) / 2);
        const matriz = new THREE.Matrix4().makeTranslation(centro.x, centro.y, centro.z).multiply(giro).multiply(new THREE.Matrix4().makeTranslation(-centro.x, -centro.y, -centro.z));
        if (eixo === 'x') caixa(q, ya, qz0, r, yb, qz1, mat, { solida: false, matriz });
        else caixa(qz0, ya, q, qz1, yb, r, mat, { solida: false, matriz });
      }
    }
  }
  const FACHADAS = [
    { eixo: 'x', c: Z0, fora: -1, a0: X0 - 0.15, a1: X1 + 0.15, topo: TOPO },
    { eixo: 'x', c: Z1, fora: 1, a0: X0 - 0.15, a1: X1 + 0.15, topo: TOPO },
    { eixo: 'z', c: X0, fora: -1, a0: Z0 - 0.15, a1: Z1 + 0.15, topo: TOPO },
    { eixo: 'z', c: X1, fora: 1, a0: Z0 - 0.15, a1: Z1 + 0.15, topo: TOPO },
    { eixo: 'x', c: A.z0, fora: -1, a0: A.x0 - 0.15, a1: A.x1 - E / 2, topo: AT },
    { eixo: 'x', c: A.z1, fora: 1, a0: A.x0 - 0.15, a1: A.x1 - E / 2, topo: AT },
    { eixo: 'z', c: A.x0, fora: -1, a0: A.z0 - 0.15, a1: A.z1 + 0.15, topo: AT },
  ];
  for (const fc of FACHADAS) {
    const { eixo, c, fora, a0, a1, topo } = fc;
    // faixas de pedra entre os andares
    for (let k = 1; k * H < topo - 1; k++) saliencia(eixo, c, fora, a0, a1, k * H - 0.18, k * H + 0.06, 0.09, M.teto);
    // base mais grossa no térreo
    saliencia(eixo, c, fora, a0, a1, 0, 0.5, 0.06, M.teto);
    // cornija no alto: uma faixa de tijolo saliente e a pedra por cima
    saliencia(eixo, c, fora, a0, a1, topo - 0.55, topo - 0.2, 0.14, M.fora);
    saliencia(eixo, c, fora, a0, a1, topo - 0.2, topo, 0.24, M.teto);
    saliencia(eixo, c, fora, a0, a1, topo, topo + 0.1, 0.1, M.teto);
    // pilares de tijolo nas pontas e entre as janelas
    const larg = Math.abs(a1 - a0), n = Math.max(2, Math.round(larg / 5.6));
    for (let i = 0; i <= n; i++) {
      const am = a0 + 0.15 + (larg - 0.3) * (i / n);
      for (let y = 0.5; y < topo - 0.55 - 0.01; y += 0.4) {
        const y2 = Math.min(y + 0.4, topo - 0.55);
        saliencia(eixo, c, fora, Math.max(a0, am - 0.32), Math.min(a1, am + 0.32), y, y2, 0.11, M.fora);
      }
    }
  }
  // parapeito (embaixo) e verga (em cima) de cada janela
  for (const j of janelasFora) {
    if (j.y0 > 0.3) saliencia(j.eixo, j.c, j.fora, j.a - 0.12, j.b + 0.12, j.y0 - 0.1, j.y0, 0.13, M.teto);
    saliencia(j.eixo, j.c, j.fora, j.a - 0.08, j.b + 0.08, j.y1, j.y1 + 0.22, 0.05, M.teto);
  }

  // ---------------------------------------------------------------- lajes (pisos dos andares e o telhado)
  // escada em zigue-zague no canto de trás, à esquerda: duas faixas lado a lado e um patamar no meio
  const RUN = 0.375, DEG = 8;                                       // 8 degraus de 20 cm em cada lance
  const S = { x0: xi0 + 1.6, x1: xi0 + 1.6 + DEG * RUN + 1.3, zA0: zi1 - 1.25, zB0: zi1 - 2.5 };
  const ULTIMO = 3;                                                  // a escada vai até o 4º piso (k = 3)
  const BUR = [
    null,
    { x0: P.x - 6.5, x1: P.x - 2.6, z0: P.z - 4.4, z1: P.z - 0.6 },   // no 1º andar: caiu na frente, à esquerda
    { x0: P.x + 0.8, x1: P.x + 4.6, z0: P.z - 1.0, z1: P.z + 2.8 },   // no 2º andar: no meio
  ];
  const ponta = {};                                       // por andar: onde a laje acaba (o lado que caiu), por faixa de 1 m
  function existe(k, x, z) {
    if (k <= ULTIMO && k >= 1 && x > S.x0 && x < S.x1 && z > S.zB0) return false;       // o vão da escada
    if (BUR[k] && x > BUR[k].x0 && x < BUR[k].x1 && z > BUR[k].z0 && z < BUR[k].z1) return false;
    if (k >= 3) {
      const faixa = Math.floor(z - zi0);
      const base = k === 3 ? P.x + 4.2 : k === 4 ? P.x + 0.6 : P.x - 2.2;
      const chave = k + ':' + faixa;
      if (!(chave in ponta)) ponta[chave] = base + (rnd() - 0.5) * 2.4;
      if (x > ponta[chave]) return false;
    }
    if (k === N && x > P.x - 6 && x < P.x - 3.5 && z > P.z - 1 && z < P.z + 1.5) return false; // buraco no telhado
    return true;
  }
  caixa(xi0, 0, zi0, xi1, 0.01, zi1, M.chao, { solida: false }); // o chão do térreo
  const PASSO = 0.5;                                         // a laje é montada em tiras de 50 cm
  const pontasLaje = [];                                     // onde ficam as beiradas quebradas (para os ferros)
  for (let k = 1; k <= N; k++) {
    const y1 = k * H, y0 = y1 - L;
    // acha os pedaços de cada tira e junta as tiras vizinhas que têm o mesmo pedaço (o piso fica sem emendas)
    const abertos = new Map(); // "x0:x1" -> z inicial
    const fecharTira = (chave, zFim) => { const [xa, xb] = chave.split(':').map(Number); caixa(xa, y0, abertos.get(chave), xb, y1, zFim, M.chao, { lados: LAJE }); abertos.delete(chave); };
    for (let z = zi0; z < zi1 - 0.01; z += PASSO) {
      const z2 = Math.min(zi1, z + PASSO), zm = (z + z2) / 2;
      const runs = new Set();
      let ini = null;
      for (let x = xi0; x <= xi1 + 0.001; x += PASSO / 2) {
        const tem = x < xi1 && existe(k, x + PASSO / 4, zm);
        if (tem && ini === null) ini = x;
        if (!tem && ini !== null) { runs.add(ini.toFixed(3) + ':' + Math.min(x, xi1).toFixed(3)); if (x < xi1) pontasLaje.push([x, y0, zm, k]); ini = null; }
      }
      if (ini !== null) runs.add(ini.toFixed(3) + ':' + xi1.toFixed(3));
      for (const chave of [...abertos.keys()]) if (!runs.has(chave)) fecharTira(chave, z);
      for (const chave of runs) if (!abertos.has(chave)) abertos.set(chave, z);
    }
    for (const chave of [...abertos.keys()]) fecharTira(chave, zi1);
  }
  // beiradas quebradas: em vez de degraus retos, a laje termina recortada e pendendo
  const naEscada = (x, z, k) => k <= ULTIMO && z > S.zB0 - 0.35 && Math.abs(x - S.x0) < 0.35;
  const noBuraco = (x, z, k) => BUR[k] && Math.abs(x - BUR[k].x0) < 0.05 && z > BUR[k].z0 && z < BUR[k].z1;
  for (const [x, y0, zm, k] of pontasLaje) if (!naEscada(x, zm, k) && !noBuraco(x, zm, k)) lingua(x, zm - 0.32, x, zm + 0.32, 1, 0, y0);
  function bordaDeBuraco(x0, z0, x1, z1, y0, lados = [true, true, true, true]) {
    const pedacos = (a, b, f) => { const n = Math.max(1, Math.round((b - a) / 0.7)); for (let j = 0; j < n; j++) f(a + (b - a) * j / n, a + (b - a) * (j + 1) / n); };
    if (lados[0]) pedacos(x0, x1, (a, b) => lingua(a, z0, b, z0, 0, 1, y0, 0.45));
    if (lados[1]) pedacos(x0, x1, (a, b) => lingua(a, z1, b, z1, 0, -1, y0, 0.45));
    if (lados[2]) pedacos(z0, z1, (a, b) => lingua(x0, a, x0, b, 1, 0, y0, 0.45));
    if (lados[3]) pedacos(z0, z1, (a, b) => lingua(x1, a, x1, b, -1, 0, y0, 0.45));
  }
  bordaDeBuraco(BUR[1].x0, BUR[1].z0, BUR[1].x1, BUR[1].z1, H - L);
  bordaDeBuraco(BUR[2].x0, BUR[2].z0, BUR[2].x1, BUR[2].z1, 2 * H - L);
  bordaDeBuraco(P.x - 6, P.z - 1, P.x - 3.5, P.z + 1.5, N * H - L);
  bordaDeBuraco(A.x0 + 3.0, P.z + 2.5, A.x0 + 5.6, az1, 2 * H - L, [true, false, true, true]);

  // ---------------------------------------------------------------- escada (do térreo até o 4º piso)
  for (let k = 0; k < ULTIMO; k++) {
    const base = k * H;
    // lance A (junto da parede do fundo): sobe para +x
    for (let i = 0; i < DEG; i++) {
      const x0 = S.x0 + i * RUN, topo = base + (i + 1) * 0.2;
      caixa(x0, k === 0 ? 0 : topo - 0.3, S.zA0, x0 + RUN, topo, zi1, M.chao, { lados: LAJE });
    }
    // patamar
    caixa(S.x0 + DEG * RUN, base + 1.6 - 0.3, S.zB0, S.x1, base + 1.6, zi1, M.chao, { lados: LAJE });
    // lance B: volta para -x até o andar de cima
    for (let i = 0; i < DEG; i++) {
      const x1 = S.x0 + DEG * RUN - i * RUN, topo = base + 1.6 + (i + 1) * 0.2;
      caixa(x1 - RUN, topo - 0.3, S.zB0, x1, topo, S.zA0, M.chao, { lados: LAJE });
    }
    // mureta entre os lances
    caixa(S.x0 + RUN, base + 0.2, S.zA0 - 0.06, S.x0 + DEG * RUN, base + 1.6 + 1.0, S.zA0 + 0.06, M.dentro, { solida: false });
  }
  // mureta em volta do vão da escada no último andar (para não cair)
  caixa(S.x0, ULTIMO * H, S.zB0 - 0.12, S.x1 - 1.6, ULTIMO * H + 1.0, S.zB0, M.dentro);

  // ---------------------------------------------------------------- paredes de dentro (quebradas)
  const ate = (h) => () => h;
  parede('x', P.z + 0.9, xi0, P.x - 0.4, [[P.x - 7.6, P.x - 6.4, 0, 2.2], [P.x - 3.2, P.x - 1.6, 0.8, 2.3]], ate(H - L), true, true);
  parede('z', P.x + 2.4, zi0, P.z - 0.8, [[zi0 - 1, P.z, 0, H], [P.z - 4.4, P.z - 3.4, H, H + 2.2], [P.z - 2.4, P.z - 1.4, H + 0.9, H + 3.2]], (a) => (a < P.z - 2 ? 2 * H - L : H + 1.6), true, true);
  parede('x', P.z - 2.0, P.x - 4.5, xi1, [[P.x - 5, xi1 + 1, 0, 2 * H], [P.x - 2.6, P.x - 1.4, 2 * H, 2 * H + 2.2], [P.x + 3.5, P.x + 6.5, 2 * H, 3 * H]], ate(3 * H - L), true, true);

  // ---------------------------------------------------------------- entulho
  function monte(cx, cy, cz, rx, rz, alto, semente, fisica = true) {
    if (diferente) { const f = 0.7 + rv() * 0.6; rx *= f; rz *= 0.7 + rv() * 0.6; alto *= 0.7 + rv() * 0.6; semente += Math.floor(rv() * 1000); }
    const r2 = sorteio(semente), s1 = r2() * 9, s2 = r2() * 9, s3 = r2() * 9;
    const g = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // ruído suave (somando ondas): os pontos vizinhos sobem e descem juntos, sem lascas pontudas
      const ruido = 1 + (0.16 * Math.sin(x * 3.1 + s1) * Math.sin(z * 2.7 + s2) + 0.1 * Math.sin(x * 6.3 + z * 5.1 + s3) * Math.sin(y * 4 + s1)
        + 0.06 * Math.sin(x * 13.7 + s2) * Math.sin(z * 11.3 + s3) * Math.sin(y * 9 + s2)) * Math.min(1, y * 3 + 0.2);
      // forma de monte de verdade (encosta inclinada, não meia bola): a altura cai até a borda
      const rr = Math.min(1, Math.hypot(x, z));
      p.setXYZ(i, x * rx * ruido, Math.max(0, alto * Math.pow(1 - rr, 0.8) * ruido), z * rz * ruido);
    }
    // a textura vem de cima, pelo mundo: como o monte agora é uma encosta suave, ela quase não estica,
    // e não tem mais emenda nem os "gomos" apertados no topo
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + p.getX(i)) / 2, (cz + p.getZ(i)) / 2);
    const cores = []; for (let i = 0; i < p.count; i++) { const t = 0.86 + 0.1 * Math.sin(p.getX(i) * 1.7 + s2) * Math.sin(p.getZ(i) * 1.3 + s3); cores.push(t, t, t); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.entulho); m.position.set(cx, cy + 0.02, cz); m.castShadow = m.receiveShadow = true;
    grupo.add(m); malhas.push(m); malhasSolidas.push(m);
    // pedaços de concreto e de tijolo espalhados por cima do monte
    const nPed = Math.round(rx * rz * 5);
    for (let j = 0; j < nPed; j++) {
      const ang = r2() * Math.PI * 2, r = Math.sqrt(r2()) * 0.92, px = Math.cos(ang) * r, pz = Math.sin(ang) * r;
      const py = alto * Math.pow(1 - r, 0.8) * 0.95;
      const tam = 0.2 + r2() * r2() * 1.1, fina = 0.1 + r2() * 0.25;
      placa(cx + px * rx, cy + py, cz + pz * rz, tam * (0.7 + r2() * 0.6), fina, tam * (0.6 + r2() * 0.6), (r2() - 0.5) * 1.6, r2() * 6, (r2() - 0.5) * 1.6, r2() < 0.35 ? M.fora : M.teto);
    }
    if (fisica) for (let k = 1; k <= 6; k++) { // degraus invisíveis subindo até o topo do monte
      const f = 1 - Math.pow(k / 6 * 0.88, 1.25);  // a encosta do monte, em degraus invisíveis
      solidos.push({ min: V(cx - rx * f, cy, cz - rz * f), max: V(cx + rx * f, cy + alto * k / 6 * 0.88, cz + rz * f) });
    }
  }
  const meio = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  const [b1x, b1z] = meio(BUR[1]), [b2x, b2z] = meio(BUR[2]);
  monte(b1x, 0, b1z, 2.6, 2.4, 1.4, 11);                       // embaixo do buraco do 1º andar
  monte(b2x, H, b2z, 2.4, 2.4, 1.1, 13);                       // embaixo do buraco do 2º andar
  monte(X1 + 3.2, 0, P.z - 0.5, 4.2, 7.2, 3.0, 17);            // o que caiu do lado direito, do lado de fora
  monte(X1 + 1.5, 0, Z0 - 1.5, 2.4, 2.0, 1.2, 19);
  monte(P.x + 3.3, 0, Z1 + 1.6, 3.0, 1.8, 1.0, 23);            // onde a parede do fundo caiu
  monte(P.x + 1.8, 3 * H, P.z + 1.0, 1.6, 2.6, 0.8, 29, false); // em cima da beirada do 4º piso
  monte(P.x + 5.5, 2 * H, P.z - 2.5, 2.0, 2.4, 0.8, 31, false);
  // pedaços de laje caídos, inclinados (enfeite; a câmera e as balas batem neles)
  function placa(cx, cy, cz, lx, ly, lz, rx, ry, rz, mat = M.teto) {
    const matriz = new THREE.Matrix4().compose(V(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
    // o lado mais fino vira a grossura; os outros dois formam um contorno todo lascado
    const dims = [lx, ly, lz], eixos = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
    const t = dims.indexOf(Math.min(...dims)), [u, v] = [0, 1, 2].filter((i) => i !== t);
    const g = extrudar(contornoQuebrado(dims[u], dims[v], 0.3), dims[t]);
    g.translate(0, 0, -dims[t] / 2);
    const ew = eixos[t].clone(); if (new THREE.Vector3().crossVectors(eixos[u], eixos[v]).dot(ew) < 0) ew.negate();
    g.applyMatrix4(new THREE.Matrix4().makeBasis(eixos[u], eixos[v], ew)); g.applyMatrix4(matriz);
    forma(g, () => mat, true); g.dispose(); // pedaços caídos: concreto sujo, mais escuro
  }
  placa(b1x + 0.7, 1.2, b1z - 0.2, 2.6, 0.24, 1.7, 0.25, 0.4, 0.75);
  placa(b1x - 1.3, 0.6, b1z + 1.0, 1.7, 0.22, 1.1, -0.35, 1.1, 0.2);
  placa(b2x + 0.4, H + 1.0, b2z, 2.4, 0.24, 1.8, -0.3, 2.0, 0.6);
  placa(X1 + 2.5, 1.6, P.z + 2.5, 3.6, 0.26, 2.4, 0.5, 0.3, -0.55);
  placa(X1 + 4.5, 1.0, P.z - 3.5, 3.0, 0.26, 2.0, -0.2, 1.2, 0.4);
  placa(X1 + 1.2, 3.0, P.z - 0.5, 0.35, 4.8, 3.0, 0.1, 0, -0.45);    // um pedaço de parede tombado, encostado
  // as pedrinhas, ferros, cacos, papéis e tábuas também viram uma peça só por material (leve para o jogo)
  const juntos = new Map();
  function junto(m, sombra = true) {
    m.updateMatrix();
    const chave = m.material.uuid + (sombra ? 's' : '');
    if (!juntos.has(chave)) juntos.set(chave, { mat: m.material, sombra, gs: [] });
    const g = m.geometry.clone().applyMatrix4(m.matrix);
    if (m.material.vertexColors && !g.attributes.color) { const t = 0.75 + rnd() * 0.3, c = new Float32Array(g.attributes.position.count * 3).fill(t); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    juntos.get(chave).gs.push(g);
  }
  function juntarTudo() {
    for (const { mat, sombra, gs } of juntos.values()) {
      const g = mergeGeometries(gs.map((q) => (q.index ? q.toNonIndexed() : q)));
      const m = new THREE.Mesh(g, mat); m.castShadow = sombra; m.receiveShadow = true; grupo.add(m);
    }
  }
  // blocos e pedras soltas
  const pedra = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 200; i++) {
    const k = i < 150 ? Math.floor(rnd() * 4) : -1, y0 = k < 0 ? 0 : k * H + 0.01;
    let x, z;
    if (k < 0) { x = X1 + 0.5 + rnd() * 7; z = Z0 - 2 + rnd() * (P.fundo + 4); }     // fora, do lado que caiu
    else { x = xi0 + 0.3 + rnd() * (xi1 - xi0 - 0.6); z = zi0 + 0.3 + rnd() * (zi1 - zi0 - 0.6); if (k > 0 && !existe(k, x, z)) continue; }
    if (k >= 0 && x > S.x0 - 0.3 && x < S.x1 + 0.2 && z > S.zB0 - 0.3) continue;      // não na escada
    const s = 0.06 + rnd() * rnd() * (k < 0 ? 0.6 : 0.3);
    const m = new THREE.Mesh(pedra, rnd() < 0.5 ? M.teto : M.entulho);
    m.scale.set(s * (0.8 + rnd() * 0.8), s * (0.5 + rnd() * 0.5), s * (0.8 + rnd() * 0.8));
    m.position.set(x, y0 + s * 0.35, z); m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    junto(m);
  }
  // ferros tortos saindo das beiradas quebradas das lajes
  const ferro = materialPBR('ferrugem', { metros: 1, metal: true, cor: 0xc8a898 });
  for (const [x, y, z] of pontasLaje) {
    if (rnd() < 0.35) continue;
    for (let j = 0; j < 2; j++) {
      const pts = [], zz = z + (j - 0.5) * 0.22, cai = 0.3 + rnd() * 0.9;
      for (let s = 0; s <= 4; s++) pts.push(V(x - 0.1 + s * 0.12, y + 0.12 - s * s * 0.03 * cai, zz + (rnd() - 0.5) * 0.04));
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.012, 4), ferro);
      junto(tubo);
    }
  }
  for (const b of [BUR[1], BUR[2]]) {
    const k = b === BUR[1] ? 1 : 2;
    for (let i = 0; i < 10; i++) {
      const lado = i % 4, t = rnd();
      const ox = lado === 1 ? b.x1 : lado === 3 ? b.x0 : b.x0 + t * (b.x1 - b.x0), oz = lado === 0 ? b.z0 : lado === 2 ? b.z1 : b.z0 + t * (b.z1 - b.z0);
      const dx = lado === 1 ? -1 : lado === 3 ? 1 : 0, dz = lado === 0 ? 1 : lado === 2 ? -1 : 0;
      const pts = []; for (let s = 0; s <= 4; s++) pts.push(V(ox + dx * s * 0.14, k * H - 0.12 - s * s * 0.05 * (0.5 + rnd()), oz + dz * s * 0.14));
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.012, 4), ferro); junto(tubo);
    }
  }
  // vidro quebrado no chão perto das vitrines e papéis espalhados
  const vidro = new THREE.MeshPhysicalMaterial({ color: 0xcfe6e8, roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const caco = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0.12, 0, 0.03), V(0.04, 0, 0.1)]); caco.computeVertexNormals();
  for (const [jx, jz] of [[P.x - 4.5, Z0 + 0.6], [P.x + 4.5, Z0 + 0.6], [P.x - 4.5, Z0 - 0.8], [P.x + 4.5, Z0 - 0.8]]) for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(caco, vidro); m.scale.setScalar(0.5 + rnd() * 1.6);
    m.position.set(jx + (rnd() - 0.5) * 3.2, 0.012 + rnd() * 0.01, jz + (rnd() - 0.5) * 1.2); m.rotation.y = rnd() * 6; junto(m, false);
  }
  const papelM = [0xe8e2d0, 0xd9d2bd, 0xc9c0a8, 0xf0ece0].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, side: THREE.DoubleSide }));
  const papel = new THREE.PlaneGeometry(0.21, 0.29); papel.rotateX(-Math.PI / 2);
  for (let i = 0; i < 140; i++) {
    const k = Math.floor(rnd() * 4), x = xi0 + 0.3 + rnd() * (xi1 - xi0 - 0.6), z = zi0 + 0.3 + rnd() * (zi1 - zi0 - 0.6);
    if (k > 0 && !existe(k, x, z)) continue;
    if (x > S.x0 - 0.2 && x < S.x1 && z > S.zB0 - 0.2) continue;
    const m = new THREE.Mesh(papel, papelM[i % 4]);
    m.position.set(x, k * H + 0.008 + rnd() * 0.01, z); m.rotation.set((rnd() - 0.5) * 0.25, rnd() * 6, (rnd() - 0.5) * 0.25);
    junto(m, false);
  }
  // tábuas pregadas numa vitrine e caídas no chão
  const madeira = materialPBR('madeira', { metros: 1.2, cor: 0xc8b098 });
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 0.03), madeira);
    t.position.set(P.x + 4.5, 1.0 + i * 0.45, Z0 - E / 2 - 0.03); t.rotation.z = (rnd() - 0.5) * 0.25; junto(t);
  }
  solidos.push({ min: V(P.x + 2.6, 0, Z0 - E / 2 - 0.08), max: V(P.x + 6.4, 2.7, Z0 + E / 2) }); // a vitrine tapada com tábuas não deixa passar
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.8 + rnd(), 0.025, 0.18), madeira);
    t.position.set(P.x + 1 + rnd() * 5, 0.04 + i * 0.03, P.z - 4.5 + rnd() * 3); t.rotation.y = rnd() * 3; junto(t);
  }

  // ---------------------------------------------------------------- loja do térreo: placa e toldo rasgado
  const metal = materialPBR('metal', { metros: 1, cor: 0x6a6662, metal: true });
  const placaLoja = materialPBR('metal-pintado', { metros: 1.5, cor: 0x9aa890, metal: true });
  const tPlaca = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.7, 0.08), placaLoja);
  tPlaca.position.set(P.x - 4.5, 3.0 - 0.05, Z0 - E / 2 - 0.2); tPlaca.rotation.z = 0.04; junto(tPlaca);
  const lona = materialPBR('tecido', { metros: 1, cor: 0xb85a40, side: THREE.DoubleSide });
  for (const [cx, rasgo] of [[P.x - 4.5, 0], [P.x + 4.5, 1]]) {
    for (let i = 0; i < 5; i++) { // varetas do toldo
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1.4), metal);
      v.position.set(cx - 1.7 + i * 0.85, 2.55, Z0 - E / 2 - 0.62); v.rotation.x = -0.45; junto(v);
    }
    const g = new THREE.PlaneGeometry(3.6, 1.45, 8, 3), pp = g.attributes.position;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, (rnd() - 0.5) * 0.05 + (rasgo && pp.getX(i) > 0.4 ? -0.4 * (pp.getX(i) - 0.4) : 0));
    g.computeVertexNormals();
    const t = new THREE.Mesh(g, lona); t.position.set(cx - (rasgo ? 0.6 : 0), 2.56, Z0 - E / 2 - 0.6); t.rotation.x = -Math.PI / 2 + 0.45 + (rasgo ? 0.25 : 0);
    if (rasgo) t.scale.x = 0.6;
    junto(t);
  }

  // ---------------------------------------------------------------- escada de incêndio de ferro no lado esquerdo (acima do anexo)
  const fz0 = P.z - 5.6, fz1 = P.z - 1.4, fx0 = X0 - E / 2 - 1.2, fx1 = X0 - E / 2;
  for (let k = 1; k < N; k++) {
    const y = k * H;
    caixa(fx0, y - 0.06, fz0, fx1, y, fz1, M.teto, { solida: true }); // o piso do patamar (dá para pisar, saindo pela janela)
    const grade = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, fz1 - fz0), metal); grade.position.set((fx0 + fx1) / 2, y + 0.005, (fz0 + fz1) / 2); junto(grade);
    for (const [px, pz, lx, lz] of [[fx0, (fz0 + fz1) / 2, 0.04, fz1 - fz0], [(fx0 + fx1) / 2, fz0, 1.2, 0.04], [(fx0 + fx1) / 2, fz1, 1.2, 0.04]]) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.04, lz), metal); c.position.set(px, y + 0.95, pz); junto(c);
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.03, lz), metal); c2.position.set(px, y + 0.5, pz); junto(c2);
    }
    for (const [px, pz] of [[fx0, fz0], [fx0, fz1], [fx0, (fz0 + fz1) / 2]]) {
      const pe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, 0.04), metal); pe.position.set(px, y + 0.47, pz); junto(pe);
    }
    // o lance de escada até o patamar de cima
    if (k < N - 1 && k !== 1) { // (o lance do 1º para o 2º patamar caiu: está no chão, embaixo)
      const sobe = (k % 2) ? 1 : -1, za = sobe > 0 ? fz0 + 0.3 : fz1 - 0.3, zb = za + sobe * 2.8, comp = Math.hypot(2.8, H);
      const ang = Math.atan2(H, 2.8);
      for (const dx of [0.12, 0.62]) {
        const lat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, comp), metal);
        lat.position.set(fx0 + dx, y + H / 2, (za + zb) / 2); lat.rotation.x = sobe > 0 ? -ang : ang; junto(lat);
      }
      for (let i = 1; i < 14; i++) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.18), metal);
        d.position.set(fx0 + 0.37, y + i * H / 14, za + sobe * i * 2.8 / 14); junto(d);
      }
    }
  }
  // escada de mão pendurada embaixo do primeiro patamar
  for (const dx of [0.3, 0.75]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.2, 0.03), metal); r.position.set(fx0 + dx, H - 1.1, fz1 - 0.3); junto(r); }
  for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.025), metal); r.position.set(fx0 + 0.525, H - 0.2 - i * 0.3, fz1 - 0.3); junto(r); }
  solidos.push({ min: V(fx0 + 0.25, H - 2.2, fz1 - 0.36), max: V(fx0 + 0.8, H, fz1 - 0.24) }); // a escada de mão pendurada é sólida

  // ---------------------------------------------------------------- caixa-d'água de madeira no telhado
  const madeiraVelha = materialPBR('tabuas', { metros: 1.5, cor: 0xb0a090 });
  const caixaAgua = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 2.4, 20, 1), madeiraVelha);
  caixaAgua.position.set(P.x - 6.3, N * H + 1.6 + 1.2, P.z - 3.3); junto(caixaAgua);
  const tampa = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.8, 20), madeiraVelha); tampa.position.set(P.x - 6.3, N * H + 1.6 + 2.8, P.z - 3.3); junto(tampa);
  for (let i = 0; i < 3; i++) { const aro = new THREE.Mesh(new THREE.TorusGeometry(1.33 + i * 0.03, 0.025, 4, 24), metal); aro.rotation.x = Math.PI / 2; aro.position.set(P.x - 6.3, N * H + 1.9 + i * 0.8, P.z - 3.3); junto(aro); }
  for (const [dx, dz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
    const pe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.6, 0.14), metal); pe.position.set(P.x - 6.3 + dx, N * H + 0.8, P.z - 3.3 + dz); junto(pe);
  }
  solidos.push({ min: V(P.x - 7.7, N * H, P.z - 4.7), max: V(P.x - 4.9, N * H + 4.4, P.z - 1.9) });

  // ---------------------------------------------------------------- escadas derrubadas
  // um lance de escada de concreto num sistema próprio (x = para a frente, subindo), depois girado e posto no lugar
  function lanceCaido(pos, rotY, incl, giro, nDeg, larg, run = 0.28, rise = 0.19, quebraFim = true, quebraInicio = false) {
    const matriz = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(giro, rotY, incl, 'YZX')), V(1, 1, 1));
    for (let i = 0; i < nDeg; i++) {
      const pontaFim = quebraFim && i >= nDeg - 2, pontaIni = quebraInicio && i <= 1;
      if ((pontaFim || pontaIni) && rnd() < 0.4) continue;                        // degraus que se soltaram
      if (rnd() < 0.12) continue;
      const corte = pontaFim || pontaIni ? 0.4 + rnd() * 0.45 : 0.85 + rnd() * 0.15; // degraus lascados nas pontas
      const za = -larg / 2 + (rnd() < 0.5 ? 0 : larg * (1 - corte)), zb = za + larg * corte;
      // cada degrau um pouco torto (o concreto rachou entre eles)
      const cx = (i + 0.5) * run, cy = (i + 0.5) * rise, cz = (za + zb) / 2;
      const torto = new THREE.Matrix4().makeTranslation(cx, cy, cz).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rnd() - 0.5) * 0.18, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.14))).multiply(new THREE.Matrix4().makeTranslation(-cx, -cy, -cz));
      caixa(i * run, i * rise - 0.12, za, (i + 1) * run, (i + 1) * rise, zb, M.chao, { solida: false, lados: LAJE, matriz: matriz.clone().multiply(torto), escuro: true });
    }
    // a laje de baixo da escada, inclinada, com a ponta lascada
    const ang = Math.atan2(rise, run), comp = Math.hypot(nDeg * run, nDeg * rise);
    const g = extrudar(contornoQuebrado(comp, larg, 0.12).map(([a, b]) => [a + comp / 2, b]), 0.16);
    g.applyMatrix4(new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, -0.28, 0, -1, 0, 0, 0, 0, 0, 1));
    g.applyMatrix4(new THREE.Matrix4().makeRotationZ(ang)); g.applyMatrix4(matriz);
    forma(g, () => M.teto, true); g.dispose();
    // ferros saindo da ponta quebrada
    for (let j = 0; j < 4; j++) {
      const z0 = -larg / 2 + 0.15 + j * (larg - 0.3) / 3, x0 = nDeg * run, y0 = nDeg * rise - 0.2;
      const pts = []; for (let k = 0; k <= 4; k++) pts.push(V(x0 + k * 0.09, y0 + k * 0.04 - k * k * 0.02 * rnd(), z0 + (rnd() - 0.5) * 0.05));
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, 0.012, 4); tg.applyMatrix4(matriz);
      junto(new THREE.Mesh(tg, ferro));
    }
  }
  // 1) dentro: o lance que caiu do 2º andar partiu em dois e não dá mais para subir:
  //    um pedaço ficou pendurado na beirada do buraco, quase em pé, e o outro tombou em cima do entulho
  {
    const zc = b2z + 0.1;
    lanceCaido(V(BUR[2].x0 + 1.05, 2 * H - 2.35, zc), Math.PI, 0.62, 0.12, 6, 1.15, 0.28, 0.19, false, true);   // o pendurado
    lanceCaido(V(b2x + 1.4, H + 0.55, zc - 0.5), 0.35, -0.3, 0.42, 7, 1.15, 0.28, 0.19, true, true);           // o tombado no entulho
    lanceCaido(V(b2x - 1.6, H + 0.2, zc + 1.4), 2.6, -0.15, 1.3, 3, 1.0, 0.28, 0.19, true, true);              // um pedacinho solto
  }
  // 2) fora: um lance inteiro caído de lado em cima do monte de entulho do lado que desabou
  lanceCaido(V(X1 + 1.6, 1.1, P.z + 2.8), -0.7, -0.42, 0.55, 12, 1.15);
  lanceCaido(V(X1 + 5.6, 0.5, P.z - 4.6), 2.3, -0.2, -0.9, 7, 1.1);
  // 3) térreo: um pedaço de escada tombado perto do primeiro buraco
  lanceCaido(V(b1x + 2.0, 0.55, b1z + 1.9), 2.2, -0.5, 1.15, 6, 1.0);
  // 4) o lance da escada de incêndio que caiu, deitado no chão embaixo dela
  {
    const matriz = new THREE.Matrix4().compose(V(X0 - E / 2 - 2.0, 0.35, P.z - 4.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.25, 0.35, 0.12, 'YZX')), V(1, 1, 1));
    const pecaFerro = (geo, x, y, z, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), V(1, 1, 1))); geo.applyMatrix4(matriz); junto(new THREE.Mesh(geo, metal)); };
    const ang = Math.atan2(H, 2.8), comp = Math.hypot(2.8, H);
    for (const z of [-0.25, 0.25]) pecaFerro(new THREE.BoxGeometry(comp, 0.18, 0.03), 1.4, H / 2, z, ang);
    for (let i = 1; i < 14; i++) pecaFerro(new THREE.BoxGeometry(0.18, 0.02, 0.5), i * 2.8 / 14, i * H / 14, 0);
    solidos.push({ min: V(X0 - E / 2 - 3.6, 0, P.z - 5.4), max: V(X0 - E / 2 - 0.6, 0.35, P.z - 3.0) });
  }

  juntarTudo();
  fechar();

  // ---------------------------------------------------------------- móveis e coisas (modelos do Poly Haven)
  // [nome, x, z, andar (0 = térreo), giro, tombo, sólido?]
  const COISAS = [
    ['Sofa_01', 4.8, -3.8, 0, 2.6, 'costas', true], ['metal_office_desk', -0.2, -3.9, 0, 0.35, 'virado', true],
    ['drawer_cabinet', 7.5, -0.8, 0, 1.4, 'frente', true], ['old_bed_frame', 5.8, 3.6, 0, 1.6, 'deitado', true],
    ['SchoolDesk_01', 2.2, -1.2, 0, 0.9, 'deitado', true], ['SchoolChair_01', 3.2, -0.1, 0, 1.7, 'deitado', false],
    ['SchoolChair_01', -1.7, -2.1, 0, 4.0, 'virado', false], ['WoodenChair_01', 0.9, -5.0, 0, 2.0, 'deitado', false],
    ['metal_trash_can', 7.4, -4.9, 0, 0.8, 'deitado', false], ['old_tyre', -8.0, -5.0, 0, 0, 'em pé', false],
    ['old_tyre', 1.2, 2.3, 0, 1.0, 'deitado', false], ['television_02', 5.6, -2.0, 0, 3.6, 'frente', false],
    ['cardboard_box_01', -1.2, 0.0, 0, 0.4, 'em pé', false], ['cardboard_box_01', -0.7, 0.2, 0, 1.9, 'deitado', false],
    ['cardboard_box_01', 4.0, 2.6, 0, 2.5, 'virado', false], ['wooden_crate_01', -3.0, -5.2, 0, 0.2, 'em pé', false],
    ['plastic_crate_01', 2.6, -4.7, 0, 1.2, 'virado', false], ['trashbag', 0.5, 0.0, 0, 0, 'em pé', false],
    ['trashbag', 0.9, -0.3, 0, 2.0, 'em pé', false], ['trashbag', -8.0, -1.2, 0, 1.0, 'em pé', false],
    ['metal_jerrycan', 7.6, 2.0, 0, 0.7, 'deitado', false],
    // 1º andar
    ['metal_office_desk', 5.5, 3.8, 1, 3.3, 'em pé', true], ['SchoolChair_01', 6.2, 2.9, 1, 0.8, 'deitado', false],
    ['drawer_cabinet', -8.1, -1.0, 1, 1.57, 'frente', true], ['Sofa_01', 6.0, -3.6, 1, 0.2, 'em pé', true],
    ['cardboard_box_01', 0.5, -5.0, 1, 0.4, 'deitado', false], ['television_02', 1.5, 4.9, 1, 0.9, 'deitado', false],
    ['trashbag', -1.0, 3.2, 1, 0.3, 'em pé', false], ['SchoolDesk_01', -0.5, 1.2, 1, 2.0, 'virado', true],
    // 2º andar
    ['old_bed_frame', -5.0, -3.2, 2, 1.4, 'em pé', true], ['WoodenChair_01', -2.0, -4.6, 2, 2.7, 'costas', false],
    ['old_tyre', 6.5, -4.5, 2, 0, 'deitado', false], ['plastic_crate_01', -6.6, 1.0, 2, 0.6, 'deitado', false],
    ['cardboard_box_01', -1.2, 3.5, 2, 0.4, 'virado', false],
    // 3º andar (o último que dá para chegar pela escada)
    ['SchoolDesk_01', -3.5, -3.0, 3, 0.5, 'deitado', true], ['SchoolChair_01', -2.6, -4.0, 3, 2.4, 'em pé', false],
    ['trashbag', -6.5, -4.6, 3, 0.2, 'em pé', false], ['metal_trash_can', 0.5, -1.5, 3, 1.8, 'deitado', false],
  ];
  // as coisas soltas (as que não são sólidas) dá para pegar: o nome que aparece no jogo
  const NOMES = {
    trashbag: 'Saco de lixo', cardboard_box_01: 'Caixa de papelão', plastic_crate_01: 'Caixote de plástico', old_tyre: 'Pneu velho',
    television_02: 'Televisão velha', metal_trash_can: 'Lata de lixo', SchoolChair_01: 'Cadeira da escola', WoodenChair_01: 'Cadeira de madeira',
  };
  const TOMBO = { 'em pé': [0, 0], deitado: [0, Math.PI / 2], virado: [Math.PI, 0], costas: [-Math.PI / 2, 0], frente: [Math.PI / 2, 0] };
  // cada prédio com os seus móveis e coisas: os lugares, os giros e os tombos mudam, umas coisas somem,
  // as coisas soltas trocam de tipo, e entram umas a mais em lugares sorteados
  function coisasDoPredio() {
    if (!diferente) return COISAS;
    const SOLTAS = ['trashbag', 'cardboard_box_01', 'old_tyre', 'television_02', 'SchoolChair_01'], JEITOS = Object.keys(TOMBO);
    const LEVES = ['Sofa_01', 'metal_office_desk', 'SchoolDesk_01'];
    const dentroX = P.largura / 2 - 1.0, dentroZ = P.fundo / 2 - 1.0;
    const preso = (v, m) => Math.max(-m, Math.min(m, v));
    const lista = [];
    for (const [nome, dx, dz, k, giro, tombo, solida] of COISAS) {
      if (k >= N || rv() < 0.22) continue;
      const n = solida ? (PESADOS.includes(nome) ? LEVES[Math.floor(rv() * LEVES.length)] : nome) : SOLTAS[Math.floor(rv() * SOLTAS.length)];
      lista.push([n, preso(dx + (rv() - 0.5) * 2.4, dentroX), preso(dz + (rv() - 0.5) * 2.4, dentroZ), k, rv() * Math.PI * 2,
        solida ? tombo : JEITOS[Math.floor(rv() * JEITOS.length)], solida]);
    }
    const extras = 3 + Math.floor(rv() * 4);
    for (let i = 0; i < extras; i++) {
      lista.push([SOLTAS[Math.floor(rv() * SOLTAS.length)], (rv() * 2 - 1) * dentroX, (rv() * 2 - 1) * dentroZ, Math.floor(rv() * Math.min(4, N)),
        rv() * Math.PI * 2, JEITOS[Math.floor(rv() * JEITOS.length)], false]);
    }
    return lista;
  }
  const pegaveis = []; // as coisas que dá para pegar (ficam aqui depois de carregar)
  function carregar() {
    return carregarModelos().then(({ modelos, leves }) => {
      for (const [nome, dx, dz, k, giro, tombo, solida] of coisasDoPredio()) {
        const base = (diferente && leves[nome]) || modelos[nome]; if (!base) continue;
        const x = P.x + dx, z = P.z + dz;
        if (k > 0 && !existe(k, x, z)) continue;
        const o = base.clone(true);
        const [rx, rz] = TOMBO[tombo];
        o.rotation.set(rx, giro, rz, 'YXZ'); o.position.set(0, 0, 0); o.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(o);
        o.position.set(x - (b.min.x + b.max.x) / 2, k * H + 0.01 - b.min.y, z - (b.min.z + b.max.z) / 2);
        o.traverse((m) => {
          if (!m.isMesh) return;
          m.castShadow = true; m.receiveShadow = true;
          if (nome === 'Sofa_01') { m.material = m.material.clone(); m.material.color.setHex(0x7d7264); m.material.roughness = 1; } // sofá velho e sujo
        });
        grupo.add(o);
        if (solida) { o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o); solidos.push({ min: bb.min.clone(), max: bb.max.clone() }); }
        else if (NOMES[nome]) pegaveis.push({ nome: NOMES[nome], obj: o, onde: 'mundo', inicio: { pos: o.position.clone(), rot: o.rotation.clone() } });
      }
      return modelos; // o mundo usa os materiais destas coisas para o lixo espalhado (sem carregar as imagens de novo)
    });
  }

  // luz fraca lá dentro (o sol entra pelas janelas e pelos buracos; isto só tira o preto total)
  const luzes = op.luzes ?? 5;
  if (luzes > 0) { const l = new THREE.PointLight(0xffd9b0, 4, 10, 2); l.position.set(A.x0 + 3.5, 2.4, P.z + 2.5); grupo.add(l); }
  for (let k = 0; k <= Math.min(ULTIMO, luzes - 2); k++) {
    const l = new THREE.PointLight(0xffd9b0, 5, 12, 2); l.position.set(P.x - 2 + (k % 2) * 4, k * H + 2.5, P.z - 1); grupo.add(l);
  }

  return { malhas, carregar, pegaveis, materiais: M, centro: V(P.x, 0, P.z) };
}
