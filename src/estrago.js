// O estrago de guerra nas casas da cidade (01/01/2027, pedido do dono: "está tudo muito quadrado", a foto de
// referência): em cada casa, buracos no reboco com os tijolos aparecendo, grupos de marcas de tiro e montes de
// entulho de forma torta encostados nas paredes. Tudo desenhado pelo jogo; cada tipo é uma peça só para a cidade
// inteira (instanciamento), para não pesar.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

function pintar(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function contornoTorto(ctx, cx, cy, rx, ry, pontas, sorte) { ctx.beginPath(); for (let k = 0; k <= pontas; k++) { const a = k / pontas * Math.PI * 2, r = 0.62 + sorte() * 0.38; const x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); }

// o buraco no reboco: a borda quebrada e, dentro, os tijolos velhos com a argamassa e a sombra
export function texturaBuraco(v = 0) {
  return pintar(256, 256, (ctx) => {
    let q = 77 + v * 13; const sorte = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    contornoTorto(ctx, 128, 128, 122, 112, 26, sorte); ctx.fillStyle = '#8f8a82'; ctx.fill();
    ctx.save(); contornoTorto(ctx, 128, 130, 102, 90, 20, sorte); ctx.clip();
    for (let y = 0; y < 256; y += 18) for (let x = -20; x < 276; x += 38) { const o = (y / 18) % 2 ? 19 : 0, t = 0.62 + sorte() * 0.3; ctx.fillStyle = `rgb(${128 * t | 0},${88 * t | 0},${72 * t | 0})`; ctx.fillRect(x + o, y, 35, 15); }
    ctx.fillStyle = 'rgba(120,116,108,.95)'; for (let y = 15; y < 256; y += 18) ctx.fillRect(0, y, 256, 3);
    const sombra = ctx.createRadialGradient(128, 128, 20, 128, 128, 112); sombra.addColorStop(0, 'rgba(0,0,0,0.05)'); sombra.addColorStop(1, 'rgba(0,0,0,.6)'); ctx.fillStyle = sombra; ctx.fillRect(0, 0, 256, 256);
    ctx.restore();
  });
}
// as marcas de tiro: furinhos escuros com o concreto lascado em volta, sem anel claro
export function texturaTiros() {
  return pintar(256, 256, (ctx) => {
    let q = 991; const sorte = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 30; k++) {
      const x = 24 + sorte() * 208, y = 24 + sorte() * 208, r = 2 + sorte() * 3.5;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, 'rgba(25,22,20,1)'); gr.addColorStop(0.3, 'rgba(50,47,44,.85)'); gr.addColorStop(0.6, 'rgba(95,90,84,.35)'); gr.addColorStop(1, 'rgba(95,90,84,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 7); ctx.fill();
    }
  });
}
function pedraGeo(seed) { const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position; let q = seed; const s = () => ((q = (q * 16807) % 2147483647) / 2147483647); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + s() * 0.6), p.getY(i) * (0.5 + s() * 0.5), p.getZ(i) * (0.7 + s() * 0.6)); geo.computeVertexNormals(); return geo; }

// um quadrado de lado w, na parede, encosta em algum vão (janela ou porta) da mesma parede?
function cruzaVao(c, x, y, z, nx, nz, w) {
  const vaos = [...(c.janelas || []).map((j) => ({ x: j.x, z: j.z, y0: j.y - 0.6, y1: j.y + 0.6, nx: j.nx, nz: j.nz, larg: j.larg })), ...(c.portas || [])];
  for (const v of vaos) {
    if (v.nx !== nx || v.nz !== nz) continue;
    const ao = Math.abs(nx ? z - v.z : x - v.x), fora = Math.abs(nx ? x - v.x : z - v.z);
    if (fora > 0.5) continue; // outra parede paralela
    if (ao < v.larg / 2 + w / 2 && y + w * 0.45 > v.y0 && y - w * 0.45 < v.y1) return true;
  }
  return false;
}

export function criarEstrago(cena, casas, { altura }) {
  let s = 2027; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grupo = new THREE.Group(); grupo.name = 'estrago'; cena.add(grupo);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
  const buracos = [[], [], []], tiros = [], pedras = [[], [], [], [], [], []];
  for (const c of casas) {
    const js = c.janelas; if (!js || !js.length) continue;
    const nb = 1 + Math.floor(rnd() * 2.5), nt = 1 + Math.floor(rnd() * 3);
    for (let k = 0; k < nb + nt; k++) {
      const j = js[Math.floor(rnd() * js.length)], w = k < nb ? 0.7 + rnd() * 0.8 : 0.8 + rnd() * 0.9;
      // fica no pedaço de parede ao lado da janela, inteiro fora do vão (nem da janela, nem da porta)
      const lado = (rnd() < 0.5 ? -1 : 1) * (j.larg * 0.5 + 0.08 + w / 2);
      const x = j.x + j.nx * 0.145 + j.nz * lado, z = j.z + j.nz * 0.145 - j.nx * lado, y = j.y + (rnd() - 0.5) * 0.8, ang = Math.atan2(j.nx, j.nz);
      if (cruzaVao(c, x, y, z, j.nx, j.nz, w)) continue;
      (k < nb ? buracos[k % 3] : tiros).push({ x, y, z, ang, w, giro: rnd() * 6.28 });
    }
    // um monte de entulho encostado numa parede de baixo, em parte das casas
    if (rnd() < 0.55) {
      const baixas = js.filter((j) => j.andar === 0); const j = (baixas.length ? baixas : js)[Math.floor(rnd() * (baixas.length || js.length))];
      const cx = j.x + j.nx * (0.9 + rnd() * 0.6), cz = j.z + j.nz * (0.9 + rnd() * 0.6), raio = 0.7 + rnd() * 1.1, alt = 0.35 + rnd() * 0.6, y0 = altura(cx, cz);
      const n = 10 + Math.floor(rnd() * 14);
      for (let k = 0; k < n; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * raio, t = 0.1 + rnd() * 0.26; pedras[k % 6].push({ x: cx + Math.cos(a) * d, y: y0 + Math.max(t * 0.35, alt * (1 - d / raio) * (0.4 + rnd() * 0.6)), z: cz + Math.sin(a) * d, t, r: [rnd() * 3, rnd() * 3, rnd() * 3] }); }
    }
  }
  const decalque = (tex, lista) => {
    if (!lista.length) return;
    const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.04, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, lista.length);
    lista.forEach((o, k) => { P.set(o.x, o.y, o.z); Q.setFromEuler(E.set(0, o.ang, o.giro * 0.1)); S.set(o.w, o.w * 0.85, 1); im.setMatrixAt(k, M.compose(P, Q, S)); });
    im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im);
  };
  buracos.forEach((l, i) => decalque(texturaBuraco(i), l));
  decalque(texturaTiros(), tiros);
  const mats = [materialPBR('concreto-rachado', { metros: 1.2, cor: 0xbcb8b0, relevo: 1.6 }), materialPBR('reboco-gasto', { metros: 1.5, cor: 0xc4c0b8, relevo: 1.4 })];
  pedras.forEach((l, i) => {
    if (!l.length) return;
    const im = new THREE.InstancedMesh(pedraGeo(11 + i * 37), mats[i % 2], l.length);
    l.forEach((o, k) => { P.set(o.x, o.y, o.z); Q.setFromEuler(E.set(o.r[0], o.r[1], o.r[2])); S.setScalar(o.t); im.setMatrixAt(k, M.compose(P, Q, S)); });
    im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im);
  });
  return { grupo, quantos: { buracos: buracos.reduce((a, l) => a + l.length, 0), tiros: tiros.length, pedras: pedras.reduce((a, l) => a + l.length, 0) } };
}
