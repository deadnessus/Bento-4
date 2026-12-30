// Erosão pela água (30/12/2026, pedido do dono: "hydraulic erosion"). Simula milhares de gotas de chuva caindo
// nas montanhas: cada gota desce a encosta, arranca terra onde corre depressa e larga onde para ou fica lenta.
// Assim aparecem os sulcos e as ravinas que a chuva cava de verdade, e a terra que desce se junta no pé do morro.
// Roda uma vez, quando o mundo é montado, na grade das alturas (sempre igual: o sorteio tem semente fixa).

/**
 * alt: as alturas (L x L, a cada "cel" metros). peso(i, j): de 0 a 1, onde a erosão vale (1 = toda).
 */
export function erodir(alt, L, cel, peso, gotas = 60000) {
  const h = Float32Array.from(alt);
  let semente = 12345;
  const sorte = () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296);
  // a altura e a inclinação num ponto (entre os 4 vértices em volta)
  const em = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * L + i;
    const a = h[k], b = h[k + 1], c = h[k + L], d = h[k + L + 1];
    return { alt: a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v, gx: (b - a) * (1 - v) + (d - c) * v, gy: (c - a) * (1 - u) + (d - b) * u };
  };
  const INERCIA = 0.08, CAPACIDADE = 6, DEPOSITA = 0.3, ARRANCA = 0.35, EVAPORA = 0.02, GRAVIDADE = 4, PASSOS = 40;
  for (let g = 0; g < gotas; g++) {
    let x = 1 + sorte() * (L - 3), y = 1 + sorte() * (L - 3);
    if (peso(Math.floor(x), Math.floor(y)) <= 0.01) continue; // (só chove onde a erosão vale)
    let dx = 0, dy = 0, vel = 1, agua = 1, terra = 0;
    for (let p = 0; p < PASSOS; p++) {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * L + i;
      const e = em(x, y);
      dx = dx * INERCIA - e.gx * (1 - INERCIA); dy = dy * INERCIA - e.gy * (1 - INERCIA);
      const len = Math.hypot(dx, dy); if (len < 1e-6) break;
      dx /= len; dy /= len; x += dx; y += dy;
      if (x < 1 || y < 1 || x > L - 2 || y > L - 2) break;
      const desnivel = em(x, y).alt - e.alt;
      const cabe = Math.max(-desnivel * vel * agua * CAPACIDADE, 0.01);
      const w = peso(i, j);
      if (terra > cabe || desnivel > 0) {
        // larga terra (subindo, larga o que tapa o buraco; devagar, larga o que sobra)
        const larga = desnivel > 0 ? Math.min(desnivel, terra) : (terra - cabe) * DEPOSITA;
        terra -= larga;
        h[k] += larga * (1 - u) * (1 - v) * w; h[k + 1] += larga * u * (1 - v) * w; h[k + L] += larga * (1 - u) * v * w; h[k + L + 1] += larga * u * v * w;
      } else {
        // arranca terra (no máximo o desnível, para não cavar buracos)
        const tira = Math.min((cabe - terra) * ARRANCA, -desnivel);
        terra += tira;
        h[k] -= tira * (1 - u) * (1 - v) * w; h[k + 1] -= tira * u * (1 - v) * w; h[k + L] -= tira * (1 - u) * v * w; h[k + L + 1] -= tira * u * v * w;
      }
      vel = Math.sqrt(Math.max(0, vel * vel - desnivel * GRAVIDADE / cel * 10));
      agua *= 1 - EVAPORA;
    }
  }
  // um alisamento leve só no que mudou (as gotas deixam pontinhas na grade)
  for (let j = 1; j < L - 1; j++) for (let i = 1; i < L - 1; i++) {
    const k = j * L + i, w = peso(i, j); if (w <= 0) continue;
    const m = (h[k - 1] + h[k + 1] + h[k - L] + h[k + L]) / 4;
    alt[k] = alt[k] + ((h[k] * 0.7 + m * 0.3) - alt[k]) * w;
  }
}
