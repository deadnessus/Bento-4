// O mundo cheio de coisas: pedregulhos, pedras, pedrinhas, galhos secos, plantas do deserto, capim
// e lixo (sacos, caixas, caixotes, pneus, televisões e cadeiras iguais aos de dentro do prédio, latas
// enferrujadas, galões, tábuas, pedaços de concreto e barris).
// Tudo usa instanciamento (InstancedMesh): cada forma é desenhada de uma vez só, repetida em lugares,
// tamanhos, giros e tons diferentes. Assim milhares de coisas pesam quase o mesmo que uma.
//
// São três camadas:
//  1. Longe: pedregulhos, arbustos e capim pelo deserto todo (1,3 km x 1,3 km), divididos em quadrados
//     de 256 m; só os quadrados perto da câmera são desenhados (os longe já sumiram na névoa).
//  2. Perto: num raio de 90 m em volta do jogador, muito mais coisa (pedrinhas, pedras, plantas, galhos
//     e lixo). O chão é dividido em quadradinhos de 8 m e cada um sempre sorteia as mesmas coisas, então
//     nada "anda" no chão quando você se mexe.
//  3. Prédio: um monte de destroços e lixo em volta do prédio em ruínas.
//
// Modelos de verdade do Poly Haven (CC0; os créditos estão em modelos/LEIA.txt), reduzidos para repetir
// aos milhares, e os modelos das coisas do prédio. Até eles chegarem, nada aparece.
import * as THREE from 'three';
import { balancar } from './vento.js';
import { materialPBR } from './pbr.js';
import { mapasCapim } from './mapas.js';
import { GLTFLoader, mergeGeometries } from '../vendor/three-extras.min.js';

const QUADRADO = 256;   // tamanho de cada pedaço do mundo (camada de longe), em metros
const ALCANCE = 640;    // a camada de longe vai de -640 a 640 m nos dois sentidos
const VE_ATE = 230;     // os pedaços mais longe que isso da câmera não são desenhados
const CEL = 8, RAIO_CEL = 11; // camada de perto: quadradinhos de 8 m, até 11 quadradinhos (uns 90 m)

const ARQUIVOS = {
  pedregulho1: 'modelos/espalhados/pedregulho-1.glb', pedregulho2: 'modelos/espalhados/pedregulho-2.glb',
  pedregulho3: 'modelos/espalhados/pedregulho-3.glb', pedras: 'modelos/espalhados/pedras.glb',
  galhos: 'modelos/espalhados/galhos-secos.glb', suculenta: 'modelos/espalhados/planta-suculenta.glb',
  lixo: 'modelos/espalhados/lixo.glb', lata: 'modelos/espalhados/lata.glb', galaoPlastico: 'modelos/espalhados/galao-plastico.glb',
};

// sorteio sempre igual (o mundo sai igual toda vez que o jogo abre)
function sorteio(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ruido = (x, y, z, s) => Math.sin(x * 4.1 + s) * Math.cos(y * 3.7 - s * 1.3) * Math.sin(z * 4.7 + s * 0.7);

// ---------- formas: { partes: [{ geo, mat }], caixa } com o meio em x = z = 0, a base em y = 0 e 1 m de largura
function limpar(g) {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.index) { const n = g.attributes.position.count, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
  g.morphAttributes = {};
  return g;
}
function normalizar(partes) {
  const caixa = new THREE.Box3();
  for (const p of partes) { p.geo.computeBoundingBox(); caixa.union(p.geo.boundingBox); }
  const esc = 1 / Math.max(caixa.max.x - caixa.min.x, caixa.max.z - caixa.min.z, 1e-3);
  const cx = (caixa.min.x + caixa.max.x) / 2, cz = (caixa.min.z + caixa.max.z) / 2, y0 = caixa.min.y;
  for (const p of partes) { p.geo.translate(-cx, -y0, -cz); p.geo.scale(esc, esc, esc); p.geo.computeBoundingBox(); p.geo.computeBoundingSphere(); }
  const c = new THREE.Box3(); for (const p of partes) c.union(p.geo.boundingBox);
  // pontos de apoio: uns 80 pontos da própria forma, para achar o ponto que encosta no chão depois de girar
  // (a caixa em volta da forma, girada, desce mais que a forma e deixava a coisa flutuando)
  const apoio = [];
  for (const p of partes) {
    const pos = p.geo.attributes.position, passo = Math.max(1, Math.floor(pos.count * partes.length / 80));
    for (let i = 0; i < pos.count; i += passo) apoio.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
  }
  return { partes, caixa: c, apoio };
}
// de um objeto carregado: junta as malhas que usam o mesmo material
function formaDe(obj) {
  obj.updateMatrixWorld(true);
  const inv = obj.matrixWorld.clone().invert(), porMat = new Map(), m4 = new THREE.Matrix4();
  obj.traverse((m) => {
    if (!m.isMesh) return;
    const g = limpar(m.geometry.clone()); g.applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld));
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!porMat.has(mat)) porMat.set(mat, []); porMat.get(mat).push(g);
  });
  const partes = [...porMat].map(([mat, gs]) => ({ mat, geo: gs.length > 1 ? mergeGeometries(gs) : gs[0] }));
  return normalizar(partes);
}
const formaSimples = (geo, mat) => normalizar([{ geo: limpar(geo), mat }]);

// ---------- formas feitas pelo código: capim, arbusto de longe, tábua, concreto e barril
function geoCapim() {
  // 3 placas em pé, cruzadas como uma estrela; o mapa alfa recorta as folhas em cada uma
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI, dx = Math.cos(a) * 0.5, dz = Math.sin(a) * 0.5, b = pos.length / 3;
    pos.push(-dx, 0, -dz, dx, 0, dz, dx, 0.9, dz, -dx, 0.9, -dz);
    for (let k = 0; k < 4; k++) nor.push(0, 1, 0); // luz de cima, igual dos dois lados (folhas finas)
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
function geoConcreto(semente) {
  // um pedaço de laje quebrado: mais divisões, beiradas lascadas e um canto arrancado
  const g = new THREE.BoxGeometry(1, 0.35, 0.8, 6, 2, 5), p = g.attributes.position;
  const fino = (x, y, z, s) => ruido(x * 2.3, y * 2.3, z * 2.3, s) * 0.5 + ruido(x * 5.1, y * 5.1, z * 5.1, s + 9) * 0.25;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const borda = Math.max(Math.abs(x) / 0.5, Math.abs(z) / 0.4);
    x += 0.14 * ruido(x, y, z, semente) + 0.06 * fino(x, y, z, semente);
    z += 0.12 * ruido(y, z, x, semente + 2) + 0.06 * fino(z, x, y, semente);
    y += 0.08 * fino(x, z, y, semente + 1) - (borda > 0.8 ? 0.1 * (borda - 0.8) / 0.2 * (0.6 + 0.4 * ruido(x, 0, z, semente + 5)) : 0);
    if (x > 0.2 && z > 0.15) { x -= (x - 0.2) * 0.6; z -= (z - 0.15) * 0.5; } // canto arrancado
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// so: só estes tipos (pelo nome; por exemplo ['capim']). Sem "so", todos.
export function criarEspalhados(cena, { livre, altura, solidos, malhasSolidas, acertaveis, predio, modelosPredio, materiaisPredio = {}, densidade = 1, so = null, ruas = null }) {
  // ruas: uma função que sorteia um ponto em cima das ruas e da praça ({x, z}); nelas vai a camada 4 (muito lixo,
  // destroços, pedras e plantas), pedida com 'rua' na lista "so"
  const usa = (T) => !so || so.includes(T.nome) || (T.rua && so.includes('rua'));
  const soCapim = !!so && so.every((n) => n === 'capim');
  const grupo = new THREE.Group(); grupo.name = 'espalhados'; cena.add(grupo);
  const info = { total: 0, contagem: {}, pronto: false };
  const pedacos = [];
  // as coisas das ruas: são muitas (a cidade enche o vale) e pequenas; só as de perto vão para a placa de vídeo
  // (desde 28/12/2026: travava). A lista toda fica guardada e é refeita quando a câmera anda uns 15 m.
  const malhasRua = [], VE_RUA = 130;
  let ruaX = 1e9, ruaZ = 1e9;
  let camadas = []; // camada de perto
  // o que dá para atravessar: só o capim, as plantinhas e as pedrinhas miúdas. O resto (lixo, destroços, pedras,
  // tábuas, galhos, latas e galões) é sólido: o jogador para nele, ou sobe se for baixinho (28/12/2026)
  const PASSA = new Set(['capim', 'planta', 'suculenta', 'pedrinha', 'rua-pedrinha', 'rua-planta']);
  const bloqueia = (T) => T.solido || !PASSA.has(T.nome);
  const caixaDe = (forma, m) => {
    const b = forma.caixa.clone().applyMatrix4(m), mx = (b.max.x - b.min.x) * 0.12, mz = (b.max.z - b.min.z) * 0.12;
    return { min: new THREE.Vector3(b.min.x + mx, b.min.y, b.min.z + mz), max: new THREE.Vector3(b.max.x - mx, b.max.y * 0.95 + b.min.y * 0.05, b.max.z - mz) };
  };
  let solidosPerto = []; // as caixas da camada de perto (trocadas quando ela é enchida de novo)
  let celAtual = '';

  const carregador = new GLTFLoader();
  const carregar = (url) => carregador.loadAsync(url).then((g) => g.scene).catch(() => null);
  // espera também as coisas do prédio: o lixo espalhado usa os materiais delas (as imagens não são carregadas duas vezes)
  const pronto = Promise.all([
    // só o capim: não precisa carregar os arquivos das pedras, plantas e lixo (o capim é feito pelo jogo)
    Promise.all(Object.entries(soCapim ? {} : ARQUIVOS).map(([k, u]) => carregar(u).then((s) => [k, s]))).then(Object.fromEntries),
    (modelosPredio || Promise.resolve({})).catch(() => ({})),
  ]).then(([M, P]) => { montar(M, P || {}); info.pronto = true; });

  function montar(M, P) {
    const fosco = (r = 0.95, dupla = false) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: r, metalness: 0, side: dupla ? THREE.DoubleSide : THREE.FrontSide });
    const F = {};
    for (const k of ['pedregulho1', 'pedregulho2', 'pedregulho3', 'lata', 'galaoPlastico']) if (M[k]) F[k] = formaDe(M[k]);
    // as pedras, as plantas e os galhos do Poly Haven vêm vários num arquivo só, lado a lado:
    // cada um vira uma forma diferente
    const cada = (cena) => { const r = []; if (cena) cena.traverse((o) => { if (o.isMesh) r.push(formaDe(o)); }); return r; };
    F.pedrinhas = cada(M.pedras); F.suculentas = cada(M.suculenta); F.galhosSecos = cada(M.galhos);
    // as coisas de dentro do prédio: a forma é a versão leve (modelos/espalhados/lixo.glb, sem imagens) e o
    // material é o mesmo que o prédio já carregou (achado pelo nome do material)
    if (M.lixo) for (const k of ['trashbag', 'cardboard_box_01', 'old_tyre', 'television_02', 'SchoolChair_01', 'metal_jerrycan']) {
      const o = M.lixo.getObjectByName(k), orig = P[k]; if (!o || !orig) continue;
      const mats = new Map(); orig.traverse((m) => { if (m.isMesh) for (const x of [].concat(m.material)) mats.set(x.name, x); });
      const f = formaDe(o); f.partes.forEach((pt) => { pt.mat = mats.get(pt.mat.name) || [...mats.values()][0] || pt.mat; }); F[k] = f;
    }
    // capim: mapa alfa (recorta as folhas) e mapa de cor (base escura, ponta clara), desenhados pelo jogo
    const mc = mapasCapim();
    F.capim = formaSimples(geoCapim(), balancar(new THREE.MeshStandardMaterial({ map: mc.cor, alphaMap: mc.alfa, alphaTest: 0.5, roughness: 1, metalness: 0, side: THREE.DoubleSide }), 0.16));
    // as plantas e os galhos secos também balançam (um material próprio, para não balançar o que divide o material)
    for (const f of [...F.suculentas, ...F.galhosSecos]) for (const pt of f.partes || []) pt.mat = balancar(pt.mat.clone(), F.galhosSecos.includes(f) ? 0.05 : 0.09);
    F.tabua = formaSimples(new THREE.BoxGeometry(1.7, 0.045, 0.2), materialPBR('tabuas', { metros: 1.2 }));
    // o concreto quebrado usa o material do entulho do prédio ("Rubble", já carregado e aprovado)
    // cópia do material (as mesmas imagens, sem carregar de novo), sem as cores por vértice que o prédio usa
    const matConcreto = materiaisPredio.entulho ? materiaisPredio.entulho.clone() : fosco(0.95);
    matConcreto.vertexColors = false; matConcreto.color.set(0xffffff); // o tom vem só da lista cinzas (não contar duas vezes)
    F.concreto = [1.3, 2.2, 3.7, 5.1].map((s) => formaSimples(geoConcreto(s), matConcreto));
    F.barril = formaSimples(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14), materialPBR('ferrugem', { metros: 1, metal: true }));
    const tem = (...ks) => ks.flatMap((k) => F[k] || []).filter(Boolean);
    const pedregulhos = tem('pedregulho1', 'pedregulho2', 'pedregulho3');
    const pedrinhas = F.pedrinhas.length ? F.pedrinhas : pedregulhos;
    const lixoPredio = tem('trashbag', 'cardboard_box_01', 'old_tyre', 'television_02', 'SchoolChair_01');
    const lixoNovo = tem('lata', 'galaoPlastico', 'metal_jerrycan');
    const claros = [0xffffff, 0xf2ebe2, 0xe0d8cc, 0xd2c8bb]; // tons por cima da textura
    const cinzas = [0xb9b3aa, 0xa8a399, 0xc4bfb5, 0x9d978d]; // tons por cima do material do entulho
    const rocha = [0xa9aeb2, 0xb3b5b4, 0x9fa5aa, 0xbdbcb8]; // tons acinzentados por cima da rocha laranja: ficam bege-acinzentadas, como o chão

    // ---------- os tipos
    // jeito: 'pedra' (gira em qualquer sentido, um pouco enterrada), 'emPe' (só gira em volta de si),
    //        'deitado' (tábua), 'tombado' (lixo: muitas vezes caído de lado)
    const CAPIM = [0xb59f6a, 0xa38f5c, 0xc2ad78, 0x8f8455, 0x8c8a4c, 0x9a9150];
    const MADEIRA = [0xffffff, 0xe8ddd0, 0xd8c8b8]; // tons por cima da foto das tábuas
    const LONGE = [
      { nome: 'pedregulho', formas: pedregulhos, densidade: 3, tam: [1.0, 3.2], jeito: 'pedra', cores: rocha, solido: true, sombra: true, grupos: 0.5 },
      { nome: 'planta', formas: tem('suculentas').slice(0, 3), densidade: 8, tam: [0.35, 0.9], jeito: 'emPe', cores: claros, grupos: 0.7 },
      { nome: 'galhos', formas: tem('galhosSecos').slice(-1), densidade: 1.2, tam: [1.0, 2.0], jeito: 'emPe', cores: claros, grupos: 0.6 },
      { nome: 'capim', formas: [F.capim], densidade: 45, tam: [0.3, 0.65], jeito: 'emPe', cores: CAPIM, grupos: 0.85, semSombra: true },
    ].filter((T) => T.formas.length && usa(T));
    const PERTO = [
      { nome: 'capim', formas: [F.capim], por: 9, tam: [0.3, 0.65], jeito: 'emPe', cores: CAPIM, semSombra: true },
      { nome: 'pedrinha', formas: pedrinhas.slice(0, 3), por: 4, tam: [0.06, 0.32], jeito: 'pedra', cores: claros },
      { nome: 'pedra', formas: pedregulhos, por: 0.25, tam: [0.3, 0.8], jeito: 'pedra', cores: rocha },
      { nome: 'suculenta', formas: tem('suculentas').slice(0, 5), por: 1.2, tam: [0.3, 0.8], jeito: 'emPe', cores: claros },
      { nome: 'galhos', formas: tem('galhosSecos'), por: 0.09, tam: [0.9, 1.9], jeito: 'emPe', cores: claros },
      { nome: 'lata', formas: tem('lata'), por: 0.05, tam: [0.12, 0.16], jeito: 'tombado', cores: claros },
      { nome: 'galao', formas: tem('galaoPlastico', 'metal_jerrycan'), por: 0.05, tam: [0.25, 0.4], jeito: 'tombado', cores: claros },
      { nome: 'lixo-predio', formas: lixoPredio, por: 0.07, tam: [0.45, 0.8], jeito: 'tombado', cores: claros },
      { nome: 'concreto', formas: F.concreto, por: 0.08, tam: [0.3, 1.2], jeito: 'pedra', cores: cinzas },
      { nome: 'tabua', formas: [F.tabua], por: 0.05, tam: [1.0, 1.8], jeito: 'deitado', cores: MADEIRA },
    ].filter((T) => T.formas.length && usa(T));
    const PREDIO = [
      { nome: 'concreto', formas: F.concreto, n: 110, tam: [0.3, 1.6], jeito: 'pedra', cores: cinzas },
      { nome: 'tabua', formas: [F.tabua], n: 60, tam: [1.0, 2.0], jeito: 'deitado', cores: MADEIRA },
      { nome: 'lixo-predio', formas: lixoPredio, n: 70, tam: [0.45, 0.85], jeito: 'tombado', cores: claros },
      { nome: 'lixo-novo', formas: lixoNovo, n: 60, tam: [0.15, 0.4], jeito: 'tombado', cores: claros },
      { nome: 'pedrinha', formas: pedrinhas, n: 260, tam: [0.06, 0.35], jeito: 'pedra', cores: claros },
      { nome: 'barril', formas: [F.barril], n: 14, tam: [0.6, 0.6], jeito: 'emPe', cores: [0xffffff, 0xe0c8b8, 0xb8c0a8, 0xd8d0b8], solido: true, sombra: true },
    ].filter((T) => T.formas.length && usa(T));
    // nas ruas destruídas e na praça: muito lixo, destroços, pedras e plantas (camada 4)
    const RUA = ruas ? [
      { nome: 'rua-concreto', rua: true, formas: F.concreto, n: 520, tam: [0.25, 1.4], jeito: 'pedra', cores: cinzas },
      { nome: 'rua-pedrinha', rua: true, formas: pedrinhas, n: 1300, tam: [0.06, 0.35], jeito: 'pedra', cores: claros },
      { nome: 'rua-pedra', rua: true, formas: pedregulhos, n: 220, tam: [0.3, 0.9], jeito: 'pedra', cores: rocha },
      { nome: 'rua-lixo', rua: true, formas: lixoPredio, n: 260, tam: [0.45, 0.85], jeito: 'tombado', cores: claros },
      { nome: 'rua-latas', rua: true, formas: lixoNovo, n: 300, tam: [0.15, 0.4], jeito: 'tombado', cores: claros },
      { nome: 'rua-tabua', rua: true, formas: [F.tabua], n: 140, tam: [1.0, 2.0], jeito: 'deitado', cores: MADEIRA },
      { nome: 'rua-planta', rua: true, formas: tem('suculentas').slice(0, 5), n: 320, tam: [0.3, 0.8], jeito: 'emPe', cores: claros },
      { nome: 'rua-galhos', rua: true, formas: tem('galhosSecos'), n: 70, tam: [0.9, 1.9], jeito: 'emPe', cores: claros },
      { nome: 'rua-barril', rua: true, formas: [F.barril], n: 26, tam: [0.6, 0.6], jeito: 'emPe', cores: [0xffffff, 0xe0c8b8, 0xb8c0a8, 0xd8d0b8], solido: true, sombra: true },
    ].filter((T) => T.formas.length && usa(T)) : [];

    // ---------- pôr uma cópia: matriz e cor (o ponto mais baixo fica no chão, mesmo deitada)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), cor = new THREE.Color(), cant = new THREE.Vector3();
    function matriz(T, forma, x, z, tam, r) {
      const [r1, r2, r3, r4] = r;
      if (T.jeito === 'emPe') { e.set((r2 - 0.5) * 0.12, r1 * Math.PI * 2, (r3 - 0.5) * 0.12); s.set(tam * (0.85 + r2 * 0.3), tam * (0.8 + r3 * 0.4), tam * (0.85 + r4 * 0.3)); }
      else if (T.jeito === 'deitado') { e.set((r2 - 0.5) * 0.1, r1 * Math.PI * 2, (r3 - 0.5) * 0.1); s.set(tam, tam, tam); }
      else if (T.jeito === 'tombado') {
        const deita = r2 < 0.55; // mais da metade fica caída
        e.set(deita ? Math.PI / 2 * (r3 < 0.5 ? 1 : -1) : (r3 - 0.5) * 0.15, r1 * Math.PI * 2, deita && r4 < 0.3 ? Math.PI / 2 : 0); s.set(tam, tam, tam);
      } else { e.set((r2 - 0.5) * 0.6, r1 * Math.PI * 2, (r3 - 0.5) * 0.6); s.set(tam * (0.8 + r2 * 0.4), tam * (0.75 + r3 * 0.45), tam * (0.8 + r4 * 0.4)); }
      q.setFromEuler(e);
      m4.compose(p.set(0, 0, 0), q, s);
      const c = forma.caixa; let baixo = Infinity;
      for (const v of forma.apoio) { cant.copy(v).applyMatrix4(m4); if (cant.y < baixo) baixo = cant.y; }
      const enterra = T.jeito === 'pedra' ? 0.12 * s.y * (c.max.y - c.min.y) : 0;
      p.set(x, altura(x, z) - baixo - enterra, z);
      m4.compose(p, q, s);
      return m4;
    }
    const colorir = (T, r) => cor.setHex(T.cores[Math.floor(r[3] * T.cores.length) % T.cores.length]).multiplyScalar(0.88 + r[2] * 0.24);
    const sortear = (rnd, T) => ({ r: [rnd(), rnd(), rnd(), rnd()], tam: T.tam[0] + (T.tam[1] - T.tam[0]) * Math.pow(rnd(), 1.6), f: Math.floor(rnd() * T.formas.length) });
    // cria as malhas de uma lista de cópias: uma por parte de cada forma
    function malhas(T, copias, nomeExtra = '') {
      const r = [];
      T.formas.forEach((forma, fi) => {
        const minhas = copias.filter((c) => c.f === fi); if (!minhas.length) return;
        for (const parte of forma.partes) {
          const m = new THREE.InstancedMesh(parte.geo, parte.mat, minhas.length);
          m.name = T.nome + nomeExtra; m.castShadow = !!T.sombra; m.receiveShadow = !T.semSombra;
          minhas.forEach((c, i) => { m.setMatrixAt(i, c.m); m.setColorAt(i, c.cor); });
          if (T.rua) { m.userData.copias = minhas; malhasRua.push(m); }
          m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
          m.computeBoundingSphere(); m.computeBoundingBox();
          grupo.add(m); r.push(m);
          if (T.solido) { malhasSolidas.push(m); acertaveis.push(m); }
        }
        // a caixa de batida: um pouco menor que a coisa (para não bater no ar)
        if (bloqueia(T)) for (const c of minhas) solidos.push(caixaDe(forma, c.m));
        info.total += minhas.length; info.contagem[T.nome] = (info.contagem[T.nome] || 0) + minhas.length;
      });
      return r;
    }

    // ---------- 1. longe: quadrados de 256 m
    const n = Math.round(ALCANCE * 2 / QUADRADO);
    for (let ix = 0; ix < n; ix++) for (let iz = 0; iz < n; iz++) {
      const x0 = -ALCANCE + ix * QUADRADO, z0 = -ALCANCE + iz * QUADRADO, cx = x0 + QUADRADO / 2, cz = z0 + QUADRADO / 2;
      const pedaco = { cx, cz, malhas: [] };
      const dMeio = Math.hypot(cx, cz), cai = dMeio < 250 ? 1 : Math.max(0.35, 1 - (dMeio - 250) / 700);
      LONGE.forEach((T, ti) => {
        const rnd = sorteio(ix * 7919 + iz * 104729 + ti * 15485863 + 17);
        const quer = Math.round(T.densidade * (QUADRADO * QUADRADO / 10000) * cai * densidade);
        const centros = []; for (let k = 0; k < 6 + Math.floor(rnd() * 6); k++) centros.push([x0 + rnd() * QUADRADO, z0 + rnd() * QUADRADO, 4 + rnd() * 14]);
        const copias = [];
        for (let k = 0, tent = 0; k < quer && tent < quer * 4; tent++) {
          let x, z;
          if (rnd() < (T.grupos || 0)) { const c = centros[Math.floor(rnd() * centros.length)], a = rnd() * Math.PI * 2, rr = c[2] * Math.sqrt(-2 * Math.log(rnd() + 1e-6)) * 0.5; x = c[0] + Math.cos(a) * rr; z = c[1] + Math.sin(a) * rr; }
          else { x = x0 + rnd() * QUADRADO; z = z0 + rnd() * QUADRADO; }
          const sd = sortear(rnd, T);
          if (!livre(x, z, T.solido ? sd.tam * 0.6 + 0.6 : 0.2)) continue;
          copias.push({ f: sd.f, m: matriz(T, T.formas[sd.f], x, z, sd.tam, sd.r).clone(), cor: colorir(T, sd.r).clone() }); k++;
        }
        if (copias.length) pedaco.malhas.push(...malhas(T, copias));
      });
      pedacos.push(pedaco);
    }

    // ---------- 3. em volta do prédio: destroços e lixo
    if (predio) PREDIO.forEach((T, ti) => {
      const rnd = sorteio(9001 + ti * 31337), copias = [], quer = Math.round(T.n * densidade);
      for (let k = 0, tent = 0; k < quer && tent < quer * 6; tent++) {
        const a = rnd() * Math.PI * 2, rr = 13 + Math.pow(rnd(), 0.8) * 30, x = predio.x + Math.cos(a) * rr, z = predio.z + Math.sin(a) * rr;
        const sd = sortear(rnd, T);
        if (!livre(x, z, T.solido ? 0.9 : 0.25)) continue;
        copias.push({ f: sd.f, m: matriz(T, T.formas[sd.f], x, z, sd.tam, sd.r).clone(), cor: colorir(T, sd.r).clone() }); k++;
      }
      malhas(T, copias, '-predio');
    });

    // ---------- 4. nas ruas e na praça
    RUA.forEach((T, ti) => {
      const rnd = sorteio(7707 + ti * 4111), copias = [], quer = Math.round(T.n * densidade);
      for (let k = 0, tent = 0; k < quer && tent < quer * 4; tent++) {
        const pt = ruas(rnd); if (!pt) continue;
        const sd = sortear(rnd, T);
        if (!livre(pt.x, pt.z, T.solido ? 0.9 : 0.25, true)) continue;
        copias.push({ f: sd.f, m: matriz(T, T.formas[sd.f], pt.x, pt.z, sd.tam, sd.r).clone(), cor: colorir(T, sd.r).clone() }); k++;
      }
      malhas(T, copias, '-rua');
    });

    // ---------- 2. perto do jogador: as malhas já com espaço sobrando; enchidas em encher()
    camadas = PERTO.map((T) => {
      const max = Math.ceil((2 * RAIO_CEL + 1) ** 2 * T.por * densidade * 1.4 / T.formas.length) + 6;
      const porForma = T.formas.map((forma) => forma.partes.map((parte) => {
        const m = new THREE.InstancedMesh(parte.geo, parte.mat, max);
        m.name = 'perto-' + T.nome; m.receiveShadow = !T.semSombra; m.castShadow = true; m.frustumCulled = false; m.count = 0; // perto: tudo faz sombra (o capim também, recortado pelo mapa alfa)
        m.setColorAt(0, cor.set(0xffffff)); grupo.add(m); return m;
      }));
      return { T, porForma, max };
    });
    camadas.encher = (cx, cz) => {
      if (solidosPerto.length) { const tira = new Set(solidosPerto); const fica = solidos.filter((s) => !tira.has(s)); solidos.length = 0; solidos.push(...fica); }
      solidosPerto = [];
      for (const c of camadas) {
        const T = c.T, cont = T.formas.map(() => 0);
        for (let i = -RAIO_CEL; i <= RAIO_CEL; i++) for (let j = -RAIO_CEL; j <= RAIO_CEL; j++) {
          const d = Math.hypot(i, j) / RAIO_CEL; if (d > 1) continue;
          const gx = cx + i, gz = cz + j, rnd = sorteio((gx * 73856093) ^ (gz * 19349663) ^ (T.nome.length * 83492791 + Math.round(T.por * 1000)));
          const quer = T.por * densidade * (d < 0.6 ? 1 : 1 - (d - 0.6) / 0.4); // menos coisas na borda
          const k = Math.floor(quer) + (rnd() < quer % 1 ? 1 : 0);
          for (let a = 0; a < k; a++) {
            const x = (gx + rnd()) * CEL, z = (gz + rnd()) * CEL, sd = sortear(rnd, T);
            if (cont[sd.f] >= c.max || !livre(x, z, 0.25)) continue;
            const mm = matriz(T, T.formas[sd.f], x, z, sd.tam, sd.r), cc = colorir(T, sd.r);
            for (const m of c.porForma[sd.f]) { m.setMatrixAt(cont[sd.f], mm); m.setColorAt(cont[sd.f], cc); }
            if (bloqueia(T)) { const s = caixaDe(T.formas[sd.f], mm); solidos.push(s); solidosPerto.push(s); }
            cont[sd.f]++;
          }
        }
        c.porForma.forEach((ms, fi) => { for (const m of ms) { m.count = cont[fi]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } });
      }
    };
    celAtual = '';
  }

  // a cada quadro: só desenha os pedaços de longe perto da câmera, e a camada de perto segue o jogador
  const meiaDiag = QUADRADO * 0.71;
  function atualizar(cam, jogador = cam) {
    if (!info.pronto) return;
    for (const pd of pedacos) {
      const v = Math.hypot(pd.cx - cam.x, pd.cz - cam.z) < VE_ATE + meiaDiag;
      for (const m of pd.malhas) m.visible = v;
    }
    if (Math.hypot(cam.x - ruaX, cam.z - ruaZ) > 15) {
      ruaX = cam.x; ruaZ = cam.z;
      for (const m of malhasRua) {
        let k = 0;
        for (const c of m.userData.copias) {
          const e = c.m.elements;
          if (Math.hypot(e[12] - ruaX, e[14] - ruaZ) > VE_RUA) continue;
          m.setMatrixAt(k, c.m); m.setColorAt(k, c.cor); k++;
        }
        m.count = k; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    const cx = Math.floor(jogador.x / CEL), cz = Math.floor(jogador.z / CEL), k = cx + ',' + cz;
    if (k !== celAtual) { celAtual = k; camadas.encher(cx, cz); }
  }
  const perto = () => Object.fromEntries(camadas.map((c) => [c.T.nome, c.porForma.reduce((s, ms) => s + (ms[0] ? ms[0].count : 0), 0)]));
  return { atualizar, grupo, pronto, perto, get total() { return info.total; }, get contagem() { return info.contagem; } };
}
