// O acampamento de guerra na praça destruída do meio da cidade, como os acampamentos militares de verdade:
// barracas de lona verde-oliva em fileiras (barraca de duas águas, com a porta enrolada para cima, as cordas e
// as estacas), muros de sacos de areia, caixotes de munição, caixas e galões, e a barraca da enfermaria,
// bem maior que as outras (barraca de parede reta, com teto de duas águas), com a cruz verde e a placa.
// Em cada barraca tem uma cama de campanha (a cama dobrável de lona) com um soldado dormindo; na enfermaria
// são 6 camas e o médico.
// Os caixotes, a caixa de munição e o galão verde são do Poly Haven (CC0): modelos/acampamento/*.glb.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';
import { GLTFLoader, mergeGeometries } from '../vendor/three-extras.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const BARRACAS = [ // (x, z, ângulo): a porta (+z da barraca) virada para o meio da praça
  { x: -17, z: -7, ang: Math.PI / 2 }, { x: -17, z: 1, ang: Math.PI / 2 }, { x: -17, z: 9, ang: Math.PI / 2 },
  { x: 17, z: -7, ang: -Math.PI / 2 }, { x: 17, z: 1, ang: -Math.PI / 2 }, { x: 17, z: 9, ang: -Math.PI / 2 },
  { x: -7, z: 18, ang: Math.PI }, { x: 7, z: 18, ang: Math.PI },
];
export const ENFERMARIA = { x: 0, z: -15, larg: 8, comp: 12 }; // a porta (+z) virada para o meio

export function criarAcampamento(cena, { solidos, malhasSolidas, acertaveis }) {
  const baldes = new Map(); // material -> geometrias (juntadas no fim: uma chamada de desenho por material)
  const lona = materialPBR('tecido', { metros: 1.4, cor: 0x7a7a52, relevo: 0.8, side: THREE.DoubleSide });     // verde-oliva
  const lonaClara = materialPBR('tecido', { metros: 1.4, cor: 0xcfc8b0, relevo: 0.8, side: THREE.DoubleSide }); // a enfermaria
  const madeira = materialPBR('madeira', { metros: 1 });
  const metal = materialPBR('metal', { metros: 0.6, cor: 0x5a5e58, metal: true, relevo: 0.4 });
  const colchao = materialPBR('tecido', { metros: 0.8, cor: 0x8f8a68 });
  const cobertor = materialPBR('tecido', { metros: 0.6, cor: 0x5e6640 });
  const travesseiro = materialPBR('tecido', { metros: 0.5, cor: 0xd8d2c0 });
  const areia = materialPBR('tecido', { metros: 0.7, cor: 0xb8a27a, relevo: 1.2 });
  const malhas = [], retangulos = [], camas = [];
  // só a posição e a normal (a foto do material é posta pelo lugar no mundo, não precisa de uv)
  const por = (mat, g) => {
    if (!baldes.has(mat)) baldes.set(mat, []);
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    baldes.get(mat).push(n);
  };
  // um pedaço (geometria) levado para o lugar da barraca
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), um = V(1, 1, 1);
  const peca = (mat, geo, x, y, z, base, rot = null) => {
    const e = rot ? new THREE.Euler(...rot) : null;
    const local = new THREE.Matrix4().compose(V(x, y, z), e ? q.clone().setFromEuler(e) : new THREE.Quaternion(), um);
    geo.applyMatrix4(local.premultiply(base)); por(mat, geo);
  };
  const caixa = (mat, lx, ly, lz, x, y, z, base, rot) => peca(mat, new THREE.BoxGeometry(lx, ly, lz), x, y, z, base, rot);
  const pau = (mat, r, h, x, y, z, base, rot) => peca(mat, new THREE.CylinderGeometry(r, r, h, 6), x, y, z, base, rot);
  // um polígono de lona (pontos em volta, no espaço da barraca)
  const lonaPoli = (mat, pts, base) => {
    const g = new THREE.BufferGeometry(), p = [];
    for (let i = 1; i < pts.length - 1; i++) p.push(...pts[0], ...pts[i], ...pts[i + 1]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    g.applyMatrix4(base); por(mat, g);
  };
  // um retângulo sólido (no espaço da barraca, as barracas só viram de 90 em 90 graus)
  const solido = (x0, x1, z0, z1, y1, base) => {
    const a = V(x0, 0, z0).applyMatrix4(base), b = V(x1, 0, z1).applyMatrix4(base);
    solidos.push({ min: V(Math.min(a.x, b.x), 0, Math.min(a.z, b.z)), max: V(Math.max(a.x, b.x), y1, Math.max(a.z, b.z)) });
  };
  // a cama de campanha (dobrável, de lona) com o lugar de quem dorme nela; comprimento ao longo de z
  function cama(x, z, ang, base) {
    const b = base.clone().multiply(new THREE.Matrix4().compose(V(x, 0, z), q.clone().setFromAxisAngle(V(0, 1, 0), ang), um));
    caixa(colchao, 0.72, 0.04, 1.95, 0, 0.44, 0, b);
    for (const s of [-1, 1]) {
      caixa(metal, 0.035, 0.035, 2.0, s * 0.37, 0.43, 0, b);                                   // os trilhos dos lados
      for (const zz of [-0.85, 0, 0.85]) pau(metal, 0.015, 0.6, s * 0.18, 0.21, zz, b, [0, 0, s * 0.9]); // as pernas em X
    }
    caixa(travesseiro, 0.5, 0.1, 0.32, 0, 0.51, -0.78, b);
    caixa(cobertor, 0.76, 0.05, 1.0, 0, 0.47, 0.45, b);
    const c = V(0, 0, 0).applyMatrix4(b), quarto = new THREE.Quaternion().setFromRotationMatrix(b);
    camas.push({ x: c.x, z: c.z, y: 0.47, ang: new THREE.Euler().setFromQuaternion(quarto, 'YXZ').y });
    solido(-0.42, 0.42, -1.0, 1.0, 0.6, b);
  }

  // ---- as barracas pequenas (de duas águas): 3,2 m de largura (x), 4,4 m de comprimento (z), 2,3 m de altura
  const W = 3.2, L = 4.4, H = 2.3, BEIRAL = 0.55;
  for (const B of BARRACAS) {
    const base = new THREE.Matrix4().compose(V(B.x, 0, B.z), q.clone().setFromAxisAngle(V(0, 1, 0), B.ang), um);
    for (const s of [-1, 1]) {
      lonaPoli(lona, [[s * W / 2, BEIRAL, -L / 2], [0, H, -L / 2], [0, H, L / 2], [s * W / 2, BEIRAL, L / 2]], base);           // o telhado
      lonaPoli(lona, [[s * W / 2, 0, -L / 2], [s * W / 2, BEIRAL, -L / 2], [s * W / 2, BEIRAL, L / 2], [s * W / 2, 0, L / 2]], base); // a parede baixa
      // a porta enrolada para cima (um rolo de lona de cada lado) e o pedaço de cima da frente
      pau(lona, 0.09, 0.9, s * 0.55, 1.55, L / 2 + 0.03, base, [0, 0, s * 1.05]);
    }
    lonaPoli(lona, [[-W / 2, 0, -L / 2], [W / 2, 0, -L / 2], [W / 2, BEIRAL, -L / 2], [0, H, -L / 2], [-W / 2, BEIRAL, -L / 2]], base); // o fundo
    lonaPoli(lona, [[-0.75, 1.75, L / 2], [0.75, 1.75, L / 2], [0, H, L / 2]], base);
    for (const s of [-1, 1]) lonaPoli(lona, [[s * W / 2, 0, L / 2], [s * 0.95, 0, L / 2], [s * 0.75, 1.75, L / 2], [s * W / 2, BEIRAL, L / 2]], base);
    pau(madeira, 0.035, H, 0, H / 2, L / 2 - 0.05, base); pau(madeira, 0.035, H, 0, H / 2, -L / 2 + 0.05, base);
    pau(madeira, 0.03, L, 0, H - 0.03, 0, base, [Math.PI / 2, 0, 0]);
    // as cordas e as estacas
    const cordas = [];
    for (const s of [-1, 1]) for (const zz of [-L / 2 + 0.3, 0, L / 2 - 0.3]) {
      const a = V(s * W / 2, BEIRAL, zz).applyMatrix4(base), b = V(s * (W / 2 + 1.1), 0.02, zz).applyMatrix4(base);
      cordas.push(a, b); pau(madeira, 0.025, 0.3, s * (W / 2 + 1.1), 0.1, zz, base);
    }
    const lc = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cordas), new THREE.LineBasicMaterial({ color: 0x6a5e48 }));
    cena.add(lc);
    cama(0, -0.4, 0, base);
    // sólido: o fundo e as paredes de lado (até onde o telhado fica baixo); a porta fica aberta
    solido(-W / 2, W / 2, -L / 2 - 0.05, -L / 2 + 0.1, 1.9, base);
    for (const s of [-1, 1]) solido(s > 0 ? W / 2 - 0.7 : -W / 2, s > 0 ? W / 2 : -W / 2 + 0.7, -L / 2, L / 2, 1.4, base);
    const c0 = V(-W / 2 - 1.2, 0, -L / 2).applyMatrix4(base), c1 = V(W / 2 + 1.2, 0, L / 2).applyMatrix4(base);
    retangulos.push({ x0: Math.min(c0.x, c1.x), x1: Math.max(c0.x, c1.x), z0: Math.min(c0.z, c1.z), z1: Math.max(c0.z, c1.z) });
  }

  // ---- a enfermaria: barraca grande de parede reta (8 m x 12 m, parede de 2,1 m, cumeeira a 3,6 m)
  const E = ENFERMARIA, PH = 2.1, CH = 3.6, ew = E.larg / 2, el = E.comp / 2, PORTA = 1.4;
  {
    const base = new THREE.Matrix4().makeTranslation(E.x, 0, E.z);
    for (const s of [-1, 1]) {
      lonaPoli(lonaClara, [[s * ew, 0, -el], [s * ew, PH, -el], [s * ew, PH, el], [s * ew, 0, el]], base);                         // as paredes dos lados
      lonaPoli(lonaClara, [[s * (ew + 0.3), PH - 0.15, -el - 0.2], [0, CH, -el - 0.2], [0, CH, el + 0.2], [s * (ew + 0.3), PH - 0.15, el + 0.2]], base); // o teto
      // a porta: a frente tem um vão de 2,8 m no meio (as abas enroladas dos lados)
      lonaPoli(lonaClara, [[s * ew, 0, el], [s * PORTA, 0, el], [s * PORTA, PH, el], [s * ew, PH, el]], base);
      pau(lonaClara, 0.14, PH, s * (PORTA + 0.1), PH / 2, el + 0.08, base);
    }
    lonaPoli(lonaClara, [[-ew, 0, -el], [ew, 0, -el], [ew, PH, -el], [0, CH, -el], [-ew, PH, -el]], base); // o fundo
    lonaPoli(lonaClara, [[-ew, PH, el], [ew, PH, el], [0, CH, el]], base);
    for (const zz of [-el + 0.1, 0, el - 0.1]) pau(madeira, 0.05, CH, 0, CH / 2, zz, base);
    pau(madeira, 0.04, E.comp, 0, CH - 0.05, 0, base, [Math.PI / 2, 0, 0]);
    // 6 camas, em 2 fileiras, a cabeça virada para a parede
    for (const s of [-1, 1]) for (const zz of [-4, -1.2, 1.6]) cama(s * (ew - 1.25), zz, s > 0 ? -Math.PI / 2 : Math.PI / 2, base);
    // a mesa do médico, com os remédios
    caixa(madeira, 1.6, 0.06, 0.8, -2.2, 0.82, 4.2, base); for (const [x, z] of [[-2.9, 3.9], [-1.5, 3.9], [-2.9, 4.5], [-1.5, 4.5]]) pau(metal, 0.025, 0.8, x, 0.4, z, base);
    for (let i = 0; i < 5; i++) caixa(travesseiro, 0.16, 0.12, 0.12, -2.8 + i * 0.28, 0.91, 4.1 + (i % 2) * 0.2, base);
    solido(-3.05, -1.35, 3.75, 4.65, 1, base);
    // sólido: as paredes (a porta aberta no meio da frente)
    solido(-ew - 0.05, ew + 0.05, -el - 0.05, -el + 0.1, PH, base);
    for (const s of [-1, 1]) {
      solido(s > 0 ? ew - 0.1 : -ew - 0.05, s > 0 ? ew + 0.05 : -ew + 0.1, -el, el, PH, base);
      solido(s > 0 ? PORTA : -ew, s > 0 ? ew : -PORTA, el - 0.1, el + 0.05, PH, base);
    }
    retangulos.push({ x0: E.x - ew - 1, x1: E.x + ew + 1, z0: E.z - el - 1, z1: E.z + el + 1.5 });
    // a cruz verde no teto e na placa da porta (cruz verde de primeiros socorros)
    const cruz = new THREE.MeshStandardMaterial({ color: 0x1f8a3a, roughness: 0.8 });
    const ang = Math.atan2(CH - PH + 0.15, ew + 0.3);
    for (const s of [-1, 1]) {
      const meioY = (CH + PH - 0.15) / 2 + 0.06, meioX = s * (ew + 0.3) / 2; // por cima da lona (de dentro não aparece)
      for (const [lx, lz] of [[1.6, 0.5], [0.5, 1.6]]) caixa(cruz, lx, 0.02, lz, meioX, meioY, 0, base, [0, 0, -s * ang]);
    }
    const placa = document.createElement('canvas'); placa.width = 512; placa.height = 128;
    const cx = placa.getContext('2d'); cx.fillStyle = '#e8e4d8'; cx.fillRect(0, 0, 512, 128);
    cx.fillStyle = '#1f8a3a'; cx.fillRect(26, 40, 76, 48); cx.fillRect(40, 26, 48, 76);
    cx.fillStyle = '#2a2a2a'; cx.font = 'bold 64px sans-serif'; cx.textBaseline = 'middle'; cx.fillText('ENFERMARIA', 122, 68);
    const tex = new THREE.CanvasTexture(placa); tex.colorSpace = THREE.SRGBColorSpace;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    p.position.set(E.x, PH + 0.5, E.z + el + 0.05); cena.add(p);
  }

  // ---- muros de sacos de areia (3 fileiras, uns 55 cm de altura; dá para subir)
  const MUROS = [[-9, -24, 0], [9, -24, 0], [-24, 0, Math.PI / 2], [24, 0, Math.PI / 2], [0, 25, 0], [-12, 11, 0.4], [12, 11, -0.4]];
  const geoSaco = new THREE.SphereGeometry(1, 10, 6); geoSaco.scale(0.3, 0.1, 0.18);
  for (const [mx, mz, ma] of MUROS) {
    const base = new THREE.Matrix4().compose(V(mx, 0, mz), q.clone().setFromAxisAngle(V(0, 1, 0), ma), um), n = 9;
    for (let fil = 0; fil < 3; fil++) for (let i = 0; i < n - fil; i++) {
      const g = geoSaco.clone(); peca(areia, g, (i - (n - fil - 1) / 2) * 0.58, 0.09 + fil * 0.18, 0, base, [0, (Math.sin(i * 7 + fil) * 0.08), 0]);
    }
    solido(-n * 0.29, n * 0.29, -0.2, 0.2, 0.55, base);
  }

  // ---- juntar tudo: uma malha por material
  for (const [mat, lista] of baldes) {
    const m = new THREE.Mesh(mergeGeometries(lista), mat);
    m.castShadow = true; m.receiveShadow = true; m.name = 'acampamento';
    cena.add(m); malhas.push(m); malhasSolidas.push(m); acertaveis.push(m);
  }

  // ---- os caixotes, a caixa de munição e os galões (modelos de verdade)
  const L2 = new GLTFLoader();
  const carregar = (u) => L2.loadAsync(u).then((g) => g.scene).catch(() => null);
  Promise.all(['caixote-militar', 'caixa-municao', 'galao-verde'].map((n) => carregar('modelos/acampamento/' + n + '.glb'))).then(([cx, mu, ga]) => {
    const poe = (fonte, nomes, x, z, ang, y = 0, esc = 1) => {
      if (!fonte) return;
      const g = new THREE.Group();
      for (const n of nomes) { const o = fonte.getObjectByName(n); if (o) g.add(o.clone()); }
      // o caixote "b" fica do outro lado no arquivo: centraliza o grupo
      const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(V(0, 0, 0));
      for (const o of g.children) o.position.sub(V(c.x, bb.min.y, c.z));
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      g.scale.setScalar(esc); g.position.set(x, y, z); g.rotation.y = ang; cena.add(g);
      const s = new THREE.Box3().setFromObject(g); if (s.max.y - s.min.y > 0.2) solidos.push({ min: s.min.clone(), max: s.max.clone() });
    };
    const A = ['old_military_crate_a', 'old_military_crate_lid_a', 'old_military_crate_loop_a', 'old_military_crate_latch_a', 'old_military_crate_cloth_a'];
    const Bn = ['old_military_crate_b', 'old_military_crate_lid_b', 'old_military_crate_loop_b', 'old_military_crate_latch_b', 'old_military_crate_cloth_b'];
    const MU = ['ammo_box', 'ammo_box_handle', 'ammo_box_handle_ring_a', 'ammo_box_handle_ring_b', 'ammo_box_latch'];
    const GA = ['metal_jerrycan_green_body', 'metal_jerrycan_green_cap', 'metal_jerrycan_green_pin', 'metal_jerrycan_green_latch', 'metal_jerrycan_green_fastener'];
    // pilhas de caixotes perto das barracas e da enfermaria
    const pilhas = [[-12.5, -13, 0.2], [12.5, -13, -0.3], [-21, 5, 1.5], [21, -3, 1.6], [-3, 21.5, 0.1], [6.2, -10.5, 0.6]];
    for (const [x, z, a] of pilhas) {
      poe(cx, A, x, z, a); poe(cx, Bn, x + Math.cos(a) * 0.95, z - Math.sin(a) * 0.95, a + 0.1);
      poe(cx, A, x + 0.1, z + 0.05, a - 0.15, 0.26);
      poe(mu, MU, x - Math.sin(a) * 0.7, z - Math.cos(a) * 0.7, a + 0.6); poe(mu, MU, x - Math.sin(a) * 0.7 + 0.15, z - Math.cos(a) * 0.7 + 0.2, a + 1.7);
      poe(ga, GA, x + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8, a + 2);
    }
    for (const B of BARRACAS) poe(ga, GA, B.x + Math.sin(B.ang) * 2.7 + Math.cos(B.ang) * 1.9, B.z + Math.cos(B.ang) * 2.7 - Math.sin(B.ang) * 1.9, B.ang + 0.5);
    poe(mu, MU, E.x - 2.6, E.z + 4.35, 0.3, 0.85, 0.9);
  });

  return { malhas, retangulos, camas, medico: { x: E.x + 1.2, z: E.z + 3.6, ang: 0 } };
}
