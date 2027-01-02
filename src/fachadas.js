// Os detalhes da cidade de guerra (01/01/2027, a foto de referência do dono): grupos de peças no lugar das
// caixas simples.
// - Fachadas: janelas fechadas com tábuas pregadas, aparelhos de ar-condicionado pendurados na parede e varandas
//   de concreto com grade nos andares de cima (em cima das janelas que cada casa anotou).
// - Blocos de concreto vazados quebrados espalhados pela beira das ruas.
// - Jipes militares abandonados e enferrujados no meio das ruas (servem de cobertura: seguram o corpo e as balas).
// Cada tipo de peça é desenhado uma vez só para todos (instanciamento).
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/three-extras.min.js';
import { materialPBR, desgastar } from './pbr.js';
import { texturaConcreto } from './texturasCanvas.js';
import { carregarGLB } from './arma.js';

// o Humvee, carregado uma vez só: o comprimento no eixo z (4,6 m), as rodas no chão e o meio no zero
let promessaHumvee = null;
function humvee() {
  if (!promessaHumvee) promessaHumvee = carregarGLB('modelos/carros/humvee.glb').then((gltf) => {
    const m = gltf.scene, pai = new THREE.Group(); pai.add(m);
    let bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3());
    if (sz.x > sz.z) { m.rotation.y = Math.PI / 2; m.updateMatrixWorld(true); bb = new THREE.Box3().setFromObject(m); sz = bb.getSize(new THREE.Vector3()); }
    m.scale.multiplyScalar(4.6 / sz.z); m.updateMatrixWorld(true);
    bb = new THREE.Box3().setFromObject(m); const c = bb.getCenter(new THREE.Vector3());
    m.position.set(-c.x, -bb.min.y, -c.z); return pai;
  }).catch(() => null);
  return promessaHumvee;
}

function grelha() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#d7d4cc'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#2a2a28'; g.beginPath(); g.arc(40, 32, 20, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8a8780'; g.lineWidth = 1.4; for (let r = 4; r < 20; r += 4) { g.beginPath(); g.arc(40, 32, r, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = 'rgba(90,70,40,.35)'; g.fillRect(0, 48, 64, 16); // a ferrugem escorrida embaixo
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function criarFachadas(cena, casas, { solidos, malhasSolidas, acertaveis, ruas, altura }) {
  let s = 4242; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grupo = new THREE.Group(); grupo.name = 'fachadas'; cena.add(grupo);
  const T = texturaConcreto(0xcdc3b0, 1);
  const concreto = new THREE.MeshStandardMaterial({ map: T.map, bumpMap: T.bumpMap, bumpScale: 2, roughnessMap: T.roughnessMap, roughness: 1, color: 0xb9b1a3 }); // (02/01/2027: o concreto da foto de referência)
  const tabua = materialPBR('tabuas-cabana', { metros: 1.2, cor: 0xb09a80, local: true });
  const ferro = materialPBR('ferrugem', { metros: 1, metal: true, local: true, cor: 0x5a524c }); // (02/01/2027: ferro escuro, como a grade da foto)
  const arCond = new THREE.MeshStandardMaterial({ map: grelha(), roughness: 0.6, metalness: 0.3 });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
  const tabuas = [], aparelhos = [], varandas = [], grades = [];
  for (const c of casas) for (const j of c.janelas) {
    const ang = Math.atan2(j.nx, j.nz); // a peça olha para fora da parede
    const fora = (d) => [j.x + j.nx * d, j.z + j.nz * d];
    const r = rnd();
    if (r < 0.28) {
      // tábuas pregadas: 3 ou 4, tortas, por cima da janela
      const n = 3 + (rnd() < 0.5 ? 1 : 0);
      for (let k = 0; k < n; k++) { const [x, z] = fora(0.17 + k * 0.012); tabuas.push({ x, y: j.y - 0.45 + k * 0.3 + (rnd() - 0.5) * 0.08, z, ang, giro: (rnd() - 0.5) * 0.5, larg: j.larg * (1.05 + rnd() * 0.2) }); }
    } else if (r < 0.5) {
      // o ar-condicionado: embaixo da janela, um pouco para o lado
      const lado = (rnd() < 0.5 ? -1 : 1) * j.larg * 0.25, [x, z] = fora(0.32);
      aparelhos.push({ x: x + j.nz * lado, y: j.y - 0.95, z: z - j.nx * lado, ang });
    }
    // a varanda: nos andares de cima da frente, em parte das janelas
    if (j.andar >= 1 && rnd() < 0.45) {
      const [x, z] = fora(0.13 + 0.55);
      varandas.push({ x, y: j.y - 0.6, z, ang, larg: j.larg + 0.8 });
    }
  }
  const instanciar = (geo, mat, lista, fn, sombra = true) => {
    if (!lista.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach((o, k) => { fn(o); im.setMatrixAt(k, M.compose(P, Q, S)); });
    im.castShadow = sombra; im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im); acertaveis.push(im); return im;
  };
  instanciar(new THREE.BoxGeometry(1, 0.2, 0.035), tabua, tabuas, (o) => { P.set(o.x, o.y, o.z); Q.setFromEuler(E.set(0, o.ang, o.giro)); S.set(o.larg, 1, 1); });
  // o aparelho: a caixa com a grelha do ventilador na frente e os dois suportes
  const geoAr = mergeGeometries([new THREE.BoxGeometry(0.82, 0.56, 0.3), new THREE.BoxGeometry(0.04, 0.04, 0.42).translate(-0.3, -0.3, -0.06), new THREE.BoxGeometry(0.04, 0.04, 0.42).translate(0.3, -0.3, -0.06)].map((g) => g.toNonIndexed()));
  instanciar(geoAr, arCond, aparelhos, (o) => { P.set(o.x, o.y, o.z); Q.setFromEuler(E.set(0, o.ang, 0)); S.set(1, 1, 1); });
  // a varanda: a laje com as mãos-francesas embaixo, e a grade de ferro em volta
  const geoLaje = mergeGeometries([new THREE.BoxGeometry(1, 0.16, 1.1), new THREE.BoxGeometry(0.1, 0.35, 0.7).translate(-0.42, -0.24, -0.15), new THREE.BoxGeometry(0.1, 0.35, 0.7).translate(0.42, -0.24, -0.15)].map((g) => g.toNonIndexed()));
  instanciar(geoLaje, concreto, varandas, (o) => { P.set(o.x, o.y, o.z); Q.setFromEuler(E.set(0, o.ang, 0)); S.set(o.larg, 1, 1); });
  const barras = [new THREE.BoxGeometry(1, 0.04, 0.04).translate(0, 0.95, 0.52)];
  for (let x = -0.48; x <= 0.48; x += 0.08) barras.push(new THREE.BoxGeometry(0.018, 0.9, 0.018).translate(x, 0.5, 0.52));
  for (const sx of [-0.5, 0.5]) { barras.push(new THREE.BoxGeometry(0.04, 0.04, 1.05).translate(sx, 0.95, 0)); for (let z = -0.45; z <= 0.5; z += 0.15) barras.push(new THREE.BoxGeometry(0.018, 0.9, 0.018).translate(sx, 0.5, z)); }
  const geoGrade = mergeGeometries(barras.map((g) => g.toNonIndexed()));
  instanciar(geoGrade, ferro, varandas, (o) => { P.set(o.x, o.y + 0.08, o.z); Q.setFromEuler(E.set(0, o.ang, 0)); S.set(o.larg, 1, 1); });

  // ---- blocos de concreto vazados (uns inteiros, uns quebrados ao meio) na beira das ruas
  const blocos = [];
  for (const rua of ruas) for (let i = 2; i < rua.pts.length - 1; i += 3) {
    if (rnd() > 0.55) continue;
    const a = rua.pts[i], b = rua.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, lado = rnd() < 0.5 ? -1 : 1;
    const off = rua.larg / 2 + 0.3 + rnd() * 1.5, x0 = a.x - dz / L * off * lado, z0 = a.z + dx / L * off * lado;
    const n = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) blocos.push({ x: x0 + (rnd() - 0.5) * 1.6, z: z0 + (rnd() - 0.5) * 1.6, ang: rnd() * 6.28, tomba: rnd() < 0.3, meio: rnd() < 0.35 });
  }
  const geoBloco = mergeGeometries([
    new THREE.BoxGeometry(0.4, 0.2, 0.03).translate(0, 0, 0.085), new THREE.BoxGeometry(0.4, 0.2, 0.03).translate(0, 0, -0.085),
    new THREE.BoxGeometry(0.03, 0.2, 0.2).translate(-0.185, 0, 0), new THREE.BoxGeometry(0.03, 0.2, 0.2).translate(0.185, 0, 0), new THREE.BoxGeometry(0.03, 0.2, 0.2),
  ].map((g) => g.toNonIndexed()));
  const matBloco = new THREE.MeshStandardMaterial({ map: T.map, bumpMap: T.bumpMap, bumpScale: 1.5, roughness: 1, color: 0xb8b4ac });
  instanciar(geoBloco, matBloco, blocos, (o) => { P.set(o.x, altura(o.x, o.z) + (o.tomba ? 0.2 : 0.1), o.z); Q.setFromEuler(E.set(o.tomba ? Math.PI / 2 : 0, o.ang, 0)); S.set(o.meio ? 0.55 : 1, 1, 1); });

  const jipes = [];
  // nas ruas do meio: 5 jipes, atravessados, perto das barricadas
  for (const [ir, fr] of [[1, 0.12], [1, 0.58], [2, 0.33], [3, 0.8], [6, 0.35]]) {
    const rua = ruas[ir]; if (!rua) continue;
    const i = Math.floor(fr * (rua.pts.length - 2)), a = rua.pts[i], b = rua.pts[i + 1];
    const ang = Math.atan2(b.x - a.x, b.z - a.z) + 0.5 + rnd() * 0.5;
    const j = criarJipe(); j.position.set(a.x, altura(a.x, a.z), a.z); j.rotation.y = ang; grupo.add(j); j.updateMatrixWorld(true);
    j.traverse((o) => { if (o.isMesh) { acertaveis.push(o); malhasSolidas.push(o); } });
    const bb = new THREE.Box3().setFromObject(j); solidos.push({ min: bb.min.clone().setY(bb.min.y), max: bb.max.clone().setY(bb.min.y + 1.6) });
    jipes.push(j);
  }
  return { grupo, jipes, quantos: { tabuas: tabuas.length, aparelhos: aparelhos.length, varandas: varandas.length, blocos: blocos.length, jipes: jipes.length } };
}

const enferrujados = new Map();
function enferrujar(m) {
  if (!enferrujados.has(m)) {
    const r = m.clone();
    if (r.color) r.color.multiply(new THREE.Color(0x8a6a52)).multiplyScalar(0.75);
    r.roughness = Math.max(r.roughness ?? 0.8, 0.82); r.metalness = Math.min(r.metalness ?? 0.3, 0.35); r.envMapIntensity = 0.5;
    desgastar(r, { forca: 1.6, metalico: true, escala: 2.5 });
    enferrujados.set(m, r);
  }
  return enferrujados.get(m);
}
// ---- o jipe militar abandonado e enferrujado (também usado no beco do começo, src/beco.js)
export function criarJipe() {
const ferro = materialPBR('ferrugem', { metros: 1, metal: true, local: true });
  const g = new THREE.Group();
  const tinta = new THREE.MeshStandardMaterial({ color: 0x4a4c36, metalness: 0.55, roughness: 0.75 }); desgastar(tinta, { forca: 1.2, metalico: true, escala: 3 });
  const pneu = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.95 });
  const caixa = (mat, lx, ly, lz, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  caixa(tinta, 1.9, 0.55, 4.2, 0, 0.95, 0);                      // a carroceria
  caixa(tinta, 1.85, 0.3, 1.5, 0, 1.33, 1.25, -0.06);             // o capô
  caixa(ferro, 1.95, 0.35, 0.18, 0, 0.82, 2.15);                   // a grade da frente, enferrujada
  caixa(ferro, 1.8, 0.08, 1.2, 0, 1.92, 0.38, 0.35);               // o para-brisa tombado (só a moldura)
  for (const sx of [-0.9, 0.9]) { caixa(ferro, 0.06, 1.0, 0.06, sx, 1.7, -0.4); caixa(ferro, 0.06, 1.0, 0.06, sx, 1.7, -1.9); }
  caixa(ferro, 1.86, 0.06, 0.06, 0, 2.2, -0.4); caixa(ferro, 1.86, 0.06, 0.06, 0, 2.2, -1.9); caixa(ferro, 0.06, 0.06, 1.5, -0.9, 2.2, -1.15); caixa(ferro, 0.06, 0.06, 1.5, 0.9, 2.2, -1.15); // o santantônio
  caixa(ferro, 1.6, 0.4, 0.9, 0, 1.4, -1.6);                        // os bancos queimados
  const roda = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 16); roda.rotateZ(Math.PI / 2);
  [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.35], [0.95, -1.35]].forEach(([x, z], k) => { const m = new THREE.Mesh(roda, pneu); m.position.set(x, k === 1 ? 0.32 : 0.45, z); if (k === 1) m.scale.set(1, 0.75, 1); m.castShadow = true; g.add(m); }); // (um pneu furado: o jipe fica torto)
  const estepe = new THREE.Mesh(roda, pneu); estepe.rotation.y = Math.PI / 2; estepe.position.set(0, 1.2, -2.2); g.add(estepe);
  g.rotation.z = 0.05;
  // (01/01/2027) o Humvee realista (HMMWV M998A1, de 42manako, CC BY 4.0) entra no lugar das caixas quando carrega
  humvee().then((h) => {
    if (!h) return;
    for (const o of [...g.children]) o.visible = false;
    // (02/01/2027, a foto de referência: o Humvee abandonado, queimado e enferrujado) a pintura escurece para ferrugem
    const c = h.clone(true); c.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material = enferrujar(o.material); } });
    g.add(c);
  });
  return g;
}
