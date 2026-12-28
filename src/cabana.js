// As casas secretas na montanha (28/12/2026): cabanas de tábuas velhas, com telhado de chapa enferrujada, num
// platô escondido entre as montanhas (os lugares ficam em src/mundo.js, CASAS_SECRETAS). Dentro tem um baú e uma
// arma, e um lampião aceso (material emissivo). A porta fica virada para o vale.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Uma cabana: lugar (x, y, z), ang (a porta olha para este ângulo, +z da cabana). Devolve as malhas e onde ficam o baú e a arma. */
export function criarCabana(cena, solidos, malhasSolidas, { x, y, z, ang }) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ang; cena.add(g);
  const tabuas = materialPBR('tabuas', { metros: 1.6, cor: 0xd6c2a6, local: true });
  const chapa = materialPBR('ferrugem', { metros: 2, cor: 0xb0a090, metal: true, local: true });
  const madeira = materialPBR('madeira', { metros: 1, cor: 0x7a6450, local: true });
  const L = 6, F = 5, A = 2.7, E = 0.14, PORTA = 1.2;
  const malhas = [];
  const caixa = (lx, ly, lz, px, py, pz, m, solida = true) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), m);
    b.position.set(px, py, pz); b.castShadow = true; b.receiveShadow = true; g.add(b); malhas.push(b);
    if (solida) {
      b.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(b);
      solidos.push({ min: bb.min.clone(), max: bb.max.clone() }); malhasSolidas.push(b);
    }
    return b;
  };
  g.updateMatrixWorld(true);
  // os móveis: uma caixa de batida só (não dá para atravessar a mesa, a cama nem o fogão)
  const movel = (lx, ly, lz, px, py, pz) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz)); b.position.set(px, py + ly / 2, pz); g.add(b); b.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(b); g.remove(b); solidos.push({ min: bb.min.clone(), max: bb.max.clone() });
  };
  caixa(L, 0.12, F, 0, 0.06, 0, madeira, false);                          // o assoalho
  caixa(L, A, E, 0, A / 2, -F / 2, tabuas);                               // os fundos
  caixa(E, A, F, -L / 2, A / 2, 0, tabuas); caixa(E, A, F, L / 2, A / 2, 0, tabuas); // os lados
  const meio = (L - PORTA) / 2;                                           // a frente, com o vão da porta no meio
  caixa(meio, A, E, -(PORTA / 2 + meio / 2), A / 2, F / 2, tabuas); caixa(meio, A, E, PORTA / 2 + meio / 2, A / 2, F / 2, tabuas);
  caixa(PORTA, A - 2.1, E, 0, 2.1 + (A - 2.1) / 2, F / 2, tabuas);
  // o telhado de uma água (a chapa caída para trás), com beiral
  const tel = caixa(L + 0.6, 0.06, F + 0.8, 0, A + 0.32, 0, chapa, false); tel.rotation.x = -0.14;
  // uma mesa e o lampião aceso em cima dela
  caixa(1.2, 0.06, 0.7, -L / 2 + 0.9, 0.78, -F / 2 + 0.6, madeira, false);
  movel(1.2, 0.81, 0.7, -L / 2 + 0.9, 0, -F / 2 + 0.6);
  for (const [dx, dz] of [[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]]) caixa(0.06, 0.76, 0.06, -L / 2 + 0.9 + dx, 0.38, -F / 2 + 0.6 + dz, madeira, false);
  const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 6 }));
  vidro.position.set(-L / 2 + 0.9, 0.92, -F / 2 + 0.6); g.add(vidro);
  // (sem luz de ponto: cada luz dessas pesa em todos os materiais do jogo; o vidro aceso já brilha com o bloom)
  // onde ficam o baú (no fundo, à direita) e a arma (em cima da mesa)
  const noMundo = (px, py, pz) => g.localToWorld(V(px, py, pz));
  return { grupo: g, malhas, bau: noMundo(L / 2 - 1.0, 0.12, -F / 2 + 0.75), arma: noMundo(-L / 2 + 0.75, 0.84, -F / 2 + 0.5), ang };
}

// ---- A cabana realista (28/12/2026, pedido do dono: "a mais realista possível, umas duas dessas").
// Feita como as cabanas de montanha de verdade: base de pedra (o chão de madeira fica acima da terra úmida),
// paredes de tábuas escuras sobrepostas com esteios nos cantos, telhado de duas águas de zinco ondulado com
// cumeeira, beiral e oitões de tábua, varanda com degraus, porta entreaberta, janelas com batente e venezianas,
// chaminé de pedra. Texturas escaneadas do Poly Haven (CC0): "Dark Planks", "Corrugated Iron", "Old Wood Floor"
// e "Old Stone Wall". Dentro: cama, mesa com lampião, prateleira, fogão a lenha, o baú e a arma.
export function criarCabanaReal(cena, solidos, malhasSolidas, { x, y, z, ang }) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ang; cena.add(g);
  const tabuas = materialPBR('tabuas-cabana', { metros: 1.8, cor: 0xffffff, local: true });
  const zinco = materialPBR('zinco', { metros: 2.2, cor: 0xe8e2da, metal: true, local: true });
  const assoalho = materialPBR('assoalho', { metros: 2, cor: 0xffffff, local: true });
  const pedra = materialPBR('pedra-base', { metros: 1.6, cor: 0xffffff, local: true });
  const madeira = materialPBR('madeira', { metros: 1, cor: 0x6a5240, local: true });
  const tecido = materialPBR('tecido', { metros: 0.8, cor: 0x7a3a2a, local: true });
  const ferro = materialPBR('metal', { metros: 0.6, cor: 0x3a3634, metal: true, local: true });
  const L = 7, F = 6, BASE = 0.42, A = 2.7, E = 0.12, TOPO = BASE + A;
  const malhas = [];
  g.updateMatrixWorld(true);
  const movel = (lx, ly, lz, px, py, pz) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz)); b.position.set(px, py + ly / 2, pz); g.add(b); b.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(b); g.remove(b); solidos.push({ min: bb.min.clone(), max: bb.max.clone() });
  };
  const caixa = (lx, ly, lz, px, py, pz, m, solida = true, pai = g) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), m);
    b.position.set(px, py, pz); b.castShadow = true; b.receiveShadow = true; pai.add(b); malhas.push(b);
    if (solida) {
      b.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(b);
      solidos.push({ min: bb.min.clone(), max: bb.max.clone() }); malhasSolidas.push(b);
    }
    return b;
  };
  // a base de pedra (o chão da cabana fica a 42 cm do chão) e o assoalho
  caixa(L + 0.3, BASE, F + 0.3, 0, BASE / 2, 0, pedra);
  caixa(L, 0.04, F, 0, BASE + 0.02, 0, assoalho, false);
  // uma parede com aberturas (porta e janelas): feita de pedaços em volta de cada vão, com batente nos vãos
  // eixo 'x': corre ao longo de x, na posição z = pz; eixo 'z': ao longo de z, na posição x = px
  function parede(eixo, fixo, comp, vaos) {
    const corta = [...vaos].sort((a, b) => a.c - b.c);
    let ini = -comp / 2;
    const pedaco = (a, b, y0, y1) => {
      if (b - a < 0.02 || y1 - y0 < 0.02) return;
      const m = (a + b) / 2, w = b - a, h = y1 - y0;
      if (eixo === 'x') caixa(w, h, E, m, BASE + y0 + h / 2, fixo, tabuas); else caixa(E, h, w, fixo, BASE + y0 + h / 2, m, tabuas);
    };
    for (const v of corta) {
      const a = v.c - v.w / 2, b = v.c + v.w / 2;
      pedaco(ini, a, 0, A);              // antes do vão, inteiro
      pedaco(a, b, 0, v.base);           // embaixo do vão (janela)
      pedaco(a, b, v.topo, A);           // em cima do vão
      // o batente (4 ripas em volta do vão, um pouco para fora da parede)
      const fora = (eixo === 'x' ? Math.sign(fixo) : Math.sign(fixo)) * (E / 2 + 0.03);
      const rip = (w, h, c, yc) => {
        if (eixo === 'x') caixa(w, h, 0.06, c, BASE + yc, fixo + fora, madeira, false); else caixa(0.06, h, w, fixo + fora, BASE + yc, c, madeira, false);
      };
      rip(v.w + 0.16, 0.08, v.c, v.topo + 0.04);
      if (v.base > 0) rip(v.w + 0.2, 0.07, v.c, v.base - 0.035);
      rip(0.08, v.topo - v.base, a - 0.04, (v.topo + v.base) / 2); rip(0.08, v.topo - v.base, b + 0.04, (v.topo + v.base) / 2);
      ini = b;
    }
    pedaco(ini, comp / 2, 0, A);
  }
  const janela = (c) => ({ c, w: 0.9, base: 0.95, topo: 1.85 });
  parede('x', F / 2, L, [{ c: -0.6, w: 1.0, base: 0, topo: 2.05 }, janela(1.9)]);   // a frente: a porta e uma janela
  parede('x', -F / 2, L, [janela(1.4)]);                                            // os fundos
  parede('z', -L / 2, F, [janela(0.4)]);                                            // o lado esquerdo
  parede('z', L / 2, F, []);                                                        // o lado direito (o da chaminé)
  // os esteios dos cantos e a viga de cima (a "frechal")
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) caixa(0.2, A + 0.1, 0.2, sx * (L / 2), BASE + A / 2 + 0.05, sz * (F / 2), madeira, false);
  caixa(L + 0.2, 0.16, 0.2, 0, TOPO + 0.08, F / 2, madeira, false); caixa(L + 0.2, 0.16, 0.2, 0, TOPO + 0.08, -F / 2, madeira, false);
  // a porta, entreaberta (gira na dobradiça da esquerda) e as venezianas abertas das janelas
  const dob = new THREE.Group(); dob.position.set(-1.1, BASE, F / 2); dob.rotation.y = -1.1; g.add(dob);
  caixa(0.98, 2.02, 0.05, 0.49, 1.01, 0, tabuas, false, dob);
  for (const yy of [0.35, 1.0, 1.7]) caixa(0.9, 0.1, 0.04, 0.49, yy, 0.045, madeira, false, dob);
  const ferrolho = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), ferro); ferrolho.position.set(0.86, 1.05, 0.08); dob.add(ferrolho); malhas.push(ferrolho);
  const veneziana = (eixo, fixo, c, lado) => {
    const v = new THREE.Group(); const fora = Math.sign(fixo) * (E / 2 + 0.06);
    if (eixo === 'x') { v.position.set(c + lado * 0.5, BASE + 1.4, fixo + fora); v.rotation.y = lado * (Math.sign(fixo) > 0 ? -1.9 : 1.9); }
    else { v.position.set(fixo + fora, BASE + 1.4, c + lado * 0.5); v.rotation.y = Math.PI / 2 + lado * (Math.sign(fixo) > 0 ? 1.9 : -1.9); }
    g.add(v); caixa(0.46, 0.92, 0.035, -lado * 0.23, 0, 0, tabuas, false, v);
  };
  veneziana('x', F / 2, 1.9, 1); veneziana('x', F / 2, 1.9, -1); veneziana('x', -F / 2, 1.4, 1); veneziana('z', -L / 2, 0.4, -1);
  // o telhado de duas águas (cumeeira ao longo de x), de zinco ondulado, com beiral
  const subida = 1.3, beiral = 0.45, meiaF = F / 2 + beiral, aguaComp = Math.hypot(meiaF, subida);
  const inc = Math.atan2(subida, F / 2);
  for (const s of [1, -1]) {
    const t = caixa(L + 0.9, 0.05, aguaComp, 0, TOPO + subida / 2 + 0.2, s * meiaF / 2, zinco, false);
    t.rotation.x = s * inc;
    t.position.y = TOPO + 0.2 + subida * 0.5 - beiral * Math.tan(inc) * 0.5;
  }
  caixa(L + 1.0, 0.12, 0.34, 0, TOPO + subida + 0.22, 0, ferro, false);   // a cumeeira
  // os oitões (o triângulo de tábuas entre a parede e o telhado, nos dois lados)
  const tri = new THREE.Shape(); tri.moveTo(-F / 2, 0); tri.lineTo(F / 2, 0); tri.lineTo(0, subida + 0.15); tri.closePath();
  const geoTri = new THREE.ExtrudeGeometry(tri, { depth: E, bevelEnabled: false });
  for (const s of [-1, 1]) {
    const o = new THREE.Mesh(geoTri, tabuas); o.rotation.y = Math.PI / 2; o.position.set(s * L / 2 - E / 2, TOPO + 0.16, 0);
    o.castShadow = o.receiveShadow = true; g.add(o); malhas.push(o);
  }
  // a varanda na frente: piso de tábuas, dois degraus, dois esteios e um telhadinho de zinco
  const VF = 1.8;
  caixa(L + 0.3, BASE, VF, 0, BASE / 2, F / 2 + 0.15 + VF / 2, pedra);
  caixa(L, 0.05, VF - 0.1, 0, BASE + 0.025, F / 2 + 0.15 + VF / 2, assoalho, false);
  caixa(1.4, BASE * 0.5, 0.4, -0.6, BASE * 0.25, F / 2 + 0.15 + VF + 0.2, pedra);
  for (const sx of [-1, 1]) caixa(0.16, A - 0.25, 0.16, sx * (L / 2 - 0.3), BASE + (A - 0.25) / 2, F / 2 + VF, madeira, false);
  const tv = caixa(L + 0.4, 0.05, VF + 0.5, 0, TOPO - 0.2, F / 2 + VF / 2 + 0.2, zinco, false); tv.rotation.x = 0.16;
  // um parapeito simples de um lado da varanda
  caixa(0.08, 0.08, VF - 0.2, L / 2 - 0.3, BASE + 0.85, F / 2 + 0.15 + VF / 2, madeira, false);
  // a chaminé de pedra, encostada na parede direita, passando do telhado
  caixa(0.9, TOPO + subida + 1.2, 0.9, L / 2 + 0.5, (TOPO + subida + 1.2) / 2, -0.8, pedra);
  caixa(1.0, 0.12, 1.0, L / 2 + 0.5, TOPO + subida + 1.26, -0.8, pedra, false);
  // dentro: a cama (estrado e cobertor), a mesa com o lampião, a prateleira e o fogão a lenha
  caixa(0.95, 0.3, 2.0, -L / 2 + 0.6, BASE + 0.35, -0.6, madeira, false);
  caixa(0.9, 0.14, 1.9, -L / 2 + 0.6, BASE + 0.57, -0.6, tecido, false);
  caixa(0.95, 0.55, 0.08, -L / 2 + 0.6, BASE + 0.48, -1.6, madeira, false);
  caixa(1.3, 0.06, 0.75, -0.2, BASE + 0.78, -F / 2 + 0.65, madeira, false);
  for (const [dx, dz] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) caixa(0.06, 0.76, 0.06, -0.2 + dx, BASE + 0.38, -F / 2 + 0.65 + dz, madeira, false);
  for (const yy of [1.2, 1.7]) caixa(1.6, 0.04, 0.3, 0.9, BASE + yy, -F / 2 + 0.22, madeira, false);
  caixa(0.7, 0.75, 0.6, L / 2 - 0.5, BASE + 0.375, -0.8, ferro, false);
  movel(0.95, 0.65, 2.0, -L / 2 + 0.6, BASE, -0.6);          // a cama
  movel(1.3, 0.81, 0.75, -0.2, BASE, -F / 2 + 0.65);          // a mesa
  movel(0.7, 0.75, 0.6, L / 2 - 0.5, BASE, -0.8);             // o fogão
  movel(0.25, A, 0.25, L / 2 - 0.5, BASE, -0.95);             // o cano do fogão
  movel(0.16, A - 0.25, 0.16, -(L / 2 - 0.3), BASE, F / 2 + 1.8); movel(0.16, A - 0.25, 0.16, L / 2 - 0.3, BASE, F / 2 + 1.8); // os esteios da varanda
  caixa(0.14, TOPO - BASE - 0.75 + 0.3, 0.14, L / 2 - 0.5, BASE + 0.75 + (A - 0.45) / 2, -0.95, ferro, false);
  const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 6 }));
  vidro.position.set(-0.6, BASE + 0.92, -F / 2 + 0.65); g.add(vidro);
  const brasa = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.02), new THREE.MeshStandardMaterial({ color: 0xff7030, emissive: 0xff5010, emissiveIntensity: 4 }));
  brasa.position.set(L / 2 - 0.5, BASE + 0.3, -0.49); g.add(brasa);
  const noMundo = (px, py, pz) => g.localToWorld(V(px, py, pz));
  return { grupo: g, malhas, bau: noMundo(1.6, BASE + 0.06, -F / 2 + 0.75), arma: noMundo(0.1, BASE + 0.84, -F / 2 + 0.6), ang };
}
