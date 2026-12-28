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
  for (const [dx, dz] of [[-0.5, -0.28], [0.5, -0.28], [-0.5, 0.28], [0.5, 0.28]]) caixa(0.06, 0.76, 0.06, -L / 2 + 0.9 + dx, 0.38, -F / 2 + 0.6 + dz, madeira, false);
  const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 6 }));
  vidro.position.set(-L / 2 + 0.9, 0.92, -F / 2 + 0.6); g.add(vidro);
  // (sem luz de ponto: cada luz dessas pesa em todos os materiais do jogo; o vidro aceso já brilha com o bloom)
  // onde ficam o baú (no fundo, à direita) e a arma (em cima da mesa)
  const noMundo = (px, py, pz) => g.localToWorld(V(px, py, pz));
  return { grupo: g, malhas, bau: noMundo(L / 2 - 1.0, 0.12, -F / 2 + 0.75), arma: noMundo(-L / 2 + 0.75, 0.84, -F / 2 + 0.5), ang };
}
