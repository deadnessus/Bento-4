// Arena de batalha: um quadrado grande cercado por muros, com uma entrada ao sul, várias torres altas com
// escadas de mão e caixas para se esconder. Visual simples, de propósito: só caixas com cor lisa.
// Cada torre tem andares a cada 8 m: sacadas em volta do corpo da torre, uma de cada lado (girando),
// ligadas por escadas de 8 m; a última escada sobe para o teto.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';
import { construtor, CORES } from './torre.js';

export const ARENA = { x: 0, z: -125, meio: 50, muro: 6, entrada: 5 }; // quadrado de 100 m; entrada de 10 m
const ANDAR = 8;     // altura de cada andar (e de cada escada)
const NUCLEO = 2.5;  // metade da largura do corpo da torre
const SACADA = 7;    // a sacada vai do corpo da torre até 7 m do centro

// gira (x, z) 90° k vezes: o lado sul (+z) vira o leste (+x), o leste vira o norte, ...
function girar(x, z, k) { for (let i = 0; i < ((k % 4) + 4) % 4; i++) [x, z] = [z, -x]; return [x, z]; }

// torres: posição (em relação ao centro), quantos andares de 8 m e para que lado começam
const TORRES = [
  { x: -30, z: -30, n: 3, g: 0 }, { x: 0, z: -34, n: 4, g: 1 }, { x: 30, z: -30, n: 2, g: 2 },
  { x: -34, z: 2, n: 2, g: 3 }, { x: 34, z: 0, n: 3, g: 1 },
  { x: -30, z: 30, n: 4, g: 2 }, { x: 0, z: 34, n: 3, g: 0 }, { x: 30, z: 30, n: 2, g: 3 },
];
// caixas para se esconder (em relação ao centro)
const CAIXAS = [[-12, -8], [10, -14], [-4, 12], [14, 10], [-18, 16], [20, -4], [0, 0], [-20, -14], [6, 22], [-8, -22], [18, 22], [-24, 0]];

export function criarArena(cena, solidos, malhasSolidas) {
  const { caixa, escada, malhas, escadas } = construtor(cena, solidos, malhasSolidas);
  const { x: AX, z: AZ, meio: M, muro: H, entrada: E } = ARENA;
  const mMuro = materialPBR('concreto', { metros: 4, cor: 0xc4c0ba, relevo: 0.5 });
  const mCaixa = materialPBR('tabuas', { metros: 1.5 });

  // muros (o do sul tem a entrada no meio)
  caixa(AX - M - 1, 0, AZ - M - 1, AX + M + 1, H, AZ - M, mMuro);            // norte
  caixa(AX - M - 1, 0, AZ - M, AX - M, H, AZ + M, mMuro);                    // oeste
  caixa(AX + M, 0, AZ - M, AX + M + 1, H, AZ + M, mMuro);                    // leste
  caixa(AX - M - 1, 0, AZ + M, AX - E, H, AZ + M + 1, mMuro);                // sul, lado oeste
  caixa(AX + E, 0, AZ + M, AX + M + 1, H, AZ + M + 1, mMuro);                // sul, lado leste

  for (const [x, z] of CAIXAS) caixa(AX + x - 1, 0, AZ + z - 1, AX + x + 1, 1.3, AZ + z + 1, mCaixa);

  // torres
  const torres = [];
  for (const T of TORRES) {
    const cx = AX + T.x, cz = AZ + T.z, alto = T.n * ANDAR;
    // retângulo do modelo (feito para o lado sul) girado e posto no lugar
    const ret = (x0, z0, x1, z1, k, y0, y1, m) => {
      const [ax, az] = girar(x0, z0, k), [bx, bz] = girar(x1, z1, k);
      caixa(cx + Math.min(ax, bx), y0, cz + Math.min(az, bz), cx + Math.max(ax, bx), y1, cz + Math.max(az, bz), m);
    };
    const esc = (x, z, nx, nz, k, y0, nome) => {
      const [px, pz] = girar(x, z, k), [qx, qz] = girar(nx, nz, k);
      return escada({ nome, x: cx + px, z: cz + pz, nx: qx, nz: qz, y0, y1: y0 + ANDAR });
    };
    caixa(cx - NUCLEO, 0, cz - NUCLEO, cx + NUCLEO, alto, cz + NUCLEO, CORES.parede);
    const subidas = [];
    // sacadas: a do andar L fica no lado (L - 1) (girando), em forma de cata-vento (não se cobrem)
    for (let L = 1; L < T.n; L++) ret(-SACADA, NUCLEO, NUCLEO, SACADA, T.g + L - 1, L * ANDAR - 0.3, L * ANDAR, CORES.piso);
    // escada do chão até a sacada 1; depois, de uma sacada para a próxima; a última sobe para o teto
    subidas.push(esc(-5, SACADA, 0, 1, T.g, 0, 'Escada da torre'));
    for (let L = 2; L < T.n; L++) subidas.push(esc(NUCLEO, 5, -1, 0, T.g + L - 2, (L - 1) * ANDAR, 'Escada da torre'));
    subidas.push(esc(-1, NUCLEO, 0, 1, T.g + T.n - 2, (T.n - 1) * ANDAR, 'Escada do teto'));
    torres.push({ x: cx, z: cz, n: T.n, alto, subidas, raio: SACADA });
  }

  // em que torre e em que andar está um ponto (ou null, no chão)
  function ondeEsta(p) {
    if (p.y < 2) return null;
    for (const t of torres) {
      if (Math.abs(p.x - t.x) <= t.raio + 0.5 && Math.abs(p.z - t.z) <= t.raio + 0.5) return { torre: t, andar: Math.max(1, Math.min(t.n, Math.round(p.y / ANDAR))) };
    }
    return null;
  }
  const dentro = (p, folga = 0) => Math.abs(p.x - AX) < M - folga && Math.abs(p.z - AZ) < M - folga;
  return { ...ARENA, escadas, malhas, torres, ondeEsta, dentro, ANDAR };
}
