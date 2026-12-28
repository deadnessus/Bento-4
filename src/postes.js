// Os postes de luz da cidade destruída (28/12/2026): ao longo das ruas, um de cada lado, alternando, a cada uns 30 m.
// A lâmpada é um material emissivo (tem luz própria): de dia fica quase apagada e de noite acende forte, e o efeito
// de brilho (bloom) espalha a luz em volta. Como a cidade está em ruínas, uns postes estão tortos e uns com a
// lâmpada queimada. Tudo com instanciamento (cada parte é desenhada uma vez só para todos os postes).
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

export function criarPostes(cena, solidos, planta) {
  let s = 4242; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const dentro = (x, z) => solidos.some((b) => x > b.min.x - 0.6 && x < b.max.x + 0.6 && z > b.min.z - 0.6 && z < b.max.z + 0.6 && b.max.y > 0.5);
  const lugares = [];
  for (const R of planta.ruas) {
    let acum = 0, lado = 1;
    for (let i = 1; i < R.pts.length; i++) {
      const a = R.pts[i - 1], b = R.pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); acum += L;
      if (acum < 30) continue;
      acum = 0; lado = -lado;
      const nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, d = R.larg / 2 + 0.7;
      const x = b.x + nx * lado * d, z = b.z + nz * lado * d;
      if (Math.hypot(x, z) < 18 || dentro(x, z) || lugares.some((p) => Math.hypot(p.x - x, p.z - z) < 12)) continue;
      lugares.push({ x, z, ang: Math.atan2(-nx * lado, -nz * lado), torto: rnd() < 0.25 ? (rnd() - 0.5) * 0.5 : (rnd() - 0.5) * 0.06, queimado: rnd() < 0.3 });
    }
  }
  const metal = materialPBR('ferrugem', { metros: 1, cor: 0x8a8580, metal: true, relevo: 0.6 });
  const lampada = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffc98a, emissiveIntensity: 0.3, roughness: 0.3 });
  const apagada = new THREE.MeshStandardMaterial({ color: 0x3a3a38, roughness: 0.4 });
  const geoPoste = new THREE.CylinderGeometry(0.08, 0.12, 6, 8).translate(0, 3, 0);
  const geoBraco = new THREE.BoxGeometry(0.08, 0.08, 1.3).translate(0, 5.9, 0.6);
  const geoCupula = new THREE.CylinderGeometry(0.12, 0.3, 0.22, 12).translate(0, 5.82, 1.2);
  const geoLuz = new THREE.CylinderGeometry(0.24, 0.24, 0.04, 12).translate(0, 5.7, 1.2);
  const acesos = lugares.filter((l) => !l.queimado), queimados = lugares.filter((l) => l.queimado);
  const grupo = new THREE.Group(); grupo.name = 'postes'; cena.add(grupo);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), um = new THREE.Vector3(1, 1, 1);
  const inst = (geo, mat, lista, sombra) => {
    if (!lista.length) return;
    const im = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach((l, k) => { e.set(l.torto, l.ang, l.torto * 0.6, 'YXZ'); q.setFromEuler(e); im.setMatrixAt(k, m.compose(new THREE.Vector3(l.x, 0, l.z), q, um)); });
    im.castShadow = sombra; im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im);
  };
  for (const geo of [geoPoste, geoBraco, geoCupula]) inst(geo, metal, lugares, true);
  inst(geoLuz, lampada, acesos, false); inst(geoLuz, apagada, queimados, false);
  for (const l of lugares) solidos.push({ min: new THREE.Vector3(l.x - 0.14, 0, l.z - 0.14), max: new THREE.Vector3(l.x + 0.14, 5.8, l.z + 0.14) });
  // de noite acende (noite: 0 de dia, 1 de noite)
  function atualizar(noite) { lampada.emissiveIntensity = 0.3 + 9 * noite; }
  return { grupo, lugares, atualizar };
}
