// Paraquedas: a mochila nas costas do personagem (quando está equipado) e o pano que abre no ar.
// O desenho do paraquedas (na mochila e no inventário) é feito aqui pelo código, sem imagem de fora.
import * as THREE from 'three';

// desenho do paraquedas: cúpula listrada com as cordas descendo até a pessoa
export function desenharParaquedas(tam = 128) {
  const c = document.createElement('canvas'); c.width = c.height = tam;
  const g = c.getContext('2d'), u = tam / 128;
  g.fillStyle = '#2f3a24'; g.fillRect(0, 0, tam, tam);
  const cx = 64 * u, cy = 58 * u, r = 46 * u;
  const cores = ['#ff7a1a', '#f4efe2'];
  for (let i = 0; i < 6; i++) {
    g.beginPath(); g.moveTo(cx, cy);
    g.arc(cx, cy, r, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
    g.closePath(); g.fillStyle = cores[i % 2]; g.fill();
  }
  g.strokeStyle = '#f4efe2'; g.lineWidth = 2 * u;
  for (const x of [18, 41, 64, 87, 110]) { g.beginPath(); g.moveTo(x * u, cy); g.lineTo(cx, 104 * u); g.stroke(); }
  g.fillStyle = '#ffb547'; g.beginPath(); g.arc(cx, 108 * u, 7 * u, 0, Math.PI * 2); g.fill();
  return c;
}

const mat = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85, ...extra });
const NCORDAS = 8;

export function criarParaquedas(cena) {
  // ---- mochila (presa às costas)
  const mochila = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.16), mat(0x3d4a2c));
  corpo.position.z = -0.08; corpo.castShadow = true; mochila.add(corpo);
  const tampa = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.18), mat(0x2f3a22));
  tampa.position.set(0, 0.2, -0.08); mochila.add(tampa);
  const tex = new THREE.CanvasTexture(desenharParaquedas(128)); tex.colorSpace = THREE.SRGBColorSpace;
  const emblema = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), mat(0xffffff, { map: tex }));
  emblema.position.set(0, -0.03, -0.161); emblema.rotation.y = Math.PI; mochila.add(emblema);
  for (const x of [-0.11, 0.11]) { // alças
    const alca = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.02), mat(0x1f2418));
    alca.position.set(x, 0, 0.005); mochila.add(alca);
  }
  const puxador = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(0xff7a1a));
  puxador.position.set(0.16, -0.2, -0.02); mochila.add(puxador);
  mochila.visible = false;
  cena.add(mochila);

  // ---- o pano aberto (cúpula listrada) e as cordas
  const pano = new THREE.Group();
  const gomos = 12, raio = 3.2;
  for (let i = 0; i < gomos; i++) {
    const geo = new THREE.SphereGeometry(raio, 4, 10, i * Math.PI * 2 / gomos, Math.PI * 2 / gomos, 0, Math.PI * 0.42);
    const m = new THREE.Mesh(geo, mat(i % 2 ? 0xf4efe2 : 0xff7a1a, { side: THREE.DoubleSide }));
    m.castShadow = true; pano.add(m);
  }
  pano.scale.set(1, 0.55, 1);
  const borda = [];
  for (let i = 0; i < NCORDAS; i++) {
    const a = i * Math.PI * 2 / NCORDAS, s = Math.sin(Math.PI * 0.42);
    borda.push(new THREE.Vector3(Math.cos(a) * raio * s, Math.cos(Math.PI * 0.42) * raio * 0.55, Math.sin(a) * raio * s));
  }
  const geoCordas = new THREE.BufferGeometry();
  geoCordas.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NCORDAS * 6), 3));
  const cordas = new THREE.LineSegments(geoCordas, new THREE.LineBasicMaterial({ color: 0xe8e2d0 }));
  cordas.frustumCulled = false;
  const grupoPano = new THREE.Group(); grupoPano.add(pano); grupoPano.visible = false; cordas.visible = false;
  cena.add(grupoPano, cordas);

  let abrir = 0;          // 0 fechado ... 1 aberto
  let aberto = false;
  const _v = new THREE.Vector3(), _c = new THREE.Vector3();

  return {
    mochila,
    get aberto() { return aberto; },
    get abrir() { return abrir; },
    abrirPano() { aberto = true; },
    fecharPano() { aberto = false; },
    // costas = { pos, quat } (onde fica a mochila); centro = posição do personagem; ang = para onde ele olha
    atualizar(dt, { equipado, costas, centro, ang, inclina = 0 }) {
      mochila.visible = equipado;
      if (equipado && costas) { mochila.position.copy(costas.pos); mochila.quaternion.copy(costas.quat); }
      abrir += ((aberto ? 1 : 0) - abrir) * (1 - Math.exp(-(aberto ? 5 : 7) * dt));
      if (!aberto && abrir < 0.02) abrir = 0;
      const ve = abrir > 0.01 && equipado;
      grupoPano.visible = cordas.visible = ve;
      if (!ve) return;
      // abre de baixo para cima, inchando; fechando, murcha e cai para trás
      const alt = 2.2 + 3.0 * abrir;
      grupoPano.position.set(centro.x - Math.sin(ang) * 0.6 * inclina, centro.y + alt, centro.z - Math.cos(ang) * 0.6 * inclina);
      grupoPano.rotation.set(0, ang, 0);
      const e = 0.15 + 0.85 * abrir;
      grupoPano.scale.set(e, aberto ? e : e * 0.4, e);
      grupoPano.updateMatrixWorld(true);
      // cordas: da borda do pano até a mochila (ou os ombros)
      const ponta = costas ? _c.copy(costas.pos) : _c.set(centro.x, centro.y + 1.4, centro.z);
      const arr = cordas.geometry.attributes.position.array;
      for (let i = 0; i < NCORDAS; i++) {
        _v.copy(borda[i]).applyMatrix4(pano.matrixWorld);
        arr.set([_v.x, _v.y, _v.z, ponta.x, ponta.y + 0.15, ponta.z], i * 6);
      }
      cordas.geometry.attributes.position.needsUpdate = true;
    },
  };
}
