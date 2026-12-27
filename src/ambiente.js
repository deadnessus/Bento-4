// Quanto o lugar onde o jogador está é aberto para o céu (0 = sala toda fechada, 1 = campo aberto).
// O jogo "atira" uns 25 raios da cabeça do jogador: para cima, inclinados e para os lados, e conta quantos
// escapam sem bater em nada (paredes, lajes, telhados) nos próximos 35 m. Os de cima contam mais (o teto
// é o que mais tira a luz do céu). Os raios batem nas caixas de colisão (solidos), que são simples e rápidas.
import * as THREE from 'three';

const ALCANCE = 35;

// as direções: uma para cima, depois anéis cada vez mais deitados
function direcoes() {
  const lista = [];
  const anel = (elev, n, peso, gira = 0) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + gira, e = THREE.MathUtils.degToRad(elev);
      lista.push({ d: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)), peso });
    }
  };
  anel(90, 1, 2.2);
  anel(62, 6, 1.4, 0.3);
  anel(36, 8, 1.0);
  anel(8, 10, 0.55, 0.2);
  return lista;
}

export function criarAmbiente(solidos) {
  const DIRS = direcoes(), PESO = DIRS.reduce((s, r) => s + r.peso, 0);
  const perto = [];
  // o raio (de "o" na direção "d") bate na caixa antes de "max"? (método das placas)
  function bate(o, d, b, max) {
    let t0 = 0.05, t1 = max;
    for (const k of ['x', 'y', 'z']) {
      const inv = 1 / (d[k] || 1e-9);
      let a = (b.min[k] - o[k]) * inv, c = (b.max[k] - o[k]) * inv;
      if (a > c) { const t = a; a = c; c = t; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, c);
      if (t0 > t1) return false;
    }
    return true;
  }
  /** 0 = fechado, 1 = aberto, medido da posição "p" (a cabeça do jogador) */
  function medir(p) {
    // só as caixas que estão a menos de 35 m (e não as que estão em volta da própria cabeça)
    perto.length = 0;
    for (const b of solidos) {
      const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dy = Math.max(b.min.y - p.y, 0, p.y - b.max.y), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z);
      if (dx * dx + dy * dy + dz * dz > ALCANCE * ALCANCE) continue;
      if (dx === 0 && dy === 0 && dz === 0) continue;
      perto.push(b);
    }
    let livre = 0;
    for (const r of DIRS) {
      let preso = false;
      for (const b of perto) if (bate(p, r.d, b, ALCANCE)) { preso = true; break; }
      if (!preso) livre += r.peso;
    }
    return livre / PESO;
  }
  return { medir };
}
