// O beco do começo (01/01/2027, pedido do dono: "quero desse jeito", a foto de referência). Um beco estreito de
// uma cidade em guerra, com o sol baixo no fim dele (de frente para quem chega):
// - dos dois lados, prédios de 2 a 4 andares de concreto bege velho (a textura desenhada pelo jogo), colados um
//   no outro, com a laje de cada andar saindo da parede, janelas fundas (uma parte fechada com tábuas), varandas
//   com grade, aparelhos de ar-condicionado, portas de aço de enrolar e um prédio com o canto de cima caído;
// - o chão: asfalto rachado no meio e calçadas de concreto com meio-fio dos dois lados;
// - no beco: barricadas de sacos de areia, grades de contenção, blocos de concreto, entulho, um jipe militar
//   abandonado no meio, postes com fios pendurados atravessando o beco e uma coluna de fumaça no fim.
// Tudo o que é sólido segura o corpo, a câmera e as balas.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/three-extras.min.js';
import { texturaBuraco, texturaTiros } from './estrago.js';
import { materialPBR, desgastar } from './pbr.js';
import { texturaConcreto, texturaAsfalto } from './texturasCanvas.js';
import { criarJipe } from './fachadas.js';
import { carregarGLB } from './arma.js';

export const BECO = { x: 0, z0: -181, z1: -143, larg: 7.2, calcada: 1.7 }; // o beco vai de z1 (entrada, sul) a z0 (fundo, norte)
export const RET_BECO = { x0: -22, x1: 22, z0: -185, z1: -139 };              // a área que a cidade deixa livre para ele

export function criarBeco(cena, { solidos, malhasSolidas, acertaveis, altura }) {
  let s = 19; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const g = new THREE.Group(); g.name = 'beco'; cena.add(g);
  // o chão do beco fica um pouco acima da areia mais alta da área (a areia some embaixo dele)
  let y0 = -1e9;
  for (let x = -14; x <= 14; x += 2) for (let z = BECO.z0 - 4; z <= BECO.z1 + 4; z += 2) y0 = Math.max(y0, altura(BECO.x + x, z));
  y0 += 0.06;
  const B = BECO, meio = B.larg / 2, frente = meio + B.calcada; // onde fica a fachada dos prédios
  const C = texturaConcreto(0xd6d2c8), A = texturaAsfalto(); // (concreto mais cinza, como na foto)
  // (01/01/2027) as paredes com fotos escaneadas de verdade (Poly Haven, CC0): o reboco cinza descascado e o reboco
  // velho quebrado; um material de cada tom, guardado para não repetir
  const mats = new Map();
  const concreto = (tom, rep = 1 / 3) => {
    const chave = tom + '|' + rep; if (mats.has(chave)) return mats.get(chave);
    const nome = (mats.size % 3 === 1) ? 'parede-quebrada' : 'reboco-gasto'; // (1 em cada 3 materiais com o reboco quebrado; o resto, o cinza gasto)
    const cor = new THREE.Color(tom); if (nome === 'parede-quebrada') cor.multiply(new THREE.Color(0.74, 0.8, 1.02)); else cor.multiply(new THREE.Color(1.0, 0.98, 0.95)); cor.lerp(new THREE.Color(0xbfc3c8), 0.75); // (cinza claro, um pouco azulado, como na foto: tira quase toda a cor amarela da foto da parede) // (a foto do reboco quebrado é amarelada; a do gasto, cinza)
    const m = materialPBR(nome, { metros: 1 / rep, cor, relevo: 1.3 }); m.userData.rep = rep; mats.set(chave, m); return m;
  };
  // cada caixa com a textura no tamanho de verdade (3 m por repetição), sem esticar
  const caixa = (mat, lx, ly, lz, x, y, z, { solida = true, ry = 0, rx = 0, rz = 0, sombra = true } = {}) => {
    const geo = new THREE.BoxGeometry(lx, ly, lz), uv = geo.attributes.uv, k = mat.userData.rep || 1 / 3, ox = rnd(), oy = rnd();
    const DIM = [[lz, ly], [lz, ly], [lx, lz], [lx, lz], [lx, ly], [lx, ly]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * DIM[f][0] * k + ox, uv.getY(i) * DIM[f][1] * k + oy); }
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y0 + y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = sombra; m.receiveShadow = true; g.add(m); acertaveis.push(m);
    if (solida) { malhasSolidas.push(m); m.updateMatrixWorld(); const bb = new THREE.Box3().setFromObject(m); solidos.push({ min: bb.min, max: bb.max }); }
    return m;
  };

  // ---- o chão: o asfalto no meio, as calçadas e o meio-fio
  // o chão do beco: a foto escaneada de concreto rachado e empoeirado (Poly Haven, CC0), como a rua da foto de referência
  const asf = materialPBR('concreto-rachado', { metros: 3.5, cor: 0xd9d6d0, relevo: 1.4 }); asf.polygonOffset = true; asf.polygonOffsetFactor = -2; asf.polygonOffsetUnits = -2;
  for (const t of [A.map, A.normalMap, A.roughnessMap]) { t.repeat.set(1, 1); }
  const comp = B.z1 - B.z0 + 8;
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(B.larg, comp), asf); chao.rotation.x = -Math.PI / 2; chao.position.set(B.x, y0 + 0.03, (B.z0 + B.z1) / 2);
  { const uv = chao.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * B.larg / 4, uv.getY(i) * comp / 4); }
  chao.receiveShadow = true; g.add(chao);
  // o piso sólido embaixo do asfalto (para andar nele) e as laterais, descendo até a areia
  { const baixo = Math.max(1, y0 - altura(B.x, B.z1 + 6) + 0.5), pis = concreto(0x8f887c, 1 / 2);
    const m = new THREE.Mesh(new THREE.BoxGeometry(B.larg + 2 * B.calcada + 2, baixo, comp + 0.1), pis); m.position.set(B.x, y0 - baixo / 2 + 0.02, (B.z0 + B.z1) / 2); m.receiveShadow = true; g.add(m);
    m.updateMatrixWorld(); const bb = new THREE.Box3().setFromObject(m); solidos.push({ min: bb.min, max: bb.max, piso: true }); acertaveis.push(m); }
  const calc = materialPBR('calcada', { metros: 2.4, cor: 0xe2ddd4, relevo: 1.2 }); calc.userData.rep = 1 / 2;
  for (const lado of [-1, 1]) {
    caixa(calc, B.calcada, 0.16, comp, B.x + lado * (meio + B.calcada / 2), 0.08, (B.z0 + B.z1) / 2, { solida: true });
    caixa(concreto(0x9d978c), 0.14, 0.2, comp, B.x + lado * (meio + 0.07), 0.1, (B.z0 + B.z1) / 2, { solida: false }); // o meio-fio
  }

  // ---- os prédios
  const vidroEscuro = new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.35, metalness: 0.2 }); // (01/01/2027) vidro sujo, não um buraco preto
  const portaFechada = materialPBR('metal-pintado', { metros: 1.5, cor: 0x6b6259, relevo: 1.2 }); // a porta de aço fechada, atrás das ripas e nas portas comuns
  const vaos = []; // os vãos de cada fachada (janelas e portas), para o estrago não cair em cima deles
  const tabua = materialPBR('tabuas-cabana', { metros: 1.2, cor: 0xa08a70, local: true });
  const ferro = materialPBR('ferrugem', { metros: 1, metal: true, local: true });
  const aco = new THREE.MeshStandardMaterial({ color: 0x7c7a74, metalness: 0.6, roughness: 0.55 }); desgastar(aco, { forca: 1.2, metalico: true, escala: 2 });
  const arBranco = new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.6, metalness: 0.2 });
  const grelha = new THREE.MeshStandardMaterial({ color: 0x2a2a28, roughness: 0.8 });
  const TONS = [0xe4ded2, 0xdad4c8, 0xeae4d8, 0xd2ccc0, 0xdfd8ca];
  const ANDAR = 3.2;
  const arCond = (x, y, z, lado) => {
    caixa(arBranco, 0.32, 0.55, 0.82, x + lado * 0.16, y, z, { solida: false, sombra: true });
    caixa(grelha, 0.02, 0.4, 0.4, x + lado * 0.33, y, z + 0.14, { solida: false, sombra: false });
    caixa(aco, 0.4, 0.04, 0.04, x + lado * 0.2, y - 0.3, z - 0.3, { solida: false }); caixa(aco, 0.4, 0.04, 0.04, x + lado * 0.2, y - 0.3, z + 0.3, { solida: false });
  };
  function predio(lado, zA, zB, andares, tom, caido) {
    const L = zB - zA, zc = (zA + zB) / 2, fundo = 9, xf = B.x + lado * frente, xc = xf + lado * fundo / 2, H = andares * ANDAR;
    const mat = concreto(tom);
    // o corpo do prédio (a parede da frente fica 0,3 m para dentro: as lajes saem dela)
    if (caido) {
      caixa(mat, fundo, H - ANDAR, L, xc + lado * 0.3, (H - ANDAR) / 2, zc);
      // o último andar só em parte: pedaços em degrau, com o concreto quebrado
      for (let k = 0; k < 4; k++) { const h = ANDAR * (0.2 + rnd() * 0.8), l = L / 4; caixa(mat, fundo * (0.5 + rnd() * 0.5), h, l, xc + lado * 0.3 + lado * rnd() * 2, H - ANDAR + h / 2, zA + l * (k + 0.5)); }
      for (let k = 0; k < 10; k++) caixa(concreto(0xa59d90), 0.4 + rnd() * 0.8, 0.3 + rnd() * 0.4, 0.4 + rnd() * 0.8, xf - lado * (0.3 + rnd() * 2.5), 0.2, zc + (rnd() - 0.5) * L, { solida: rnd() < 0.5, ry: rnd() * 3 }); // o entulho que caiu na calçada
    } else caixa(mat, fundo, H, L, xc + lado * 0.3, H / 2, zc);
    const xp = xf + lado * 0.3; // a parede da frente
    for (let a = 0; a < andares; a++) {
      const yb = a * ANDAR;
      if (a > 0) caixa(concreto(tom * 0 + 0xbdb3a0), 0.6, 0.22, L + 0.1, xp - lado * 0.3, yb, zc, { solida: false }); // a laje que sai da parede
      if (caido && a === andares - 1) continue;
      // as janelas (ou, no térreo, as portas de aço)
      const n = Math.max(1, Math.floor(L / 3.2));
      for (let w = 0; w < n; w++) {
        const zw = zA + (w + 0.5) * L / n;
        if (a === 0) {
          if (rnd() < 0.6) { // a porta de aço de enrolar, com as ripas
            caixa(portaFechada, 0.05, 2.5, 2.4, xp - lado * 0.02, 1.25, zw, { solida: false }); vaos.push({ xp, y0: 0, y1: 2.8, z0: zw - 1.3, z1: zw + 1.3 });
            for (let r = 0; r < 14; r++) caixa(aco, 0.04, 0.1, 2.3, xp - lado * 0.06, 0.2 + r * 0.17, zw, { solida: false, sombra: false });
            caixa(aco, 0.3, 0.3, 2.5, xp - lado * 0.15, 2.6, zw, { solida: false });
          } else { caixa(portaFechada, 0.05, 2.2, 1.2, xp - lado * 0.02, 1.1, zw, { solida: false }); caixa(aco, 0.06, 0.05, 0.05, xp - lado * 0.06, 1.05, zw + 0.42, { solida: false }); vaos.push({ xp, y0: 0, y1: 2.4, z0: zw - 0.7, z1: zw + 0.7 }); }
          continue;
        }
        const yj = yb + 1.75;
        caixa(vidroEscuro, 0.05, 1.5, 1.2, xp - lado * 0.02, yj, zw, { solida: false, sombra: false });       // a janela funda (o escuro de dentro)
        vaos.push({ xp, y0: yj - 0.95, y1: yj + 1.0, z0: zw - 0.85, z1: zw + 0.85 });
        caixa(concreto(0xb2a996), 0.28, 0.1, 1.5, xp - lado * 0.14, yj - 0.8, zw, { solida: false });           // o peitoril
        caixa(concreto(0xb2a996), 0.22, 0.16, 1.5, xp - lado * 0.11, yj + 0.83, zw, { solida: false });         // a verga
        for (const dz of [-0.66, 0.66]) caixa(mat, 0.2, 1.5, 0.12, xp - lado * 0.1, yj, zw + dz, { solida: false }); // as laterais (a janela fica funda)
        const r = rnd();
        if (r < 0.3) for (let t = 0; t < 4; t++) caixa(tabua, 0.04, 0.2, 1.35, xp - lado * 0.24, yj - 0.5 + t * 0.32, zw, { solida: false, rx: (rnd() - 0.5) * 0.5 }); // tábuas pregadas
        else if (r < 0.55) arCond(xp - lado * 0.0, yj - 0.2, zw + 1.0, -lado);                                    // ar-condicionado do lado da janela
        if (a >= 1 && rnd() < 0.4) { // a varanda com a grade de ferro
          caixa(concreto(0xbdb3a0), 1.1, 0.18, 2.2, xp - lado * 0.55, yb + 0.05, zw);
          for (const dz of [-1.05, 1.05]) caixa(concreto(0xb0a690), 0.9, 0.25, 0.15, xp - lado * 0.45, yb - 0.2, zw + dz, { solida: false }); // as mãos-francesas
          caixa(ferro, 0.05, 0.05, 2.2, xp - lado * 1.08, yb + 1.1, zw, { solida: false });
          for (let b = -1.0; b <= 1.0; b += 0.14) caixa(ferro, 0.025, 0.95, 0.025, xp - lado * 1.08, yb + 0.6, zw + b, { solida: false, sombra: false });
          for (const dz of [-1.08, 1.08]) caixa(ferro, 1.1, 0.05, 0.05, xp - lado * 0.55, yb + 1.1, zw + dz, { solida: false });
        }
      }
    }
    // a mureta do telhado e uma antena
    if (!caido) { caixa(mat, 0.25, 0.8, L, xp - lado * 0.12, H + 0.4, zc, { solida: false }); if (rnd() < 0.6) { const ax = xc, az = zc; caixa(aco, 0.04, 2.2, 0.04, ax, H + 1.1, az, { solida: false }); caixa(aco, 0.04, 0.04, 1.6, ax, H + 2.0, az, { solida: false }); caixa(aco, 0.04, 0.04, 1.1, ax, H + 1.6, az, { solida: false }); } }
    return { xp, H, zA, zB };
  }
  // (01/01/2027) os prédios feitos no Blender (ferramentas/blender/predios.py): bordas chanfradas, lajes, varandas,
  // janelas fundas, reboco caído com o tijolo aparecendo e a sombra dos cantos calculada. O jogo põe por cima as
  // fotos escaneadas, pelo nome de cada material. Larguras de 8, 10 e 12 m; os "c" têm o último andar caído.
  const VARIANTES = { 8: ['w8f3', 'w8f4c'], 10: ['w10f4', 'w10f3'], 12: ['w12f2', 'w12f4c'] };
  const ALT = { w8f3: 3, w8f4c: 4, w10f4: 4, w10f3: 3, w12f2: 2, w12f4c: 4 };
  const matsBlender = new Map();
  const matBlender = (nome, k) => {
    const base = nome.split('.')[0], chave = base + (base === 'reboco' ? k % 2 : '');
    if (matsBlender.has(chave)) return matsBlender.get(chave);
    const cinza = (t) => new THREE.Color(t).lerp(new THREE.Color(0xbfc3c8), 0.6);
    const m = ({
      reboco: () => materialPBR(k % 2 ? 'parede-quebrada' : 'reboco-gasto', { metros: 2.6, cor: cinza(TONS[k % TONS.length]), relevo: 1.3 }),
      tijolo: () => materialPBR('tijolo-quebrado', { metros: 1.4, cor: 0xd8d0c8, relevo: 1.5 }),
      laje: () => materialPBR('concreto-rachado', { metros: 2, cor: 0xcdcac3, relevo: 1.4 }),
      metal: () => materialPBR('metal-pintado', { metros: 1.5, cor: 0x77706a, relevo: 1.2 }),
      ferrugem: () => materialPBR('ferrugem', { metros: 1, metal: true }),
      madeira: () => materialPBR('tabuas-cabana', { metros: 1.2, cor: 0xa08a70 }),
      vidro: () => new THREE.MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.3, metalness: 0.2 }),
      ar: () => new THREE.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.6, metalness: 0.2 }),
    }[base] || (() => materialPBR('reboco-gasto', { metros: 2.6, cor: 0xbfc0c0 })))();
    m.vertexColors = true; // a sombra dos cantos que o Blender calculou
    matsBlender.set(chave, m); return m;
  };
  let nPredio = 0;
  function predioBlender(lado, zA, zB, nome) {
    const k = nPredio++, L = zB - zA, zc = (zA + zB) / 2, H = ALT[nome] * ANDAR, xp = B.x + lado * (frente + 0.25);
    // a parede (sólida) já entra agora; o desenho chega quando o arquivo carrega
    const bb = { min: new THREE.Vector3(Math.min(xp, xp + lado * 9), y0, zA + 0.02), max: new THREE.Vector3(Math.max(xp, xp + lado * 9), y0 + H, zB - 0.02) };
    solidos.push(bb);
    carregarGLB('modelos/predios-beco/predio-' + nome + '.glb').then((gltf) => {
      const o = gltf.scene; o.position.set(xp, y0, zc); o.rotation.y = lado < 0 ? Math.PI / 2 : -Math.PI / 2;
      o.traverse((m) => { if (!m.isMesh) return; m.material = matBlender(m.material.name || 'reboco', k); const base = (m.material.name || '').replace('pbr-', ''); m.castShadow = /reboco|parede|laje|concreto/.test(base); m.receiveShadow = true; acertaveis.push(m); malhasSolidas.push(m); }); // (só as partes grandes fazem sombra: menos peso)
      g.add(o);
    }).catch(() => {});
    return { xp, H, zA, zB, blender: true };
  }
  const fachadas = [];
  for (const lado of [-1, 1]) {
    let z = B.z0 - 2;
    let k = 0;
    while (z < B.z1 + 2) {
      const L = [8, 10, 12][Math.floor(rnd() * 3)], zB = z + L, lista = VARIANTES[L];
      fachadas.push(predioBlender(lado, z, zB, lista[(lado === -1 && k === 1) ? 1 : Math.floor(rnd() * 2)]));
      z = zB; k++;
    }
  }

  // ---- (01/01/2027, "está tudo muito quadrado") o estrago de guerra, para tirar o jeito de caixa:
  // buracos no reboco com os tijolos aparecendo, marcas de tiro, bordas quebradas no alto, cantos lascados,
  // montes de entulho de forma torta encostados nas paredes e ferros retorcidos saindo do concreto.
  const pintar = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const contornoTorto = (ctx, cx, cy, rx, ry, pontas, sorte) => { ctx.beginPath(); for (let k = 0; k <= pontas; k++) { const a = k / pontas * Math.PI * 2, r = 0.62 + sorte() * 0.38; const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); };
  // o buraco: a borda do reboco quebrado (mais clara), os tijolos atrás, com sombra por dentro
  const texBuraco = [0, 1, 2].map((v) => texturaBuraco(v));
  const texTiros = texturaTiros();
  const livre = (xp, y, z, w) => !vaos.some((v) => Math.abs(v.xp - xp) < 0.6 && z + w / 2 > v.z0 && z - w / 2 < v.z1 && y + w / 2 > v.y0 && y - w / 2 < v.y1);
  const decalque = (tex, lado, x, y, z, larg, alt) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    m.position.set(x, y0 + y, z); m.rotation.y = lado > 0 ? -Math.PI / 2 : Math.PI / 2; m.receiveShadow = true; g.add(m); return m;
  };
  const pedraGeo = (raio, seed) => { const geo = new THREE.IcosahedronGeometry(raio, 1), p = geo.attributes.position; let q = seed; const s = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + s() * 0.6), p.getY(i) * (0.5 + s() * 0.5), p.getZ(i) * (0.7 + s() * 0.6)); geo.computeVertexNormals(); return geo; };
  const matEntulho = materialPBR('concreto-rachado', { metros: 1.2, cor: 0xbcb8b0, relevo: 1.6 });
  const matEntulho2 = materialPBR('reboco-gasto', { metros: 1.5, cor: 0xc4c0b8, relevo: 1.4 });
  // monte de entulho: pedaços de tamanhos diferentes empilhados numa forma de morrinho
  function monte(x, z, raio, alt, n) {
    for (let k = 0; k < n; k++) {
      const a = rnd() * 6.28, d = Math.sqrt(rnd()) * raio, h = alt * (1 - d / raio) * (0.4 + rnd() * 0.6), t = 0.12 + rnd() * 0.32 * (1 - d / raio * 0.5);
      const m = new THREE.Mesh(pedraGeo(t, 1 + k * 31 + Math.floor(x * 7)), rnd() < 0.5 ? matEntulho : matEntulho2);
      m.position.set(x + Math.cos(a) * d, y0 + Math.max(t * 0.4, h), z + Math.sin(a) * d); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      m.castShadow = t > 0.2; m.receiveShadow = true; g.add(m);
    }
  }
  const ferroVerg = new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.8, metalness: 0.5 });
  const vergalhao = (x, y, z, comp, rx, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, comp, 5), ferroVerg); m.position.set(x, y0 + y, z); m.rotation.set(rx, 0, rz); g.add(m); };
  for (const f of fachadas) {
    const lado = Math.sign(f.xp), xf = f.xp - lado * 0.02, L = f.zB - f.zA;
    if (f.blender) { if (rnd() < 0.6) monte(f.xp - lado * (0.9 + rnd() * 0.5), f.zA + 1 + rnd() * (L - 2), 0.8 + rnd() * 1.0, 0.4 + rnd() * 0.5, 12 + Math.floor(rnd() * 12)); continue; } // (o prédio do Blender já vem com o estrago dele)
    // buracos com tijolos: 1 a 3 por prédio, em alturas variadas
    const nb = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < nb; k++) for (let t = 0; t < 8; t++) { const w = 0.8 + rnd() * 1.2, y = 0.8 + rnd() * (f.H - 1.8), z = f.zA + 1 + rnd() * (L - 2); if (!livre(f.xp, y, z, w)) continue; decalque(texBuraco[k % 3], lado, xf - lado * 0.005 * k, y, z, w, w * (0.7 + rnd() * 0.5)); break; }
    // marcas de tiro em grupos
    const nt = 2 + Math.floor(rnd() * 3);
    for (let k = 0; k < nt; k++) for (let t = 0; t < 8; t++) { const w = 0.9 + rnd() * 1.0, y = 0.6 + rnd() * Math.min(6, f.H - 1), z = f.zA + rnd() * L; if (!livre(f.xp, y, z, w)) continue; decalque(texTiros, lado, xf - lado * 0.012, y, z, w, w); break; }
    // a borda de cima quebrada: blocos tortos de alturas diferentes, e pedaços faltando
    for (let z = f.zA + 0.3; z < f.zB - 0.3; z += 0.5 + rnd() * 0.8) {
      if (rnd() < 0.35) continue;
      const h = 0.2 + rnd() * 0.9, l = 0.4 + rnd() * 0.9;
      const m = new THREE.Mesh(pedraGeo(0.5, 7 + Math.floor(z * 13)), matEntulho2); m.scale.set(0.55, h * 1.6, l * 1.4);
      m.position.set(f.xp + lado * 0.2, y0 + f.H + h * 0.4, z); m.rotation.y = rnd(); m.castShadow = true; g.add(m);
    }
    // os cantos da fachada lascados (pedaços tortos grudados na quina)
    for (const zc of [f.zA, f.zB]) for (let y = 0.5; y < f.H; y += 1.4 + rnd() * 1.5) { const m = new THREE.Mesh(pedraGeo(0.3, 3 + Math.floor(y * 11 + zc)), matEntulho2); m.position.set(f.xp, y0 + y, zc); m.scale.set(0.8, 1.6, 0.6); m.castShadow = true; g.add(m); }
    // o entulho encostado na parede
    if (rnd() < 0.7) monte(f.xp - lado * (0.6 + rnd() * 0.5), f.zA + rnd() * L, 0.8 + rnd() * 1.2, 0.5 + rnd() * 0.7, 14 + Math.floor(rnd() * 14));
    // ferros retorcidos no alto dos prédios
    for (let k = 0; k < 4; k++) if (rnd() < 0.5) vergalhao(f.xp + lado * (0.1 + rnd() * 0.4), f.H + 0.3 + rnd() * 0.3, f.zA + rnd() * L, 0.5 + rnd() * 0.9, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9);
  }
  // montes soltos no meio do beco (como na foto)
  monte(B.x - 2.9, B.z1 - 9, 1.2, 0.5, 18); monte(B.x + 2.6, B.z1 - 16, 1.0, 0.4, 14); monte(B.x - 0.5, B.z0 + 10, 1.4, 0.6, 20);

  // ---- as coisas no beco
  // (01/01/2027) objetos escaneados de verdade: do Poly Haven (CC0) e a barricada de sacos do Sint3D (CC BY 4.0).
  // comp: o comprimento no chão (o lado mais comprido do objeto fica desse tamanho)
  const cacheObj = new Map();
  function objeto(nome, comp, x, z, ang, giroExtra = 0, solido = false) {
    if (!cacheObj.has(nome)) cacheObj.set(nome, carregarGLB('modelos/beco/' + nome + '.glb').then((gl) => gl.scene).catch(() => null));
    return cacheObj.get(nome).then((base) => {
      if (!base) return null;
      const m = base.clone(true), pai = new THREE.Group(); pai.add(m);
      let bb = new THREE.Box3().setFromObject(m); const sz = bb.getSize(new THREE.Vector3());
      m.scale.multiplyScalar(comp / Math.max(sz.x, sz.z)); m.updateMatrixWorld(true);
      bb = new THREE.Box3().setFromObject(m); const c = bb.getCenter(new THREE.Vector3()); m.position.set(-c.x, -bb.min.y, -c.z);
      pai.position.set(x, y0, z); pai.rotation.y = ang + giroExtra;
      m.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material.envMapIntensity = 0.7; acertaveis.push(o); } });
      g.add(pai); pai.updateMatrixWorld(true);
      if (solido) { const b = new THREE.Box3().setFromObject(pai); solidos.push({ min: b.min.clone(), max: b.max.clone() }); }
      return pai;
    });
  }
  // os tambores de óleo, a barreira de concreto, pneus, galões, sacos de lixo e de cimento, espalhados como na foto
  for (const [n, comp, x, z, a] of [
    ['barrel_03', 0.6, B.x + 3.0, B.z1 - 8, 0], ['barrel_03', 0.6, B.x + 3.5, B.z1 - 8.4, 0.5], ['barrel_03', 0.6, B.x - 3.3, B.z1 - 27, 0.2],
    ['concrete_road_barrier_02', 2.2, B.x + 1.2, B.z1 - 30, 0.3], ['concrete_road_barrier_02', 2.2, B.x - 2.4, B.z0 + 12, -0.4],
    ['old_tyre', 0.8, B.x - 3.6, B.z1 - 6, 1.2], ['old_tyre', 0.8, B.x + 2.9, B.z1 - 18, 0.4], ['old_tyre', 0.8, B.x + 3.1, B.z1 - 18.5, 2.0],
    ['metal_jerrycan_green', 0.36, B.x - 2.6, B.z1 - 10.5, 0.7], ['metal_jerrycan_green', 0.36, B.x + 2.2, B.z1 - 24.5, 2.2],
    ['trashbag', 0.7, B.x + 3.8, B.z1 - 5, 0.3], ['trashbag', 0.7, B.x + 3.6, B.z1 - 4.2, 1.4], ['trashbag', 0.7, B.x - 3.9, B.z1 - 15, 2.6], ['trashbag', 0.7, B.x - 3.7, B.z1 - 15.8, 0.9],
    ['cement_bag', 0.75, B.x - 3.2, B.z1 - 20, 0.4], ['cement_bag', 0.75, B.x - 3.0, B.z1 - 20.6, 1.9],
  ]) objeto(n, comp, x, z, a, 0, comp > 0.5);
  const saco = materialPBR('tecido', { metros: 0.8, cor: 0xf0deb8, local: true }); // (claros, cor de lona de saco de areia)
  const geoSaco = new THREE.SphereGeometry(0.5, 14, 10); geoSaco.scale(0.66, 0.3, 0.42); // (gordos, como saco cheio de areia)
  function sacos(x, z, comp, alt, ang) {
    const lista = [];
    for (let f = 0; f < alt; f++) for (let i = 0; i < Math.round(comp / 0.62); i++) lista.push([(i + (f % 2) * 0.5) * 0.62 - comp / 2, f * 0.25 + 0.15, (rnd() - 0.5) * 0.06]);
    const im = new THREE.InstancedMesh(geoSaco, saco, lista.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    lista.forEach(([a, b, c], k) => { const p = new THREE.Vector3(a, b, c).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang).add(new THREE.Vector3(x, y0, z)); im.setMatrixAt(k, M.compose(p, Q.setFromEuler(E.set(0, ang + (rnd() - 0.5) * 0.15, (rnd() - 0.5) * 0.1)), new THREE.Vector3(1, 1, 1))); });
    im.castShadow = im.receiveShadow = true; g.add(im); acertaveis.push(im); malhasSolidas.push(im); im.computeBoundingSphere();
    // (01/01/2027) a barricada de sacos de verdade (Sint3D, CC BY 4.0) entra no lugar das bolas quando carrega
    objeto('sacos-areia', comp, x, z, ang, 0).then((o) => { if (o) { im.visible = false; o.scale.y *= (alt * 0.25 + 0.2) / (comp * 0.36); } });
    const c = Math.abs(Math.cos(ang)), sn = Math.abs(Math.sin(ang)), hx = comp / 2 * c + 0.2, hz = comp / 2 * sn + 0.2;
    solidos.push({ min: new THREE.Vector3(x - hx, y0, z - hz), max: new THREE.Vector3(x + hx, y0 + alt * 0.25 + 0.15, z + hz) });
  }
  sacos(B.x - 2.0, B.z1 - 12, 3.6, 5, 0.15);   // a barricada da esquerda, como na foto
  sacos(B.x + 2.4, B.z1 - 23, 3.0, 4, -0.2);    // a do meio, do outro lado, mais para o fundo
  sacos(B.x - 1.5, B.z0 + 6, 3.0, 3, 0.4);
  // as grades de contenção na calçada, tortas
  const gradeGeo = (() => { const p = []; p.push(new THREE.BoxGeometry(2.2, 0.05, 0.05).translate(0, 1.1, 0), new THREE.BoxGeometry(2.2, 0.05, 0.05).translate(0, 0.15, 0)); for (let x = -1.05; x <= 1.06; x += 0.15) p.push(new THREE.BoxGeometry(0.025, 0.95, 0.025).translate(x, 0.62, 0)); for (const x of [-1.1, 1.1]) p.push(new THREE.BoxGeometry(0.05, 1.15, 0.05).translate(x, 0.58, 0), new THREE.BoxGeometry(0.05, 0.05, 0.9).translate(x, 0.03, 0)); return mergeGeometries(p.map((q) => q.toNonIndexed())); })();
  for (const [x, z, ang] of [[-(meio + 0.9), B.z1 - 7, Math.PI / 2 + 0.1], [meio + 0.9, B.z1 - 5, Math.PI / 2 - 0.15], [meio + 1.0, B.z1 - 8, Math.PI / 2 + 0.3], [-(meio + 0.6), B.z1 - 18, Math.PI / 2 - 0.2]]) {
    const m = new THREE.Mesh(gradeGeo, aco); m.position.set(B.x + x, y0 + 0.16, z); m.rotation.y = ang; m.castShadow = true; g.add(m); acertaveis.push(m);
  }
  // os blocos de concreto vazados e o entulho no asfalto
  const blocoGeo = mergeGeometries([new THREE.BoxGeometry(0.4, 0.2, 0.03).translate(0, 0, 0.085), new THREE.BoxGeometry(0.4, 0.2, 0.03).translate(0, 0, -0.085), new THREE.BoxGeometry(0.03, 0.2, 0.2).translate(-0.185, 0, 0), new THREE.BoxGeometry(0.03, 0.2, 0.2).translate(0.185, 0, 0), new THREE.BoxGeometry(0.03, 0.2, 0.2)].map((q) => q.toNonIndexed()));
  const matBloco = concreto(0xb4afa6, 1);
  for (let k = 0; k < 26; k++) { const m = new THREE.Mesh(blocoGeo, matBloco); m.position.set(B.x + (rnd() - 0.5) * (B.larg + 2), y0 + 0.1, B.z0 + 3 + rnd() * (B.z1 - B.z0 - 4)); m.rotation.y = rnd() * 6.3; if (rnd() < 0.3) { m.rotation.x = Math.PI / 2; m.position.y += 0.08; } m.castShadow = true; g.add(m); }
  const pedra = concreto(0xa8a195, 1);
  for (let k = 0; k < 90; k++) { const t = 0.08 + rnd() * 0.3; const m = new THREE.Mesh(new THREE.DodecahedronGeometry(t, 0), pedra); m.position.set(B.x + (rnd() - 0.5) * (B.larg + 3), y0 + t * 0.4, B.z0 + 2 + rnd() * (B.z1 - B.z0 - 2)); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); m.scale.y = 0.6; m.castShadow = t > 0.15; m.receiveShadow = true; g.add(m); }
  // o jipe abandonado no meio do beco (serve de cobertura)
  const j = criarJipe(); j.position.set(B.x - 0.6, y0, B.z1 - 21); j.rotation.y = 0.35; g.add(j); j.updateMatrixWorld(true);
  j.traverse((o) => { if (o.isMesh) { acertaveis.push(o); malhasSolidas.push(o); } });
  { const bb = new THREE.Box3().setFromObject(j); solidos.push({ min: bb.min.clone(), max: bb.max.clone().setY(bb.min.y + 1.6) }); }
  // os postes e os fios que atravessam o beco, caídos em curva
  const madeira = materialPBR('madeira', { metros: 1.2, cor: 0x6e5a48, local: true });
  const fio = new THREE.LineBasicMaterial({ color: 0x141414 });
  const topos = [];
  for (const [lado, z] of [[1, B.z1 - 4], [-1, B.z1 - 16], [1, B.z1 - 27], [-1, B.z0 + 4]]) {
    const x = B.x + lado * (meio + 0.5), alt = 8.5;
    caixa(madeira, 0.22, alt, 0.22, x, alt / 2, z, { solida: true });
    caixa(madeira, 0.12, 0.12, 1.4, x, alt - 0.5, z, { solida: false });
    topos.push(new THREE.Vector3(x, y0 + alt - 0.45, z));
  }
  const fachadaEm = (lado, z) => { const f = fachadas.find((q) => (lado > 0 ? q.xp > 0 : q.xp < 0) && z >= q.zA && z <= q.zB); return f ? new THREE.Vector3(f.xp, y0 + Math.min(f.H - 0.6, 7 + rnd() * 2), z) : null; };
  const penduraFio = (a, b, caida) => { const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -caida * 4 * t * (1 - t), 0))); } g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fio)); };
  for (let i = 0; i < topos.length; i++) {
    const a = topos[i];
    if (topos[i + 1]) { penduraFio(a, topos[i + 1], 1.2); penduraFio(a.clone().add(new THREE.Vector3(0, 0.3, 0.2)), topos[i + 1].clone().add(new THREE.Vector3(0, 0.3, -0.2)), 1.6); }
    for (const dz of [-3, 2.5]) { const b = fachadaEm(-Math.sign(a.x - B.x), a.z + dz); if (b) penduraFio(a, b, 1.0 + rnd()); } // do poste até a parede do outro lado
  }
  // a coluna de fumaça no fundo do beco (sobe e se abre)
  const cf = document.createElement('canvas'); cf.width = cf.height = 64; const x2 = cf.getContext('2d'); const rg = x2.createRadialGradient(32, 32, 2, 32, 32, 32); rg.addColorStop(0, 'rgba(255,255,255,.8)'); rg.addColorStop(0.6, 'rgba(255,255,255,.25)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); x2.fillStyle = rg; x2.fillRect(0, 0, 64, 64);
  const texF = new THREE.CanvasTexture(cf), fumaca = [];
  for (let k = 0; k < 40; k++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texF, color: 0x4a4744, transparent: true, opacity: 0.5, depthWrite: false, fog: false })); sp.userData.f = k / 40; g.add(sp); fumaca.push(sp); }
  const baseF = new THREE.Vector3(B.x - 3, y0 + 4, B.z0 - 14);
  let t = 0;
  function atualizar(dt) {
    t += dt;
    for (const sp of fumaca) { const f = (sp.userData.f + t * 0.025) % 1, h = f * 38; sp.position.set(baseF.x + Math.sin(f * 7 + sp.userData.f * 20) * (1 + f * 5) + f * 9, baseF.y + h, baseF.z + Math.cos(f * 5 + sp.userData.f * 13) * (1 + f * 3)); const e = 4 + f * 18; sp.scale.set(e, e, 1); sp.material.opacity = 0.55 * Math.min(1, f * 6) * (1 - f * 0.8); }
  }
  return { grupo: g, atualizar, inicio: new THREE.Vector3(B.x + 0.6, y0, B.z1 - 1), retangulos: fachadas.map((f) => ({ x0: Math.min(f.xp, f.xp + Math.sign(f.xp) * 9), x1: Math.max(f.xp, f.xp + Math.sign(f.xp) * 9), z0: f.zA, z1: f.zB })) };
}
