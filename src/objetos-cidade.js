// Os objetos escaneados de verdade espalhados pelas ruas da cidade inteira (01/01/2027, pedido do dono: o gráfico do
// jogo todo mais perto da foto de referência). Do Poly Haven (CC0): tambor de óleo, barreira de concreto, pneu velho,
// galão militar, saco de lixo e saco de cimento; do Sint3D (CC BY 4.0): a barricada de sacos de areia.
// Cada tipo é desenhado de uma vez só para a cidade inteira (instanciamento), então pesa pouco.
import * as THREE from 'three';
import { carregarGLB } from './arma.js';

const TIPOS = [ // nome, tamanho no chão (o lado mais comprido), quantos, sólido, faz sombra
  ['trashbag', 0.7, 110, false, false], ['old_tyre', 0.8, 70, false, false], ['barrel_03', 0.6, 80, true, false],
  ['metal_jerrycan_green', 0.36, 50, false, false], ['cement_bag', 0.75, 50, false, false],
  ['concrete_road_barrier_02', 2.2, 36, true, true], ['sacos-areia', 2.8, 34, true, true],
];

export function criarObjetosCidade(cena, { ruas, altura, solidos, acertaveis, livre }) {
  let s = 4242; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grupo = new THREE.Group(); grupo.name = 'objetos-cidade'; cena.add(grupo);
  // os lugares: na beira das ruas, dos dois lados, longe das paredes
  const lugares = [];
  for (const r of ruas) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      for (let t = 0; t < L; t += 2.5) {
        const lado = rnd() < 0.5 ? -1 : 1, off = (r.larg || 8) / 2 + 0.4 + rnd() * 1.8;
        const x = a.x + dx * t / L + (-dz / L) * off * lado, z = a.z + dz * t / L + (dx / L) * off * lado;
        lugares.push({ x, z, ang: Math.atan2(dx, dz) + (rnd() - 0.5) * 0.6 });
      }
    }
  }
  for (let i = lugares.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [lugares[i], lugares[j]] = [lugares[j], lugares[i]]; }
  let k = 0;
  const quantos = {};
  for (const [nome, comp, n, solido, sombra] of TIPOS) {
    const meus = [];
    while (meus.length < n && k < lugares.length) { const l = lugares[k++]; if (livre(l.x, l.z, comp)) meus.push(l); }
    quantos[nome] = meus.length;
    carregarGLB('modelos/beco/' + nome + '.glb').then((gltf) => {
      const base = gltf.scene; base.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(base), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
      const esc = comp / Math.max(sz.x, sz.z), altObj = sz.y * esc;
      // o objeto no zero: centrado e com a base no chão
      const ajuste = new THREE.Matrix4().makeScale(esc, esc, esc).multiply(new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, -c.z));
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
      const mats = meus.map((l) => { const y = altura(l.x, l.z); P.set(l.x, y, l.z); Q.setFromEuler(E.set(0, l.ang, 0)); return new THREE.Matrix4().compose(P, Q, S).multiply(ajuste); });
      base.traverse((o) => {
        if (!o.isMesh) return;
        const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
        if (o.material) o.material.envMapIntensity = 0.7;
        const im = new THREE.InstancedMesh(geo, o.material, mats.length);
        mats.forEach((m, i) => im.setMatrixAt(i, M.copy(m)));
        im.castShadow = sombra; im.receiveShadow = true; im.computeBoundingSphere(); im.computeBoundingBox?.();
        grupo.add(im); acertaveis.push(im);
      });
      if (solido) for (const l of meus) { const y = altura(l.x, l.z), h = comp * 0.45; solidos.push({ min: new THREE.Vector3(l.x - h, y, l.z - h), max: new THREE.Vector3(l.x + h, y + Math.min(altObj, 1.3), l.z + h) }); }
    }).catch(() => {});
  }
  return { grupo, quantos };
}
