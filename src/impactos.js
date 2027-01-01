// Os impactos das balas (01/01/2027, pedido do dono: "efeitos de impacto detalhados"):
// - no metal: faíscas quentes que voam, caem e apagam, e um clarão de luz rápido;
// - no concreto, na pedra, na madeira e no chão: estilhaços que saltam e quicam, e poeira;
// - em tudo: uma nuvem de fumaça que cresce e se desfaz aos poucos;
// - e a marca do tiro (o buraco, com a borda lascada) que fica na parede e no chão (as 180 últimas).
// Tudo é reaproveitado (listas de tamanho fixo e desenho instanciado): muitos tiros não pesam mais.
import * as THREE from 'three';

function texturaBuraco() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r0 = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  r0.addColorStop(0, 'rgba(10,8,6,1)'); r0.addColorStop(0.22, 'rgba(25,20,16,0.95)'); r0.addColorStop(0.45, 'rgba(60,52,44,0.55)'); r0.addColorStop(1, 'rgba(60,52,44,0)');
  g.fillStyle = r0; g.fillRect(0, 0, 64, 64);
  // as lascas em volta: riscos escuros saindo do buraco
  g.strokeStyle = 'rgba(20,16,12,0.6)'; g.lineWidth = 1.2;
  for (let k = 0; k < 9; k++) { const a = k * 0.7 + Math.random() * 0.5, l = 10 + Math.random() * 16; g.beginPath(); g.moveTo(32 + Math.cos(a) * 5, 32 + Math.sin(a) * 5); g.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texturaFumaca() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  for (let k = 0; k < 14; k++) {
    const x = 20 + Math.random() * 24, y = 20 + Math.random() * 24, r = 10 + Math.random() * 14;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

export function criarImpactos(cena) {
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  // ---- as marcas (buracos de bala)
  const NM = 180;
  const marcas = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({
    map: texturaBuraco(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.95 }), NM);
  marcas.count = 0; marcas.frustumCulled = false; marcas.receiveShadow = true; marcas.renderOrder = 2; cena.add(marcas);
  let proxMarca = 0;
  // ---- faíscas e estilhaços: pedacinhos que voam com gravidade (um desenho para cada tipo)
  const NF = 160, NE = 120;
  const faiscas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 0.09), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.7, 0.3).multiplyScalar(6) }), NF);
  const estilhacos = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0x9a9088, roughness: 0.95 }), NE);
  for (const im of [faiscas, estilhacos]) { im.frustumCulled = false; im.count = 0; cena.add(im); }
  estilhacos.castShadow = true;
  const listaF = [], listaE = [];
  // ---- fumaça: folhas viradas para a câmera que crescem e somem
  const NFum = 40, texFum = texturaFumaca();
  const fumacas = [];
  for (let k = 0; k < NFum; k++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texFum, color: 0x8a8580, transparent: true, opacity: 0, depthWrite: false, fog: true }));
    m.visible = false; m.renderOrder = 5; cena.add(m); fumacas.push({ m, t: 0, vida: 0 });
  }
  let proxFum = 0;
  // ---- os clarões: 2 luzes que ficam sempre na cena (apagadas), para não mudar o número de luzes
  const luzes = [0, 1].map(() => { const l = new THREE.PointLight(0xffb060, 0, 9, 2); cena.add(l); return { l, t: 0 }; });
  let proxLuz = 0;

  function clarao(p, cor = 0xffb060, forca = 10, alcance = 9) {
    const L = luzes[proxLuz++ % luzes.length]; L.l.position.copy(p); L.l.color.set(cor); L.l.intensity = forca; L.l.distance = alcance; L.t = 0.08; L.forca = forca;
  }
  function marcar(p, n, tam = 0.13) {
    Q.setFromUnitVectors(Z, n); Q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, Math.random() * 6.28));
    V.copy(p).addScaledVector(n, 0.012); S.set(tam, tam, tam).multiplyScalar(0.8 + Math.random() * 0.5);
    marcas.setMatrixAt(proxMarca, M4.compose(V, Q, S)); proxMarca = (proxMarca + 1) % NM;
    marcas.count = Math.min(NM, marcas.count + 1); marcas.instanceMatrix.needsUpdate = true;
  }
  function soltar(lista, max, p, n, quantos, vel, vida) {
    for (let k = 0; k < quantos; k++) {
      if (lista.length >= max) lista.shift();
      const d = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.4).add(n).normalize();
      lista.push({ p: p.clone().addScaledVector(n, 0.03), v: d.multiplyScalar(vel * (0.5 + Math.random())), t: vida * (0.5 + Math.random() * 0.8), giro: Math.random() * 6 });
    }
  }
  function fumaca(p, n, tam = 0.9, cor = 0x8a8580) {
    const F = fumacas[proxFum++ % NFum];
    F.m.position.copy(p).addScaledVector(n, 0.25); F.m.material.color.set(cor); F.t = 0; F.vida = 2.5 + Math.random() * 1.5; F.tam = tam; F.m.visible = true;
    F.sobe = 0.25 + Math.random() * 0.3; F.giro = (Math.random() - 0.5) * 0.6; F.m.material.rotation = Math.random() * 6;
  }
  /** Um tiro bateu em p, numa superfície virada para n. metal: faíscas; senão estilhaços. */
  function bala(p, n, { metal = false, cor = 0x9a9088, marca = true } = {}) {
    if (metal) { soltar(listaF, NF, p, n, 10, 7, 0.35); clarao(p, 0xffc070, 6, 6); }
    else { soltar(listaE, NE, p, n, 6, 3.2, 1.2); estilhacos.material.color.set(cor); }
    fumaca(p, n, metal ? 0.5 : 0.9, metal ? 0x6a6866 : cor);
    if (marca) marcar(p, n, metal ? 0.09 : 0.14);
  }
  /** A explosão: mais fumaça densa, estilhaços e uma marca grande de queimado no chão. */
  function explosao(p) {
    const cima = new THREE.Vector3(0, 1, 0);
    soltar(listaE, NE, p, cima, 30, 9, 1.8);
    for (let k = 0; k < 8; k++) fumaca(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3)), cima, 3.5, 0x3d3733);
    marcar(p.clone().setY(p.y - 0.3), cima, 3.2);
  }

  const cam = new THREE.Vector3();
  function atualizar(dt, camera) {
    camera.getWorldPosition(cam);
    for (const [lista, im, gira] of [[listaF, faiscas, false], [listaE, estilhacos, true]]) {
      for (let i = lista.length - 1; i >= 0; i--) {
        const e = lista[i]; e.t -= dt; if (e.t <= 0) { lista.splice(i, 1); continue; }
        e.v.y -= 9.8 * dt; e.p.addScaledVector(e.v, dt); e.giro += dt * 10;
      }
      lista.forEach((e, k) => {
        if (gira) Q.setFromEuler(new THREE.Euler(e.giro, e.giro * 0.7, 0)); else Q.setFromUnitVectors(Z, V.copy(e.v).normalize());
        const s = gira ? 1 : Math.min(1, e.t * 4);
        im.setMatrixAt(k, M4.compose(e.p, Q, S.set(s, s, s + (gira ? 0 : V.length() * 0)))); });
      im.count = lista.length; im.instanceMatrix.needsUpdate = true;
    }
    for (const F of fumacas) {
      if (!F.m.visible) continue;
      F.t += dt; const k = F.t / F.vida; if (k >= 1) { F.m.visible = false; continue; }
      F.m.position.y += F.sobe * dt; F.m.material.rotation += F.giro * dt;
      const s = F.tam * (0.4 + k * 1.8); F.m.scale.set(s, s, s); F.m.quaternion.copy(camera.quaternion);
      F.m.material.opacity = Math.min(1, F.t * 8) * (1 - k) * 0.55;            // aparece depressa e se desfaz aos poucos
    }
    for (const L of luzes) { if (L.t > 0) { L.t -= dt; L.l.intensity = Math.max(0, L.t / 0.08) * L.forca; } else L.l.intensity = 0; }
  }
  return { bala, explosao, clarao, atualizar, marcas };
}
