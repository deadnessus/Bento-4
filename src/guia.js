// O guia até a missão secreta (29/12/2026, pedido do dono): um pin gigante em cima da casa secreta do leste,
// onde o pai pede ajuda, e uma trilha de setas no chão, do começo do jogo até a porta da cabana. Quando o jogador
// chega na cabana, o pin e a trilha somem (e não voltam).
import * as THREE from '../vendor/three.module.min.js';

export function criarGuia(cena, { altura, de, ate, alvoY, solidos = [] }) {
  const grupo = new THREE.Group(); cena.add(grupo);
  // o pin: uma gota de cabeça para baixo, bem alta, que brilha e se vê de longe (a névoa não apaga)
  const corPin = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 2.6, roughness: 0.4, fog: false });
  const corMiolo = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.5, fog: false });
  const pin = new THREE.Group();
  const bola = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), corPin); bola.position.y = 14;
  const ponta = new THREE.Mesh(new THREE.ConeGeometry(4.3, 11, 24), corPin); ponta.rotation.x = Math.PI; ponta.position.y = 6.2;
  const miolo = new THREE.Mesh(new THREE.SphereGeometry(2, 16, 12), corMiolo); miolo.position.set(0, 14, 0); miolo.scale.z = 1.6;
  pin.add(bola, ponta, miolo);
  pin.scale.setScalar(6); // bem grande: dá para ver do começo do jogo, a mais de 500 m
  pin.position.set(ate.x, alvoY + 6, ate.z);
  for (const m of [bola, ponta, miolo]) { m.userData.semSombra = true; m.frustumCulled = false; }
  grupo.add(pin);
  // um facho de luz fino do pin até o chão
  const facho = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 9, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc040, transparent: true, opacity: 0.45, depthWrite: false, fog: false }));
  facho.position.set(ate.x, alvoY + 4.5, ate.z); grupo.add(facho);

  // a trilha: setas no chão a cada 3,5 m, apontando para a cabana
  const pts = [];
  const dx = ate.x - de.x, dz = ate.z - de.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  // (as setas que cairiam dentro de uma casa ou de uma coisa sólida não aparecem: ali o jogador dá a volta)
  const dentro = (x, z) => { const y = altura(x, z) + 0.5;
    for (const b of solidos) if (x > b.min.x - 0.3 && x < b.max.x + 0.3 && z > b.min.z - 0.3 && z < b.max.z + 0.3 && y > b.min.y - 0.2 && y < b.max.y) return true;
    return false; };
  for (let s = 4; s < L - 2; s += 3.5) { const x = de.x + ux * s, z = de.z + uz * s; if (!dentro(x, z)) pts.push([x, z]); }
  const forma = new THREE.Shape();
  forma.moveTo(0, 0.75); forma.lineTo(0.6, -0.1); forma.lineTo(0.22, -0.1); forma.lineTo(0.22, -0.7);
  forma.lineTo(-0.22, -0.7); forma.lineTo(-0.22, -0.1); forma.lineTo(-0.6, -0.1); forma.closePath();
  const geo = new THREE.ShapeGeometry(forma); geo.rotateX(-Math.PI / 2); // deitada no chão, a ponta para -z
  const mat = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff9000, emissiveIntensity: 1.6, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const setas = new THREE.InstancedMesh(geo, mat, pts.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), um = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const ang = Math.atan2(-ux, -uz); // a ponta (-z) virada para a cabana
  pts.forEach(([x, z], i) => {
    const yA = altura(x - ux * 0.5, z - uz * 0.5), yB = altura(x + ux * 0.5, z + uz * 0.5);
    e.set(Math.atan2(yB - yA, 1), ang, 0, 'YXZ'); q.setFromEuler(e);
    p.set(x, altura(x, z) + 0.12, z); m4.compose(p, q, um); setas.setMatrixAt(i, m4);
  });
  setas.userData.semSombra = true; setas.frustumCulled = false; setas.renderOrder = 2;
  grupo.add(setas);

  let ativo = true, t = 0;
  function atualizar(dt, jogador) {
    if (!ativo) return;
    t += dt;
    pin.position.y = alvoY + 6 + Math.sin(t * 2) * 3; pin.rotation.y += dt * 0.8;
    mat.emissiveIntensity = 1.2 + 0.6 * Math.sin(t * 4);
    if (Math.hypot(jogador.x - ate.x, jogador.z - ate.z) < 7 && Math.abs(jogador.y - alvoY) < 6) desligar();
  }
  function desligar() { ativo = false; grupo.visible = false; }
  function ligar() { ativo = true; grupo.visible = true; }
  return { atualizar, desligar, ligar, get ativo() { return ativo; }, grupo, pin, setas: pts.length };
}
