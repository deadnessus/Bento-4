// Paraquedas: a mochila nas costas do personagem (quando está equipado) e o pano que abre no ar.
// O pano é como o dos paraquedistas de verdade (o "asa", retangular): 9 células infladas de tecido
// ripstop, o perfil de asa (mais grosso na frente, com as bocas abertas), as cordas em 4 linhas
// (A, B, C e D) descendo em cascata até os 4 tirantes presos nos ombros, as cordas de freio da
// borda de trás e o "slider" (o quadrado de pano que desce pelas cordas na abertura).
// Tudo é desenhado aqui pelo código, sem imagem de fora.
import * as THREE from 'three';
import { arredondar } from './personagem.js';
const redondo = (g, r) => { arredondar(g, r); return g; };

// cores das 9 células, da ponta esquerda à direita (como um paraquedas esportivo)
const CORES = ['#1d2f5e', '#f2f0ea', '#e0a21a', '#1d2f5e', '#c8331f', '#1d2f5e', '#e0a21a', '#f2f0ea', '#1d2f5e'];

// desenho do paraquedas (para a mochila e o inventário): a asa retangular de cima, com as cordas
export function desenharParaquedas(tam = 128) {
  const c = document.createElement('canvas'); c.width = c.height = tam;
  const g = c.getContext('2d'), u = tam / 128;
  g.fillStyle = '#23272a'; g.fillRect(0, 0, tam, tam);
  // a asa vista de frente: um arco largo com as células
  const n = CORES.length, cx = 64 * u, cy = 92 * u, R = 70 * u, a0 = -0.62, a1 = 0.62;
  for (let i = 0; i < n; i++) {
    const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n;
    g.beginPath();
    g.moveTo(cx + Math.sin(t0) * R, cy - Math.cos(t0) * R);
    g.lineTo(cx + Math.sin(t1) * R, cy - Math.cos(t1) * R);
    g.lineTo(cx + Math.sin(t1) * (R - 18 * u), cy - Math.cos(t1) * (R - 18 * u));
    g.lineTo(cx + Math.sin(t0) * (R - 18 * u), cy - Math.cos(t0) * (R - 18 * u));
    g.closePath(); g.fillStyle = CORES[i]; g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1 * u; g.stroke();
  }
  // cordas até a pessoa
  g.strokeStyle = 'rgba(235,232,222,0.8)'; g.lineWidth = 1 * u;
  for (let i = 0; i <= n; i += 2) {
    const t = a0 + (a1 - a0) * i / n;
    g.beginPath(); g.moveTo(cx + Math.sin(t) * (R - 18 * u), cy - Math.cos(t) * (R - 18 * u)); g.lineTo(cx + (i < n / 2 ? -4 : 4) * u, 104 * u); g.stroke();
  }
  g.fillStyle = '#9aa08a'; g.beginPath(); g.arc(cx, 110 * u, 6 * u, 0, Math.PI * 2); g.fill();
  return c;
}

// tecido ripstop: a trama fina com os quadradinhos de reforço e um pouco de sujeira
function texturaRipstop() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { // fios
    const v = 225 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1);
  }
  g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1.2;
  for (let x = 0; x <= 256; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(256, x); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

const mat = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85, ...extra });

// medidas do pano (em metros): parecidas com um paraquedas de 190 pés quadrados
const CELULAS = 9, ENV = 7.4, CORDA = 2.7, ESPESSURA = 0.16, RAIO_ARCO = 7.5;
const SUB = 6, NC = 18;          // divisões em cada célula e ao longo da corda do perfil
const LINHAS = [0.06, 0.3, 0.56, 0.84]; // onde as cordas A, B, C e D se prendem na parte de baixo
const ALTURA = 3.3;              // dos ombros até a parte de baixo do pano, aberto

// perfil de asa (NACA, com um pouco de curvatura): c de 0 (frente) a 1 (trás)
function perfilCima(c) {
  const yt = 5 * ESPESSURA * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
  return yt + 0.04 * Math.sin(Math.PI * c);
}
function perfilBaixo(c) { return -0.012 * Math.sin(Math.PI * c) + 0.04 * Math.sin(Math.PI * c) * 0.5; }

// ponto do pano: s de -1 (ponta esquerda) a 1 (direita), c ao longo do perfil, y altura no perfil.
// As células ficam num arco (as pontas mais baixas) e incham entre as nervuras.
function pontoDoPano(s, c, y, alvo, incha = 0) {
  const ang = s * (ENV / 2) / RAIO_ARCO;
  const r = RAIO_ARCO + y + incha;
  return alvo.set(Math.sin(ang) * r, Math.cos(ang) * r - RAIO_ARCO, (0.35 - c) * CORDA);
}

function geometriaDoPano() {
  const cols = CELULAS * SUB;
  const pos = [], uv = [], cor = [], idx = [];
  const v = new THREE.Vector3(), col = new THREE.Color();
  // duas superfícies: a de cima (do bordo de ataque ao de fuga) e a de baixo (com a boca aberta na frente)
  for (const sup of ['cima', 'baixo']) {
    const base = pos.length / 3;
    const c0 = sup === 'cima' ? 0 : 0.07; // a boca das células: a parte de baixo começa um pouco atrás
    for (let i = 0; i <= cols; i++) {
      const s = -1 + 2 * i / cols, cel = Math.min(CELULAS - 1, Math.floor(i / SUB)), f = (i % SUB) / SUB;
      const bolha = Math.sin(Math.PI * (i === cols ? 1 : f)); // incha no meio da célula e aperta nas nervuras
      col.set(CORES[cel]);
      for (let j = 0; j <= NC; j++) {
        const c = c0 + (1 - c0) * (j / NC) ** 1.4;
        const esp = perfilCima(c) - perfilBaixo(c);
        const y = sup === 'cima' ? perfilCima(c) + bolha * esp * 0.12 : perfilBaixo(c) - bolha * esp * 0.06;
        pontoDoPano(s, c, y, v);
        pos.push(v.x, v.y, v.z); uv.push(i / SUB * 1.2, c * 3); cor.push(col.r, col.g, col.b);
      }
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < NC; j++) {
      const a = base + i * (NC + 1) + j, b = a + NC + 1;
      if (sup === 'cima') idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// as nervuras (as paredes de pano entre as células), que aparecem pelas bocas
function geometriaNervuras() {
  const pos = [], idx = [];
  const v = new THREE.Vector3();
  for (let k = 0; k <= CELULAS; k++) {
    const s = -1 + 2 * k / CELULAS, base = pos.length / 3;
    for (let j = 0; j <= NC; j++) {
      const c = (j / NC) ** 1.4;
      pontoDoPano(s, c, perfilCima(c), v); pos.push(v.x, v.y, v.z);
      pontoDoPano(s, c, perfilBaixo(c), v); pos.push(v.x, v.y, v.z);
    }
    for (let j = 0; j < NC; j++) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function criarParaquedas(cena) {
  // ---- mochila (o "container" do paraquedista, presa às costas)
  const mochila = new THREE.Group();
  const preto = mat(0x1f2124, { roughness: 0.75 }), cinza = mat(0x3a3e42, { roughness: 0.7 });
  const corpo = new THREE.Mesh(redondo(new THREE.BoxGeometry(0.36, 0.5, 0.17, 3, 4, 2), 0.05), preto);
  corpo.position.z = -0.085; corpo.castShadow = true; mochila.add(corpo);
  const tampa = new THREE.Mesh(redondo(new THREE.BoxGeometry(0.34, 0.16, 0.06, 2, 2, 1), 0.02), cinza); // aba do reserva, em cima
  tampa.position.set(0, 0.17, -0.175); mochila.add(tampa);
  const aba = new THREE.Mesh(redondo(new THREE.BoxGeometry(0.32, 0.26, 0.04, 2, 2, 1), 0.02), cinza); // aba do principal, embaixo
  aba.position.set(0, -0.1, -0.175); mochila.add(aba);
  const tex = new THREE.CanvasTexture(desenharParaquedas(128)); tex.colorSpace = THREE.SRGBColorSpace;
  const emblema = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), mat(0xffffff, { map: tex }));
  emblema.position.set(0, -0.1, -0.197); emblema.rotation.y = Math.PI; mochila.add(emblema);
  for (const x of [-0.11, 0.11]) { // alças e tirantes dobrados nos ombros
    const alca = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.52, 0.018), mat(0x15171a));
    alca.position.set(x, 0, 0.004); mochila.add(alca);
    const ombro = new THREE.Mesh(redondo(new THREE.BoxGeometry(0.06, 0.05, 0.1), 0.015), cinza);
    ombro.position.set(x * 1.3, 0.25, -0.03); mochila.add(ombro);
  }
  const puxador = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), mat(0xd8a21c, { roughness: 0.5 })); // o "hacky" do piloto, embaixo
  puxador.position.set(0.12, -0.27, -0.12); mochila.add(puxador);
  const pino = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), mat(0xb8bcc0, { metalness: 0.8, roughness: 0.3 }));
  pino.position.set(0.0, 0.03, -0.2); mochila.add(pino);
  mochila.visible = false;
  cena.add(mochila);

  // ---- o pano aberto
  const pano = new THREE.Group();
  const matPano = new THREE.MeshStandardMaterial({ map: texturaRipstop(), vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  const casca = new THREE.Mesh(geometriaDoPano(), matPano); casca.castShadow = true; pano.add(casca);
  const nervuras = new THREE.Mesh(geometriaNervuras(), new THREE.MeshStandardMaterial({ color: 0xb8b2a4, roughness: 0.9, side: THREE.DoubleSide }));
  pano.add(nervuras);
  const grupoPano = new THREE.Group(); grupoPano.add(pano); grupoPano.visible = false;
  cena.add(grupoPano);

  // pontos onde as cordas se prendem (na parte de baixo, em cada nervura) e as do freio (borda de trás)
  const presos = [];   // { p: Vector3 local, lado: -1 | 1, tras: bool }
  const v = new THREE.Vector3();
  for (let k = 0; k <= CELULAS; k++) {
    const s = -1 + 2 * k / CELULAS, lado = s < 0 ? -1 : 1;
    for (let l = 0; l < LINHAS.length; l++) presos.push({ p: pontoDoPano(s, LINHAS[l], perfilBaixo(LINHAS[l]), new THREE.Vector3()), lado, tras: l >= 2 });
  }
  const freios = [];
  for (let k = 0; k <= CELULAS; k++) {
    const s = -1 + 2 * k / CELULAS; if (Math.abs(s) < 0.35) continue;
    freios.push({ p: pontoDoPano(s, 1, perfilBaixo(1), new THREE.Vector3()), lado: s < 0 ? -1 : 1 });
  }
  // cordas: cada uma vai do pano até um ponto de junção (a cascata) e dali até o tirante
  const NSEG = presos.length + freios.length + 4; // + os 4 tirantes
  const geoCordas = new THREE.BufferGeometry();
  geoCordas.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NSEG * 2 * 3 * 2), 3));
  const cordas = new THREE.LineSegments(geoCordas, new THREE.LineBasicMaterial({ color: 0xd9d4c4, transparent: true, opacity: 0.85 }));
  cordas.frustumCulled = false; cordas.visible = false;
  const tirantes = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 6), 3)),
    new THREE.LineBasicMaterial({ color: 0x15171a }));
  tirantes.frustumCulled = false; tirantes.visible = false;
  // o slider: o quadrado de pano que desce pelas cordas (fica um pouco acima dos tirantes)
  const slider = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.55), new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.8, side: THREE.DoubleSide }));
  slider.visible = false;
  cena.add(cordas, tirantes, slider);

  let abrir = 0;          // 0 fechado ... 1 aberto
  let aberto = false;
  let angAntes = null, inclinaLado = 0;
  const _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Vector3();
  const ombro = [new THREE.Vector3(), new THREE.Vector3()], topo = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const cima = new THREE.Vector3(0, 1, 0);

  return {
    mochila,
    get aberto() { return aberto; },
    get abrir() { return abrir; },
    abrirPano() { aberto = true; },
    fecharPano() { aberto = false; },
    // costas = { pos, quat } (onde fica a mochila); centro = posição do personagem; ang = para onde ele olha
    atualizar(dt, { equipado, costas, centro, ang }) {
      mochila.visible = equipado;
      if (equipado && costas) { mochila.position.copy(costas.pos); mochila.quaternion.copy(costas.quat); }
      abrir += ((aberto ? 1 : 0) - abrir) * (1 - Math.exp(-(aberto ? 2.6 : 3.5) * dt));
      if (!aberto && abrir < 0.02) abrir = 0;
      const ve = abrir > 0.01 && equipado;
      grupoPano.visible = cordas.visible = tirantes.visible = slider.visible = ve;
      // virando, o pano inclina para o lado da curva
      if (angAntes === null) angAntes = ang;
      let dAng = ang - angAntes; dAng = Math.atan2(Math.sin(dAng), Math.cos(dAng)); angAntes = ang;
      inclinaLado += (THREE.MathUtils.clamp(-dAng / Math.max(dt, 1e-3) * 0.25, -0.45, 0.45) - inclinaLado) * (1 - Math.exp(-3 * dt));
      if (!ve) return;

      // os ombros (onde os tirantes se prendem): dos dois lados, em cima da mochila
      if (costas) {
        for (let i = 0; i < 2; i++) ombro[i].set(i ? 0.15 : -0.15, 0.25, -0.03).applyQuaternion(costas.quat).add(costas.pos);
      } else {
        const lx = Math.cos(ang) * 0.15, lz = -Math.sin(ang) * 0.15;
        ombro[0].set(centro.x - lx, centro.y + 1.45, centro.z - lz); ombro[1].set(centro.x + lx, centro.y + 1.45, centro.z + lz);
      }
      _c.copy(ombro[0]).add(ombro[1]).multiplyScalar(0.5);

      // abrindo: o slider segura, as células enchem do meio para as pontas e o pano sobe;
      // fechando (pousou): o pano murcha e cai para trás
      const a = abrir, enche = aberto ? Math.min(1, a * 1.15) : a;
      const alt = 0.8 + (ALTURA - 0.8) * Math.min(1, a * 1.3);
      const fx = Math.sin(ang), fz = Math.cos(ang);
      const frente = aberto ? 0.55 * a : -2.2 * (1 - a);
      grupoPano.position.set(_c.x + fx * frente, _c.y + alt - (aberto ? 0 : (1 - a) * 2.5), _c.z + fz * frente);
      grupoPano.rotation.set(0, ang, 0);
      pano.rotation.set(aberto ? 0.12 : -1.2 * (1 - a), 0, inclinaLado * a); // nariz um pouco para baixo, como voa de verdade
      pano.scale.set(0.18 + 0.82 * enche ** 0.8, 0.3 + 0.7 * enche, 0.45 + 0.55 * enche);
      grupoPano.updateMatrixWorld(true);

      // os 4 tirantes: dos ombros até 0,5 m acima (frente e trás de cada lado)
      for (let i = 0; i < 4; i++) {
        const o = ombro[i >> 1], tras = i & 1;
        topo[i].set(o.x + fx * (tras ? -0.04 : 0.04), o.y + 0.5 * Math.min(1, a * 2), o.z + fz * (tras ? -0.04 : 0.04));
      }
      const tar = tirantes.geometry.attributes.position.array;
      for (let i = 0; i < 4; i++) { const o = ombro[i >> 1]; tar.set([o.x, o.y, o.z, topo[i].x, topo[i].y, topo[i].z], i * 6); }
      tirantes.geometry.attributes.position.needsUpdate = true;

      // as cordas, em cascata: do pano até a junção do grupo e dali até o tirante
      const arr = cordas.geometry.attributes.position.array;
      let n = 0;
      const seg = (p, q) => { arr.set([p.x, p.y, p.z, q.x, q.y, q.z], n * 6); n++; };
      const juntar = (p, t) => _w.copy(p).lerp(t, 0.7);
      for (const pr of presos) {
        const p = v.copy(pr.p).applyMatrix4(pano.matrixWorld);
        const t = topo[(pr.lado < 0 ? 0 : 2) + (pr.tras ? 1 : 0)];
        const j = juntar(p, t).clone();
        seg(p, j); seg(j, t);
      }
      for (const fr of freios) { // freio: da borda de trás até o tirante de trás
        const p = v.copy(fr.p).applyMatrix4(pano.matrixWorld);
        const t = topo[fr.lado < 0 ? 1 : 3];
        const j = juntar(p, t).clone(); seg(p, j); seg(j, t);
      }
      while (n < NSEG * 2) seg(_c, _c);
      cordas.geometry.attributes.position.needsUpdate = true;

      // o slider: logo acima dos tirantes, deitado
      slider.position.set(_c.x, _c.y + 0.5 * Math.min(1, a * 2) + 0.12, _c.z);
      _q.setFromAxisAngle(cima, ang); slider.quaternion.copy(_q); slider.rotateX(-Math.PI / 2);
      slider.scale.setScalar(Math.max(0.3, a));
    },
  };
}
