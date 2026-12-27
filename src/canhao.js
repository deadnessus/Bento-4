// Canhão de treino: fica perto da torre e atira bolinhas no jogador quando ele chega perto (para testar o dano de tiro).
// Cada bolinha que acerta tira vida (o personagem nunca morre). Dá para desligar o canhão com 3 tiros; ele volta depois de 15 s.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

const ALCANCE = 22, INTERVALO = 2.2, VEL_BALA = 16, DANO = 8;

export function criarCanhao(cena, solidos, malhasSolidas, pos) {
  const mCorpo = materialPBR('metal', { metros: 1, cor: 0xd0d4d8, metal: true, local: true });
  const mLuz = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff3020, emissiveIntensity: 2 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.9, 16), mCorpo);
  base.position.set(pos.x, 0.45, pos.z); base.castShadow = true; cena.add(base);
  const cabeca = new THREE.Group(); cabeca.position.set(pos.x, 1.15, pos.z); cena.add(cabeca);
  const bola = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), mCorpo); bola.castShadow = true; cabeca.add(bola);
  const cano = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 12), mCorpo);
  cano.rotation.x = Math.PI / 2; cano.position.z = 0.45; cano.castShadow = true; cabeca.add(cano);
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mLuz); luz.position.set(0, 0.2, 0.25); cabeca.add(luz);
  solidos.push({ min: new THREE.Vector3(pos.x - 0.5, 0, pos.z - 0.5), max: new THREE.Vector3(pos.x + 0.5, 1.45, pos.z + 0.5) });
  malhasSolidas.push(base);
  const info = { tipo: 'canhao' };
  base.userData.alvo = info; bola.userData.alvo = info; cano.userData.alvo = info;

  const geoBala = new THREE.SphereGeometry(0.07, 8, 6);
  const mBala = new THREE.MeshStandardMaterial({ color: 0xffe14a, emissive: 0xff9a20, emissiveIntensity: 1.5 });
  const balas = [];
  const ray = new THREE.Raycaster();
  let espera = 1.5, vidas = 3, desligado = 0;

  // a bala do jogador acertou o canhão?
  function acertar(hit) {
    if (hit.object.userData.alvo !== info) return null;
    if (desligado > 0) return { pontos: 0, texto: 'Canhão desligado' };
    vidas--;
    if (vidas <= 0) { desligado = 15; vidas = 3; mLuz.emissiveIntensity = 0; return { pontos: 20, texto: 'Canhão desligado!' }; }
    return { pontos: 5, texto: 'Canhão ' + vidas + '/3' };
  }

  // alvo = centro do peito do jogador; tomarDano(valor) quando uma bala acerta
  function atualizar(dt, alvo, ativo, tomarDano) {
    if (desligado > 0) { desligado -= dt; if (desligado <= 0) mLuz.emissiveIntensity = 2; }
    const dist = alvo.distanceTo(cabeca.position);
    if (ativo && desligado <= 0 && dist < ALCANCE) {
      // vira devagar para o jogador
      const ang = Math.atan2(alvo.x - cabeca.position.x, alvo.z - cabeca.position.z);
      let d = ang - cabeca.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      cabeca.rotation.y += d * (1 - Math.exp(-4 * dt));
      espera -= dt;
      if (espera <= 0 && Math.abs(d) < 0.15) {
        espera = INTERVALO;
        // só atira se enxergar o jogador (nada no meio)
        const saida = cano.getWorldPosition(new THREE.Vector3());
        const dir = alvo.clone().sub(saida).normalize();
        ray.set(saida, dir); ray.far = saida.distanceTo(alvo);
        if (!ray.intersectObjects(malhasSolidas, false).some((h) => h.object !== base)) {
          const m = new THREE.Mesh(geoBala, mBala); m.position.copy(saida); cena.add(m);
          balas.push({ m, v: dir.multiplyScalar(VEL_BALA), vida: 3 });
        }
      }
    } else espera = Math.max(espera, 0.8);
    for (let i = balas.length - 1; i >= 0; i--) {
      const b = balas[i];
      b.vida -= dt;
      b.m.position.addScaledVector(b.v, dt);
      const p = b.m.position;
      let some = b.vida <= 0 || p.y < 0;
      // acertou o jogador (um cilindro de 0,4 m de raio em volta do peito)
      if (!some && Math.hypot(p.x - alvo.x, p.z - alvo.z) < 0.4 && Math.abs(p.y - alvo.y) < 0.9) { tomarDano(DANO, 'tiro'); some = true; }
      if (!some) for (const s of solidos) if (p.x > s.min.x && p.x < s.max.x && p.y > s.min.y && p.y < s.max.y && p.z > s.min.z && p.z < s.max.z) { some = true; break; }
      if (some) { cena.remove(b.m); balas.splice(i, 1); }
    }
  }
  return { acertaveis: [base, bola, cano], acertar, atualizar };
}
