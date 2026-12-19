// Texturas feitas por código (sem arquivos de imagem): cor, relevo (normal map) e aspereza.
// Cada função devolve { map, normalMap, roughnessMap } prontos para um MeshStandardMaterial.
import * as THREE from 'three';

// ---------- ruído (value noise com fbm, repetível nas bordas)
function criarRuido(semente) {
  const N = 256, perm = new Uint8Array(N * 2), val = new Float32Array(N);
  let s = semente * 9301 + 49297;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N; i++) { perm[i] = i; val[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  const suave = (t) => t * t * (3 - 2 * t);
  // ruído 2D que se repete a cada "per" unidades (para a textura não ter emenda)
  function ruido(x, y, per) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = ((xi % per) + per) % per, y0 = ((yi % per) + per) % per, x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
    const v = (a, b) => val[perm[perm[a & 255] + (b & 255)]];
    const u = suave(xf), w = suave(yf);
    return (v(x0, y0) * (1 - u) + v(x1, y0) * u) * (1 - w) + (v(x0, y1) * (1 - u) + v(x1, y1) * u) * w;
  }
  return function fbm(x, y, oitavas = 5, base = 4) {
    let soma = 0, amp = 0.5, f = base, tot = 0;
    for (let o = 0; o < oitavas; o++) { soma += ruido(x * f, y * f, f) * amp; tot += amp; amp *= 0.5; f *= 2; }
    return soma / tot;
  };
}

// ---------- monta as 3 texturas a partir de uma função por pixel
// fn(u, v) devolve [r, g, b, altura(0..1), aspereza(0..1)]
function montar(tam, fn, forcaRelevo = 2, linhas = null) {
  const cor = new Uint8ClampedArray(tam * tam * 4), alt = new Float32Array(tam * tam), rug = new Uint8ClampedArray(tam * tam * 4);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const p = fn(x / tam, y / tam), i = y * tam + x;
    cor[i * 4] = p[0]; cor[i * 4 + 1] = p[1]; cor[i * 4 + 2] = p[2]; cor[i * 4 + 3] = 255;
    alt[i] = p[3];
    const g = p[4] * 255; rug[i * 4] = g; rug[i * 4 + 1] = g; rug[i * 4 + 2] = g; rug[i * 4 + 3] = 255;
  }
  if (linhas) linhas(cor, alt, rug, tam);
  const nor = new Uint8ClampedArray(tam * tam * 4);
  for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) {
    const a = (xx, yy) => alt[((yy + tam) % tam) * tam + ((xx + tam) % tam)];
    const dx = (a(x + 1, y) - a(x - 1, y)) * forcaRelevo, dy = (a(x, y + 1) - a(x, y - 1)) * forcaRelevo;
    const l = Math.hypot(dx, dy, 1), i = (y * tam + x) * 4;
    nor[i] = (-dx / l * 0.5 + 0.5) * 255; nor[i + 1] = (dy / l * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l * 0.5 + 0.5) * 255; nor[i + 3] = 255;
  }
  const tex = (dados, cs) => {
    const c = document.createElement('canvas'); c.width = c.height = tam;
    c.getContext('2d').putImageData(new ImageData(dados, tam, tam), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = cs; t.anisotropy = 8;
    return t;
  };
  return { map: tex(cor, THREE.SRGBColorSpace), normalMap: tex(nor, THREE.NoColorSpace), roughnessMap: tex(rug, THREE.NoColorSpace) };
}

const mix = (a, b, t) => a + (b - a) * t;
const mixCor = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const suave = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Terra seca e batida: marrom acinzentado, com torrões, pedrinhas e partes mais lisas.
export function texTerra(tam = 1024) {
  const f = criarRuido(11), g = criarRuido(23), h = criarRuido(57);
  return montar(tam, (u, v) => {
    const base = f(u, v, 6, 4);           // ondulação do terreno
    const torrao = g(u, v, 4, 24);        // torrões pequenos
    const grao = h(u, v, 2, 160);         // areia fina
    const pedr = suave(0.74, 0.8, h(u + 0.37, v + 0.11, 2, 40)); // pedrinhas espalhadas
    let c = mixCor([104, 90, 72], [146, 128, 104], base * 0.7 + torrao * 0.3);
    c = mixCor(c, [118, 112, 100], suave(0.55, 0.75, g(u, v, 3, 3)) * 0.5); // partes mais cinzentas
    c = mixCor(c, [128, 120, 108], pedr * 0.4);
    c = mixCor(c, [c[0] * 1.12, c[1] * 1.12, c[2] * 1.12], grao * 0.35);
    const alt = base * 0.35 + torrao * 0.35 + grao * 0.12 + pedr * 0.35;
    return [c[0], c[1], c[2], alt, mix(0.88, 1, torrao)];
  }, 3.5);
}
