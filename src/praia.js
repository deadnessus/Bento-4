// A praia além das montanhas (28/12/2026): coqueiros na areia, em toda a volta do mar. Os coqueiros são os
// "Palm Tree" 1 a 4 do pacote "150 Lowpoly Nature Models" de Quaternius (licença CC0), em modelos/praia/,
// aumentados para o tamanho de coqueiros de verdade (9 a 13 m) e um pouco tortos para o lado do mar.
// Cada parte de cada coqueiro é desenhada com instanciamento (uma vez só para todos).
import * as THREE from 'three';
import { balancar } from './vento.js';
import { materialPBR } from './pbr.js';
import { GLTFLoader } from '../vendor/three-extras.min.js';

function sorteio(semente) { let s = semente >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Põe os coqueiros na areia da praia (onde o chão fica entre 0,6 m e 5 m de altura, além de raioMin). */
export function criarPraia(cena, { altura, raioMin = 600, raioMax = 1000, quantidade = 320, solidos = null }) {
  const rnd = sorteio(9137);
  // os lugares: em cada direção, procura a areia andando para fora; os coqueiros ficam em grupinhos
  const lugares = [];
  for (let tent = 0; lugares.length < quantidade && tent < quantidade * 20; tent++) {
    const a = rnd() * Math.PI * 2;
    let rAreia = -1;
    for (let r = raioMin; r < raioMax; r += 4) { const h = altura(Math.cos(a) * r, Math.sin(a) * r); if (h > 0.6 && h < 5) { rAreia = r; break; } }
    if (rAreia < 0) continue;
    const n = 1 + Math.floor(rnd() * 4);
    for (let k = 0; k < n && lugares.length < quantidade; k++) {
      const r = rAreia + rnd() * 45, b = a + (rnd() - 0.5) * 0.02;
      const x = Math.cos(b) * r, z = Math.sin(b) * r, h = altura(x, z);
      if (h < 0.6 || h > 5) continue;
      lugares.push({ x, z, y: h, a: b, esc: 2.1 + rnd() * 0.9, giro: rnd() * Math.PI * 2, inclina: 0.05 + rnd() * 0.12, tipo: Math.floor(rnd() * 4) });
    }
  }
  // o pé de cada coqueiro é sólido: não dá para atravessar o tronco (28/12/2026)

  const grupo = new THREE.Group(); grupo.name = 'coqueiros'; cena.add(grupo);
  const carregador = new GLTFLoader();
  Promise.all([1, 2, 3, 4].map((i) => carregador.loadAsync('modelos/praia/coqueiro-' + i + '.glb'))).then((modelos) => {
    modelos.forEach((g, tipo) => {
      const meus = lugares.filter((l) => l.tipo === tipo);
      if (!meus.length) return;
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        const mat = o.material.clone();
        mat.roughness = o.name === 'Wood' ? 0.95 : 0.75; mat.metalness = 0;
        if (o.name === 'Wood') mat.color.set(0x6e5c48); // o tronco cinza-amarronzado dos coqueiros de verdade
        // o tronco com textura PBR (a casca de madeira, com relevo); as folhas ficam com a cor do modelo
        const matFinal = o.name === 'Wood' ? materialPBR('madeira', { metros: 0.8, cor: 0x9a8a78, relevo: 1.4 }) : balancar(mat, 0.012); // (as folhas balançam com o vento)
        const inst = new THREE.InstancedMesh(o.geometry, matFinal, meus.length);
        inst.castShadow = true; inst.receiveShadow = true;
        meus.forEach((l, k) => {
          // tomba um pouco para o lado do mar (para fora)
          e.set(Math.sin(l.a) * -l.inclina, l.giro, Math.cos(l.a) * l.inclina, 'YXZ');
          q.setFromEuler(e);
          m.compose(new THREE.Vector3(l.x, l.y - 0.15, l.z), q, new THREE.Vector3(l.esc, l.esc, l.esc));
          inst.setMatrixAt(k, m.multiply(o.matrixWorld));
          // o tronco é sólido (não dá para atravessar): caixas de 1 m de altura que seguem o tronco torto
          if (solidos && o.name === 'Wood') {
            const pos = o.geometry.attributes.position, v = new THREE.Vector3(), faixas = [];
            for (let i = 0; i < pos.count; i += 3) {
              v.fromBufferAttribute(pos, i).applyMatrix4(m);
              const f = Math.floor(v.y - l.y); if (f < 0 || f > 2) continue;
              const b = faixas[f] || (faixas[f] = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 });
              b.x0 = Math.min(b.x0, v.x); b.x1 = Math.max(b.x1, v.x); b.z0 = Math.min(b.z0, v.z); b.z1 = Math.max(b.z1, v.z);
            }
            faixas.forEach((b, f) => { if (b && b.x1 - b.x0 < 2.5 && b.z1 - b.z0 < 2.5) solidos.push({ min: new THREE.Vector3(b.x0, l.y + f - (f ? 0 : 0.4), b.z0), max: new THREE.Vector3(b.x1, l.y + f + 1, b.z1) }); });
          }
        });
        inst.computeBoundingSphere();
        grupo.add(inst);
      });
    });
  }).catch(() => {});
  return { grupo, lugares };
}
