// A atmosfera das ruas (01/01/2027, pedido do dono, a foto de referência):
// - feixes de luz diagonais: planos compridos e meio transparentes, com um degradê suave, na direção do sol,
//   entre os prédios; giram em volta do próprio eixo para ficar de frente para a câmera; só de dia;
// - fumaça baixa: dezenas de nuvenzinhas de fumaça e poeira que andam devagar rente ao chão das ruas.
// Juntam-se ao que o jogo já tinha: a luz no ar (luzglobal.js) e a poeira e as cinzas (particulas.js).
import * as THREE from 'three';

function degrade(w, h, pintar) { const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export function criarAtmosfera(cena, { ruas, altura, dirSol }) {
  let s = 777; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grupo = new THREE.Group(); grupo.name = 'atmosfera'; cena.add(grupo);
  // o feixe: claro no meio e sumindo nas bordas e nas pontas
  const texFeixe = degrade(64, 256, (g, w, h) => {
    const lado = g.createLinearGradient(0, 0, w, 0); lado.addColorStop(0, 'rgba(255,255,255,0)'); lado.addColorStop(0.5, 'rgba(255,255,255,1)'); lado.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lado; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-in';
    const ponta = g.createLinearGradient(0, 0, 0, h); ponta.addColorStop(0, 'rgba(0,0,0,0)'); ponta.addColorStop(0.25, 'rgba(0,0,0,1)'); ponta.addColorStop(0.8, 'rgba(0,0,0,.7)'); ponta.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ponta; g.fillRect(0, 0, w, h);
  });
  const matFeixe = new THREE.MeshBasicMaterial({ map: texFeixe, color: 0xffe2b8, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const feixes = [];
  const pontosDeRua = [];
  for (const r of ruas) for (let i = 1; i < r.pts.length; i += 2) if (Math.hypot(r.pts[i].x, r.pts[i].z) < 230) pontosDeRua.push(r.pts[i]);
  for (let k = 0; k < 46 && pontosDeRua.length; k++) {
    const p = pontosDeRua[Math.floor(rnd() * pontosDeRua.length)];
    const comp = 16 + rnd() * 14, larg = 2 + rnd() * 3.5;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, comp), matFeixe.clone());
    m.userData = { x: p.x + (rnd() - 0.5) * 8, z: p.z + (rnd() - 0.5) * 8, comp, forca: 0.5 + rnd() * 0.5 };
    m.renderOrder = 5; m.frustumCulled = false; grupo.add(m); feixes.push(m);
  }
  // a fumaça baixa
  const texFumaca = degrade(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
  const fumacas = [];
  for (let k = 0; k < 70 && pontosDeRua.length; k++) {
    const p = pontosDeRua[Math.floor(rnd() * pontosDeRua.length)];
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFumaca, color: 0xcfc3b0, transparent: true, opacity: 0.16, depthWrite: false }));
    const tam = 4 + rnd() * 6; sp.scale.set(tam * 1.6, tam * 0.7, 1);
    sp.userData = { x0: p.x + (rnd() - 0.5) * 6, z0: p.z + (rnd() - 0.5) * 6, fase: rnd() * 100, vel: 0.2 + rnd() * 0.4, tam };
    grupo.add(sp); fumacas.push(sp);
  }
  // (02/01/2027, a foto de referência) colunas de fumaça escura subindo de prédios queimados, longe, no meio da cidade
  const colunas = [];
  for (let c = 0; c < 5 && pontosDeRua.length; c++) {
    const p = pontosDeRua[Math.floor(rnd() * pontosDeRua.length)], x0 = p.x + (rnd() - 0.5) * 20, z0 = p.z + (rnd() - 0.5) * 20;
    for (let k = 0; k < 26; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: texFumaca, color: 0x6e6862, transparent: true, opacity: 0, depthWrite: false }));
      sp.userData = { x0, z0, idade: k / 26, vel: 0.045 + rnd() * 0.01, giro: rnd() * 6.28 };
      sp.material.rotation = rnd() * 6.28;
      grupo.add(sp); colunas.push(sp);
    }
  }
  const eixo = new THREE.Vector3(), paraCam = new THREE.Vector3(), lado = new THREE.Vector3(), frente = new THREE.Vector3(), mtx = new THREE.Matrix4();
  let t = 0;
  function atualizar(dt, camera) {
    t += dt;
    const dia = THREE.MathUtils.clamp(dirSol.y * 5, 0, 1);
    eixo.copy(dirSol).normalize(); // o feixe vai do sol para o chão (o eixo comprido do plano)
    for (const m of feixes) {
      const u = m.userData, y0 = altura(u.x, u.z);
      const d = Math.hypot(u.x - camera.position.x, u.z - camera.position.z);
      m.visible = dia > 0.02 && d < 140 && d > 3;
      if (!m.visible) continue;
      // o meio do feixe: metade do comprimento acima do chão, na direção do sol
      m.position.set(u.x, y0, u.z).addScaledVector(eixo, u.comp * 0.5);
      paraCam.subVectors(camera.position, m.position);
      lado.crossVectors(eixo, paraCam).normalize(); frente.crossVectors(lado, eixo).normalize();
      mtx.makeBasis(lado, eixo, frente); m.quaternion.setFromRotationMatrix(mtx);
      // mais forte olhando para o lado do sol, e mais fraco bem de perto (para não tapar a tela)
      const contra = Math.max(0, -paraCam.normalize().dot(eixo)) * 0.6 + 0.4;
      m.material.opacity = 0.11 * u.forca * dia * contra * THREE.MathUtils.clamp((d - 3) / 10, 0, 1);
    }
    for (const sp of colunas) {
      const u = sp.userData; u.idade = (u.idade + dt * u.vel) % 1;
      const h = u.idade * 45, tam = 3 + u.idade * 16;
      const x = u.x0 + u.idade * 14 + Math.sin(u.giro + u.idade * 6) * 1.5, z = u.z0 + u.idade * 6;
      sp.position.set(x, altura(u.x0, u.z0) + 4 + h, z); sp.scale.set(tam, tam, 1);
      sp.material.opacity = 0.55 * Math.min(1, u.idade * 8) * (1 - u.idade);
    }
    for (const sp of fumacas) {
      const u = sp.userData, a = t * u.vel * 0.15 + u.fase;
      const x = u.x0 + Math.sin(a) * 4 + t * u.vel * 0.3 % 0, z = u.z0 + Math.cos(a * 0.8) * 3;
      const d = Math.hypot(x - camera.position.x, z - camera.position.z);
      sp.visible = d < 110; if (!sp.visible) continue;
      sp.position.set(x, altura(x, z) + u.tam * 0.2, z);
      sp.material.opacity = (0.1 + 0.05 * Math.sin(a * 2)) * THREE.MathUtils.clamp((d - 2) / 8, 0, 1) * (0.5 + dia * 0.5);
    }
  }
  return { grupo, atualizar, feixes, fumacas, colunas };
}
