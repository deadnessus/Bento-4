// Torre de teste da física: três andares ligados por escadas de mão (4 m, 8 m e 12 m) e um colchão no chão.
// Visual simples, de propósito: só caixas com cor lisa.
//   Andar 1 (4 m): sacada ao sul da torre. Escada 1 sobe do chão até ela.
//   Andar 2 (8 m): sacada a leste. Escada 2 sobe da ponta leste da sacada 1.
//   Topo (12 m): o teto da torre. Escada 3 sobe da sacada 2, encostada na parede leste.
//   Colchão: ao norte da torre, embaixo da beirada do topo. Cair nele não machuca (e quica).
// As bordas não têm grade: dá para pular de qualquer andar para testar a queda.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TORRE = { x: -18, z: 0 };

// texturas PBR (src/pbr.js): concreto nas paredes, piso de concreto gasto, madeira na escada e lona no colchão
export const CORES = {
  parede: materialPBR('concreto', { metros: 3, cor: 0xc8c8c6, relevo: 0.5 }), piso: materialPBR('piso', { metros: 3, cor: 0xffffff }),
  escada: materialPBR('madeira', { metros: 1.5, cor: 0xd8c4b0 }), colchao: materialPBR('tecido', { metros: 1, cor: 0x6f9be0 }),
};

// Peças para montar construções simples: caixa sólida e escada de mão (usadas aqui e na arena)
export function construtor(cena, solidos, malhasSolidas) {
  const malhas = [], escadas = [];
  // caixa sólida: entra no desenho, na física e na câmera
  function caixa(x0, y0, z0, x1, y1, z1, m = CORES.parede, extra = {}) {
    const g = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
    g.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    g.castShadow = g.receiveShadow = true;
    cena.add(g); malhasSolidas.push(g); malhas.push(g);
    solidos.push({ min: V(x0, y0, z0), max: V(x1, y1, z1), ...extra });
    return g;
  }
  // escada de mão. (x, z) = ponto na beirada onde a escada encosta; (nx, nz) = para fora (onde a pessoa fica)
  const DEGRAU = 0.35, LARG = 0.5;
  function escada(e) {
    const g = new THREE.Group();
    const alto = e.y1 - e.y0 + 1; // os trilhos passam 1 m da beirada, para a mão segurar
    for (const s of [-1, 1]) {
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, alto, 0.06), CORES.escada);
      t.position.set(s * LARG / 2, alto / 2, 0); t.castShadow = true; g.add(t);
    }
    for (let y = DEGRAU; y < e.y1 - e.y0 + 0.01; y += DEGRAU) {
      const d = new THREE.Mesh(new THREE.BoxGeometry(LARG, 0.04, 0.05), CORES.escada);
      d.position.set(0, y, 0); d.castShadow = true; g.add(d);
    }
    g.position.set(e.x + e.nx * 0.08, e.y0, e.z + e.nz * 0.08);
    g.rotation.y = Math.atan2(e.nx, e.nz);
    cena.add(g); malhas.push(...g.children);
    escadas.push(e);
    return e;
  }
  return { caixa, escada, malhas, escadas };
}

export function criarTorre(cena, solidos, malhasSolidas) {
  const { x: TX, z: TZ } = TORRE;
  const { caixa, escada, malhas, escadas } = construtor(cena, solidos, malhasSolidas);
  const { parede: mParede, piso: mPiso, colchao: mColchao } = CORES;

  caixa(TX - 2, 0, TZ - 2, TX + 2, 12, TZ + 2, mParede);                 // corpo da torre (o teto é o topo, 12 m)
  caixa(TX - 2, 3.7, TZ + 2, TX + 4.5, 4, TZ + 4.5, mPiso);             // sacada do andar 1 (4 m)
  caixa(TX + 2, 7.7, TZ - 2, TX + 4.5, 8, TZ + 2, mPiso);               // sacada do andar 2 (8 m)
  caixa(TX - 2, 0, TZ - 6.5, TX + 2, 0.5, TZ - 3, mColchao, { macio: true }); // colchão

  // escadas de mão
  escada({ nome: 'Escada do andar 1', x: TX, z: TZ + 4.5, nx: 0, nz: 1, y0: 0, y1: 4 });
  escada({ nome: 'Escada do andar 2', x: TX + 3.25, z: TZ + 2, nx: 0, nz: 1, y0: 4, y1: 8 });
  escada({ nome: 'Escada do topo', x: TX + 2, z: TZ, nx: 1, nz: 0, y0: 8, y1: 12 });
  return { escadas, malhas };
}
