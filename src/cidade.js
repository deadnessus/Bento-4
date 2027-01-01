// A planta da cidade destruída que enche o vale: as ruas (tortas, de asfalto rachado, com buracos e pedaços
// faltando), a praça do meio (onde fica o acampamento) e os lotes das casas e dos prédios pequenos, de frente
// para as ruas. Tudo sai de uma semente fixa: a cidade é sempre a mesma.
// - Ruas: um anel em volta da praça, um anel no meio do vale, um anel perto das colinas e 6 ruas que saem da
//   praça para fora. Nenhuma é reta: elas fazem curvas leves e a largura muda um pouco.
// - Lotes: andando pelas ruas, de tantos em tantos metros, dos dois lados, uma casa ou um prédio pequeno
//   (de 3 ou 4 andares, de laje), virado para a rua, sem encostar em outra coisa.
// O asfalto é a foto "Asphalt 04" do Poly Haven (CC0), em texturas/asfalto-*.jpg.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';
import { texturaAsfalto } from './texturasCanvas.js';
import { sorteio } from './predio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const PRACA = 27;          // o raio da praça do meio (o acampamento)
const LARG = 6.4;                 // a largura das ruas (média)
const BORDA = 282;                // até onde vão as casas (o vale plano vai até uns 300 m: a cidade enche o vale)

/**
 * Faz a planta da cidade. ocupados: retângulos {x0, x1, z0, z1} já usados (os prédios grandes).
 * Devolve as ruas, os lotes, as funções para saber se um ponto está na rua e para sortear um ponto na rua.
 */
export function planejarCidade(ocupados, maxLotes = 70) {
  const rnd = sorteio(2026);
  const ruas = [];
  // ---- os anéis (fechados) e as ruas que saem da praça
  const anel = (R, fase) => {
    const pts = [], n = Math.round(Math.PI * 2 * R / 4);
    for (let i = 0; i <= n; i++) {
      const t = i / n * Math.PI * 2, r = R + 1.8 * Math.sin(3 * t + fase) + 1.1 * Math.sin(5 * t + fase * 2.3);
      pts.push({ x: Math.cos(t) * r, z: Math.sin(t) * r });
    }
    ruas.push({ pts, larg: LARG });
  };
  anel(PRACA + 3.5, 0.4); anel(95, 1.3); anel(138, 2.1); anel(186, 3.0); anel(232, 3.7); anel(276, 4.4); // os anéis de fora: a cidade enche o vale
  for (let k = 0; k < 6; k++) {
    const t0 = (15 + 60 * k) * Math.PI / 180, pts = [];
    for (let r = PRACA + 3; r <= 290; r += 4) {
      const t = t0 + 0.05 * Math.sin(r / 17 + k * 1.7) + 0.025 * Math.sin(r / 7 + k);
      pts.push({ x: Math.cos(t) * r, z: Math.sin(t) * r });
    }
    ruas.push({ pts, larg: LARG - 0.6 });
  }
  // mais 6 ruas que saem do 3º anel para fora (no meio das outras), para a parte de fora da cidade ter ruas
  for (let k = 0; k < 6; k++) {
    const t0 = (45 + 60 * k) * Math.PI / 180, pts = [];
    for (let r = 136; r <= 290; r += 4) {
      const t = t0 + 0.04 * Math.sin(r / 19 + k * 2.1) + 0.02 * Math.sin(r / 8 + k);
      pts.push({ x: Math.cos(t) * r, z: Math.sin(t) * r });
    }
    ruas.push({ pts, larg: LARG - 0.8 });
  }
  // ---- os pedaços de rua (para medir a distância rápido: uma grade de 10 m)
  const segs = [], grade = new Map(), CEL = 10;
  const chave = (i, j) => i * 10007 + j;
  ruas.forEach((R) => {
    for (let i = 0; i < R.pts.length - 1; i++) {
      const a = R.pts[i], b = R.pts[i + 1], s = { a, b, meia: R.larg / 2 }; segs.push(s);
      const i0 = Math.floor((Math.min(a.x, b.x) - 6) / CEL), i1 = Math.floor((Math.max(a.x, b.x) + 6) / CEL);
      const j0 = Math.floor((Math.min(a.z, b.z) - 6) / CEL), j1 = Math.floor((Math.max(a.z, b.z) + 6) / CEL);
      for (let ii = i0; ii <= i1; ii++) for (let jj = j0; jj <= j1; jj++) { const k = chave(ii, jj); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(s); }
    }
  });
  // quanto falta para a beirada da rua mais perto (negativo: em cima da rua)
  function folgaDaRua(x, z) {
    const l = grade.get(chave(Math.floor(x / CEL), Math.floor(z / CEL)));
    let melhor = Infinity;
    if (l) for (const s of l) {
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, L2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((x - s.a.x) * dx + (z - s.a.z) * dz) / L2));
      const d = Math.hypot(x - s.a.x - dx * t, z - s.a.z - dz * t) - s.meia;
      if (d < melhor) melhor = d;
    }
    return melhor;
  }
  const naRua = (x, z) => folgaDaRua(x, z) < 0.3 || Math.hypot(x, z) < PRACA;

  // ---- os lotes
  const usados = ocupados.map((r) => ({ ...r }));
  const bate = (r, m) => usados.some((o) => r.x0 - m < o.x1 && r.x1 + m > o.x0 && r.z0 - m < o.z1 && r.z1 + m > o.z0);
  const lotes = [];
  let semente = 100;
  for (const R of ruas) {
    // o comprimento de cada ponto, para andar pela rua de metro em metro
    const acum = [0];
    for (let i = 1; i < R.pts.length; i++) acum.push(acum[i - 1] + Math.hypot(R.pts[i].x - R.pts[i - 1].x, R.pts[i].z - R.pts[i - 1].z));
    const total = acum[acum.length - 1];
    for (let s = 6 + rnd() * 6; s < total - 4; s += 13 + rnd() * 9) {
      let i = 1; while (acum[i] < s) i++;
      const a = R.pts[i - 1], b = R.pts[i], k = (s - acum[i - 1]) / (acum[i] - acum[i - 1]);
      const px = a.x + (b.x - a.x) * k, pz = a.z + (b.z - a.z) * k;
      const L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
      for (const lado of [1, -1]) {
        if (lotes.length >= maxLotes || rnd() < 0.18) continue;
        const bloco = rnd() < 0.24;
        const larg = bloco ? 10 + Math.round(rnd() * 4) : 7 + Math.round(rnd() * 3);
        const fundo = bloco ? 9 + Math.round(rnd() * 3) : 6 + Math.round(rnd() * 2);
        const meioN = Math.abs(nx) * larg / 2 + Math.abs(nz) * fundo / 2;
        const d = R.larg / 2 + 2.2 + meioN + rnd() * 1.5;
        const cx = px + nx * lado * d, cz = pz + nz * lado * d, r = Math.hypot(cx, cz);
        if (r > BORDA || r < PRACA + 8) continue;
        const ret = { x0: cx - larg / 2, x1: cx + larg / 2, z0: cz - fundo / 2, z1: cz + fundo / 2 };
        if (bate(ret, 2.5)) continue;
        // a casa não pode pisar em nenhuma rua (confere os cantos e o meio das paredes)
        let pisa = false;
        for (const [u, w] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5], [0.5, 0.5]]) {
          if (folgaDaRua(ret.x0 + (ret.x1 - ret.x0) * u, ret.z0 + (ret.z1 - ret.z0) * w) < 1.2) { pisa = true; break; }
        }
        if (pisa) continue;
        // a porta fica virada para a rua
        const vx = -nx * lado, vz = -nz * lado;
        const porta = Math.abs(vx) > Math.abs(vz) ? (vx > 0 ? '+x' : '-x') : (vz > 0 ? '+z' : '-z');
        usados.push(ret);
        lotes.push({ x: cx, z: cz, largura: larg, fundo, porta, semente: semente++, ...(bloco ? { andares: 3 + (rnd() < 0.5 ? 1 : 0), laje: true } : {}), longe: r > 70 });
      }
    }
  }

  // ---- sortear um ponto em cima de uma rua ou na praça (para o lixo e os destroços)
  const pesos = segs.map((s) => Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z)), soma = pesos.reduce((a, b) => a + b, 0);
  function pontoNaRua(r) {
    if (r() < 0.2) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * PRACA; return { x: Math.cos(a) * d, z: Math.sin(a) * d }; }
    let alvo = r() * soma, i = 0; while (i < segs.length - 1 && alvo > pesos[i]) { alvo -= pesos[i]; i++; }
    const s = segs[i], t = r(), dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, L = Math.hypot(dx, dz) || 1;
    const lat = (r() * 2 - 1) * (s.meia + 0.8); // um pouco também na beirada
    return { x: s.a.x + dx * t - dz / L * lat, z: s.a.z + dz * t + dx / L * lat };
  }
  return { ruas, lotes, naRua, folgaDaRua, pontoNaRua };
}

/**
 * Desenha as ruas e a praça: o asfalto rachado (com a largura que muda, pedaços faltando e buracos com terra)
 * e o chão de concreto quebrado da praça, com crateras.
 */
export function desenharCidade(cena, planta, altura) {
  const rnd = sorteio(77);
  // (01/01/2027) o asfalto desenhado pelo jogo: rachaduras em rede, manchas de terra, remendos e pedriscos (4 m por repetição)
  const asfalto = materialPBR('concreto-rachado', { metros: 3.5, cor: 0xd6d2ca, relevo: 1.4 }); // (a foto escaneada de concreto rachado e empoeirado, como a rua da foto de referência)
  const buraco = materialPBR('lama', { metros: 2.5, cor: 0x8a7a66 });
  const praca = materialPBR('piso', { metros: 3, cor: 0xc8c0b2 });
  asfalto.polygonOffset = true; asfalto.polygonOffsetFactor = -2; asfalto.polygonOffsetUnits = -2;
  // ruído procedural (fbm) por cima da foto: a areia do deserto cobre o asfalto e o chão da praça em manchas
  // (mais nas beiradas), e o asfalto muda de tom aos poucos (remendos e sol)
  for (const m of [asfalto, praca]) {
    const antes = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      antes(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('diffuseColor *= tpAmostra(map);', `diffuseColor *= tpAmostra(map);
        {
          vec2 pm = vPosMundo.xz;
          float n1 = ruidoAreia(pm * 0.08) * 0.6 + ruidoAreia(pm * 0.33) * 0.3 + ruidoAreia(pm * 1.4) * 0.1;
          float areia = smoothstep(0.52, 0.7, n1);
          diffuseColor.rgb *= mix(0.86, 1.1, ruidoAreia(pm * 0.03));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.38, 0.3), areia * 0.6);
        }`).replace('#include <common>', `#include <common>
        float ruidoAreiaH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ruidoAreia(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(ruidoAreiaH(i), ruidoAreiaH(i + vec2(1, 0)), f.x), mix(ruidoAreiaH(i + vec2(0, 1)), ruidoAreiaH(i + vec2(1, 1)), f.x), f.y); }`);
    };
    m.customProgramCacheKey = () => 'areia-' + m.name;
  }
  buraco.polygonOffset = true; buraco.polygonOffsetFactor = -4; buraco.polygonOffsetUnits = -4;
  const pos = [], idx = [], posB = [], idxB = [];
  const faixa = (A, B, wa, wb, y) => {
    const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, base = pos.length / 3;
    for (const [P, w] of [[A, wa], [B, wb]]) for (const s of [-1, 1]) pos.push(P.x + nx * s * w / 2, altura(P.x, P.z) + y, P.z + nz * s * w / 2);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); // virado para cima
  };
  const disco = (lp, li, x, z, r, y, lados = 12) => {
    const base = lp.length / 3; lp.push(x, altura(x, z) + y, z);
    for (let i = 0; i <= lados; i++) { const a = i / lados * Math.PI * 2, rr = r * (0.75 + rnd() * 0.45); lp.push(x + Math.cos(a) * rr, altura(x, z) + y, z + Math.sin(a) * rr); }
    for (let i = 0; i < lados; i++) li.push(base, base + 2 + i, base + 1 + i);
  };
  planta.ruas.forEach((R, ri) => {
    const y = 0.05 + ri * 0.004;
    let w0 = R.larg;
    for (let i = 0; i < R.pts.length - 1; i++) {
      const w1 = R.larg * (0.85 + rnd() * 0.3);
      // pedaços onde o asfalto sumiu (fica a terra)
      if (rnd() > 0.07) faixa(R.pts[i], R.pts[i + 1], w0, w1, y);
      // buracos de bomba e de desgaste
      if (rnd() < 0.22) { const t = rnd(), A = R.pts[i], B = R.pts[i + 1]; disco(posB, idxB, A.x + (B.x - A.x) * t + (rnd() - 0.5) * R.larg * 0.6, A.z + (B.z - A.z) * t + (rnd() - 0.5) * R.larg * 0.6, 0.6 + rnd() * 1.6, y + 0.01); }
      w0 = w1;
    }
  });
  // a praça: concreto quebrado com crateras
  const posP = [], idxP = [];
  disco(posP, idxP, 0, 0, PRACA + 1.5, 0.04, 40);
  for (let i = 0; i < 14; i++) { const a = rnd() * Math.PI * 2, d = 5 + rnd() * (PRACA - 6); disco(posB, idxB, Math.cos(a) * d, Math.sin(a) * d, 0.8 + rnd() * 2.2, 0.065); }
  const malha = (p, i, m, nome) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.computeVertexNormals();
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.name = nome; cena.add(o); return o;
  };
  return [malha(pos, idx, asfalto, 'ruas'), malha(posB, idxB, buraco, 'buracos'), malha(posP, idxP, praca, 'praca')];
}
