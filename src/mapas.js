// Mapas desenhados pelo próprio jogo (num canvas), sem baixar imagem:
// - mapaNormaisAgua: o mapa de normais das ondinhas da água (o relevo que a luz e o reflexo "enxergam");
// - mapasCapim: o mapa alfa do capim (branco = folha, preto = vazio) e o mapa de cor (base escura, ponta clara).
// Os dois se repetem sem emenda.
import * as THREE from 'three';

// semente fixa: o desenho é sempre o mesmo
function sorteador(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

/** Mapa de normais das ondinhas: soma de ondas que fecham na borda (repete sem emenda). */
export function mapaNormaisAgua(lado = 256) {
  const sorte = sorteador(7);
  const ondas = [];
  for (let i = 0; i < 14; i++) {
    // frequências inteiras: a onda termina igual ao que começou, então a imagem emenda nas bordas
    const fx = Math.round((sorte() - 0.5) * 2 * (2 + i * 0.6)), fy = Math.round((sorte() - 0.5) * 2 * (2 + i * 0.6)) || 1;
    ondas.push({ fx, fy, fase: sorte() * Math.PI * 2, alt: 1 / (1 + i * 0.45) });
  }
  const altura = new Float32Array(lado * lado);
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    let h = 0;
    for (const o of ondas) h += o.alt * Math.sin((o.fx * x + o.fy * y) / lado * Math.PI * 2 + o.fase);
    altura[y * lado + x] = h;
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = lado;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(lado, lado);
  const H = (x, y) => altura[((y + lado) % lado) * lado + ((x + lado) % lado)];
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * 0.9, dy = (H(x, y + 1) - H(x, y - 1)) * 0.9;
    const n = new THREE.Vector3(-dx, -dy, 1).normalize();
    const k = (y * lado + x) * 4;
    img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** Mapa alfa do capim (folhas finas e curvas, recortadas) e o mapa de cor delas. */
export function mapasCapim(lado = 256) {
  const sorte = sorteador(11);
  const alfa = document.createElement('canvas'), cor = document.createElement('canvas');
  alfa.width = cor.width = lado; alfa.height = cor.height = lado;
  const a = alfa.getContext('2d'), c = cor.getContext('2d');
  a.fillStyle = '#000'; a.fillRect(0, 0, lado, lado);
  // cor: base mais escura e ponta mais clara (o tom de cada tufo vem da cor do capim)
  const g = c.createLinearGradient(0, lado, 0, 0);
  g.addColorStop(0, '#6e6458'); g.addColorStop(0.45, '#c8bca8'); g.addColorStop(1, '#fff6e4');
  c.fillStyle = g; c.fillRect(0, 0, lado, lado);
  // as folhas: base larga embaixo, afinando e curvando até a ponta
  for (let i = 0; i < 26; i++) {
    const x0 = lado * (0.18 + sorte() * 0.64), alto = lado * (0.45 + sorte() * 0.53);
    const curva = (sorte() - 0.5) * lado * 0.5, larg = lado * (0.012 + sorte() * 0.014);
    const xp = x0 + curva, yp = lado - alto;
    a.fillStyle = '#fff';
    a.beginPath();
    a.moveTo(x0 - larg, lado);
    a.quadraticCurveTo(x0 + curva * 0.2 - larg * 0.6, lado - alto * 0.55, xp, yp);
    a.quadraticCurveTo(x0 + curva * 0.2 + larg * 0.6, lado - alto * 0.55, x0 + larg, lado);
    a.closePath(); a.fill();
  }
  const tAlfa = new THREE.CanvasTexture(alfa), tCor = new THREE.CanvasTexture(cor);
  tAlfa.colorSpace = THREE.NoColorSpace; tCor.colorSpace = THREE.SRGBColorSpace;
  for (const t of [tAlfa, tCor]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; }
  return { alfa: tAlfa, cor: tCor };
}
