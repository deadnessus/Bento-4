// Texturas desenhadas pelo próprio jogo (01/01/2027, pedido do dono): em vez de cor lisa, o jogo pinta num
// <canvas> escondido a cor, o relevo e a aspereza de cada superfície, com ruído (manchas que se repetem em
// vários tamanhos), e entrega como CanvasTexture:
// - concreto: bege acinzentado, manchas de sujeira e de água escorrida, rachaduras escuras, lascas e pedaços do
//   reboco caídos com os tijolos aparecendo;
// - asfalto: cinza empoeirado, rachaduras em rede, manchas de terra, remendos e pedriscos.
// Cada textura é feita uma vez só (512 x 512) e repete (repeat) para ter detalhe de perto sem esticar.
import * as THREE from 'three';

function sorteio(s) { return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
// ruído de valor que dá a volta (as bordas da imagem casam: a repetição não aparece)
function criarRuido(N, semente) {
  const r = sorteio(semente), G = 256, g = new Float32Array(G * G); for (let i = 0; i < g.length; i++) g[i] = r();
  const f = (t) => t * t * (3 - 2 * t);
  return (x, y, p) => { // p: quantas células na largura da imagem
    const gx = x / N * p, gy = y / N * p, i = Math.floor(gx), j = Math.floor(gy), u = f(gx - i), v = f(gy - j);
    const a = (ii, jj) => g[((jj % p + p) % p) * G + ((ii % p + p) % p)];
    return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v;
  };
}
function fbm(rd, x, y, base, oit = 5) { let s = 0, a = 0.5, p = base, t = 0; for (let o = 0; o < oit; o++) { s += rd(x, y, p) * a; t += a; a *= 0.5; p *= 2; } return s / t; }

// as rachaduras: caminhos tortos que se dividem, desenhados numa camada (e repetidos nas bordas)
function rachaduras(ctx, N, r, quantas, largura) {
  ctx.lineCap = 'round';
  for (let k = 0; k < quantas; k++) {
    let x = r() * N, y = r() * N, a = r() * Math.PI * 2, w = largura * (0.6 + r());
    const passos = 20 + r() * 40;
    for (let i = 0; i < passos; i++) {
      const nx = x + Math.cos(a) * 6, ny = y + Math.sin(a) * 6;
      for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x + ox, y + oy); ctx.lineTo(nx + ox, ny + oy); ctx.stroke(); }
      x = nx; y = ny; a += (r() - 0.5) * 0.9; w *= 0.985;
      if (r() < 0.06) { const b = { x, y, a: a + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.6) }; let xx = b.x, yy = b.y, aa = b.a; for (let j = 0; j < 10; j++) { const mx = xx + Math.cos(aa) * 5, my = yy + Math.sin(aa) * 5; ctx.lineWidth = w * 0.6; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(mx, my); ctx.stroke(); xx = mx; yy = my; aa += (r() - 0.5) * 0.8; } }
    }
  }
}

// junta a cor, a altura e a aspereza numa textura de cada; e faz o mapa de relevo (normal) a partir da altura
function entregar(N, cor, alt, asp, repeticao) {
  const mk = (dados, srgb) => {
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); const img = g.createImageData(N, N);
    img.data.set(dados); g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeticao, repeticao); t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const bump = new Uint8ClampedArray(N * N * 4), rug = new Uint8ClampedArray(N * N * 4), nor = new Uint8ClampedArray(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const h = alt[i] * 255; bump.set([h, h, h, 255], i * 4);
    rug.set([255, asp[i] * 255, 0, 255], i * 4); // (no jeito do three: verde = aspereza; vermelho = oclusão; azul = metal)
    const x = i % N, y = (i / N) | 0, l = alt[y * N + (x + N - 1) % N], rr = alt[y * N + (x + 1) % N], u = alt[((y + N - 1) % N) * N + x], d = alt[((y + 1) % N) * N + x];
    const nx = (l - rr) * 6, ny = (d - u) * 6, nz = 1, m = Math.hypot(nx, ny, nz);
    nor.set([(nx / m * 0.5 + 0.5) * 255, (ny / m * 0.5 + 0.5) * 255, (nz / m * 0.5 + 0.5) * 255, 255], i * 4);
  }
  return { map: mk(cor, true), bumpMap: mk(bump, false), roughnessMap: mk(rug, false), normalMap: mk(nor, false) };
}

const cache = {};
/** Concreto/reboco velho de parede. tom: a cor base (número). Devolve { map, bumpMap, roughnessMap, normalMap }. */
export function texturaConcreto(tom = 0xcdc3b0, repeticao = 1) {
  const chave = 'c' + tom + '|' + repeticao; if (cache[chave]) return cache[chave];
  const N = 512, r = sorteio(91), rd = createR(N, 7), rd2 = createR(N, 21);
  const base = new THREE.Color(tom), cor = new Uint8ClampedArray(N * N * 4), alt = new Float32Array(N * N), asp = new Float32Array(N * N);
  // as rachaduras e as lascas numa camada à parte
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; rachaduras(g, N, r, 4, 1.1); // (finas e poucas: de longe quase não aparecem)
  const fenda = g.getImageData(0, 0, N, N).data;
  // os pedaços de reboco que caíram: manchas onde aparecem os tijolos
  const buracos = [];
  for (let k = 0; k < 2; k++) buracos.push({ x: r() * N, y: r() * N, rx: 30 + r() * 30, ry: 14 + r() * 14 }); // (poucos e baixos, como na foto de referência)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const m = fbm(rd, x, y, 4), fino = fbm(rd2, x, y, 32, 3), escorre = fbm(rd, x * 0.15, y, 10, 3);
    // o reboco caído: forma torta (ruído somado na distância ao centro do buraco)
    let tij = 0;
    for (const b of buracos) { let dx = Math.abs(x - b.x); dx = Math.min(dx, N - dx); let dy = Math.abs(y - b.y); dy = Math.min(dy, N - dy); const d = (dx / b.rx) ** 2 + (dy / b.ry) ** 2 + (fbm(rd2, x, y, 8, 3) - 0.5) * 3.2; if (d < 1) tij = Math.max(tij, 1 - d); } // (a borda bem torta: não vira um círculo)
    let R = base.r, G = base.g, B = base.b, h = 0.55 + (fino - 0.5) * 0.35 + (m - 0.5) * 0.2, a = 0.88;
    const sujo = 0.78 + m * 0.34 - Math.max(0, escorre - 0.55) * 0.6 * (y / N); // manchas e a água escorrida (mais em baixo)
    R *= sujo; G *= sujo; B *= sujo * 0.98;
    if (tij > 0.08) {
      // os tijolos: fileiras de 24 x 10 px desencontradas, com a argamassa clara entre eles
      const fila = Math.floor(y / 11), bx = (x + (fila % 2) * 12) % 24, by = y % 11, junta = bx < 2 || by < 2;
      const var1 = fbm(rd2, Math.floor((x + (fila % 2) * 12) / 24) * 24, fila * 11, 64, 1);
      if (junta) { R = 0.66; G = 0.64; B = 0.6; h = 0.3; } else { R = 0.6 + var1 * 0.12; G = 0.42 + var1 * 0.08; B = 0.33; h = 0.42 + fino * 0.1; }
      a = 0.95;
      if (tij < 0.2) { h = 0.65; R = base.r * 0.75; G = base.g * 0.72; B = base.b * 0.7; } // a borda lascada do reboco
    }
    if (fenda[i * 4] > 40) { const k = fenda[i * 4] / 255; R *= 1 - 0.45 * k; G *= 1 - 0.45 * k; B *= 1 - 0.45 * k; h -= 0.35 * k; }
    cor.set([R * 255, G * 255, B * 255, 255], i * 4); alt[i] = Math.max(0, Math.min(1, h)); asp[i] = a - (1 - m) * 0.06;
  }
  return (cache[chave] = entregar(N, cor, alt, asp, repeticao));
}
/** Asfalto velho, rachado e empoeirado. */
export function texturaAsfalto(repeticao = 1) {
  const chave = 'a' + repeticao; if (cache[chave]) return cache[chave];
  const N = 512, r = sorteio(57), rd = createR(N, 3), rd2 = createR(N, 33);
  const cor = new Uint8ClampedArray(N * N * 4), alt = new Float32Array(N * N), asp = new Float32Array(N * N);
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; rachaduras(g, N, r, 14, 1.4);
  const fenda = g.getImageData(0, 0, N, N).data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    const m = fbm(rd, x, y, 3), poeira = fbm(rd2, x, y, 6, 4), grao = rd2(x, y, 256), grao2 = rd(x, y, 128);
    let v = 0.38 + (m - 0.5) * 0.12 + (grao - 0.5) * 0.08, R = v, G = v * 0.98, B = v * 0.95, h = 0.5 + (grao - 0.5) * 0.5 + (grao2 - 0.5) * 0.3;
    const terra = Math.min(0.8, Math.max(0, poeira - 0.45) * 2.2);                         // manchas de terra e de poeira
    R = R * (1 - terra) + 0.62 * terra; G = G * (1 - terra) + 0.56 * terra; B = B * (1 - terra) + 0.47 * terra;
    if (grao > 0.93) { R += 0.18; G += 0.17; B += 0.15; h += 0.3; }         // os pedriscos claros
    const remendo = fbm(rd, x, y, 2, 2); if (remendo > 0.68) { R *= 0.7; G *= 0.7; B *= 0.72; }  // remendos mais escuros
    if (fenda[i * 4] > 40) { const k = fenda[i * 4] / 255; R *= 1 - 0.55 * k; G *= 1 - 0.55 * k; B *= 1 - 0.55 * k; h -= 0.5 * k; }
    cor.set([R * 255, G * 255, B * 255, 255], i * 4); alt[i] = Math.max(0, Math.min(1, h)); asp[i] = 0.92 - terra * 0.05;
  }
  return (cache[chave] = entregar(N, cor, alt, asp, repeticao));
}
function createR(N, s) { return criarRuido(N, s); }
