// As barricadas das ruas (01/01/2027, a foto de referência do dono): muros de sacos de areia, grades de metal
// de isolar a rua e os fios elétricos caídos entre postes de madeira. Cada tipo é desenhado uma vez só para
// todos (instanciamento). Os sacos e as grades seguram o corpo e as balas.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';
import { carregarGLB } from './arma.js';
import { mergeGeometries } from '../vendor/three-extras.min.js';

export function criarBarricadas(cena, { ruas, altura, solidos, malhasSolidas, acertaveis, livre }) {
  let s = 777; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grupo = new THREE.Group(); grupo.name = 'barricadas'; cena.add(grupo);
  // o saco de areia: uma almofada achatada (uma esfera esticada), de juta
  const geoSaco = new THREE.SphereGeometry(0.5, 12, 8); geoSaco.scale(1, 0.38, 0.62);
  { const p = geoSaco.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, Math.sign(y) * Math.min(Math.abs(y), 0.15)); } geoSaco.computeVertexNormals(); }
  const matSaco = materialPBR('tecido', { metros: 0.8, cor: 0xc9b48e, relevo: 1.6, aspereza: 1 });
  // a grade de isolar: dois pés, a moldura e as barras
  const partes = [];
  const tubo = (x0, y0, x1, y1, r = 0.018) => { const c = new THREE.CylinderGeometry(r, r, Math.hypot(x1 - x0, y1 - y0), 6); c.rotateZ(-Math.atan2(x1 - x0, y1 - y0)); c.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); partes.push(c); };
  tubo(-1.1, 0.12, 1.1, 0.12); tubo(-1.1, 1.05, 1.1, 1.05); tubo(-1.1, 0.12, -1.1, 1.05); tubo(1.1, 0.12, 1.1, 1.05);
  for (let x = -0.95; x < 1.0; x += 0.19) tubo(x, 0.12, x, 1.05, 0.009);
  for (const x of [-0.85, 0.85]) { const p = new THREE.BoxGeometry(0.06, 0.04, 0.6); p.translate(x, 0.02, 0); partes.push(p); tubo(x, 0.02, x, 0.12, 0.015); }
  const geoGrade = mergeGeometries(partes.map((g) => g.index ? g.toNonIndexed() : g));
  const matGrade = materialPBR('metal', { metros: 1, cor: 0xb8bcc0, metal: true, local: true });
  // os postes e os fios
  const geoPoste = new THREE.CylinderGeometry(0.11, 0.14, 8, 8); geoPoste.translate(0, 4, 0);
  const matPoste = materialPBR('madeira', { metros: 1, cor: 0x7a6a58 });
  const matFio = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 });

  const sacos = [], grades = [], postes = [], fios = [], muros = [];
  const temEspaco = (x, z, r) => livre(x, z, r);
  ruas.forEach((rua, ir) => {
    const pts = rua.pts; let dist = 0, prox = 18 + rnd() * 20, lado = 1, proxPoste = 10;
    let posteAntes = null;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
      dist += L;
      // barricadas na beira da rua, ora de um lado ora do outro
      if (dist > prox) {
        prox = dist + 22 + rnd() * 26; lado = -lado;
        const off = rua.larg / 2 + 0.2 - rnd() * 1.6, cx = b.x + nx * off * lado, cz = b.z + nz * off * lado, ang = Math.atan2(ux, uz);
        if (Math.hypot(cx, cz) > 30 && temEspaco(cx, cz, 2.5)) {
          if (rnd() < 0.62) {
            // um muro de sacos: 3 ou 4 fileiras, cada uma com os sacos desencontrados
            const filas = 3 + (rnd() < 0.4 ? 1 : 0), n = 4 + Math.floor(rnd() * 3), y0 = altura(cx, cz);
            for (let f = 0; f < filas; f++) for (let k = 0; k < n - (f % 2 ? 1 : 0); k++) {
              const t = (k - (n - 1) / 2 + (f % 2 ? 0.5 : 0)) * 0.92;
              sacos.push({ x: cx + ux * t + (rnd() - 0.5) * 0.06, y: y0 + 0.13 + f * 0.27, z: cz + uz * t + (rnd() - 0.5) * 0.06, ang: ang + Math.PI / 2 + (rnd() - 0.5) * 0.25 });
            }
            const meio = n * 0.46 + 0.3, alto = filas * 0.27 + 0.05;
            muros.push({ x: cx, y: y0, z: cz, ang, comp: meio * 2, alto });
            solidos.push({ min: new THREE.Vector3(cx - Math.abs(ux) * meio - 0.35, y0, cz - Math.abs(uz) * meio - 0.35), max: new THREE.Vector3(cx + Math.abs(ux) * meio + 0.35, y0 + alto, cz + Math.abs(uz) * meio + 0.35) });
          } else {
            // 2 ou 3 grades em fila, uma um pouco torta
            const n = 2 + Math.floor(rnd() * 2);
            for (let k = 0; k < n; k++) {
              const t = (k - (n - 1) / 2) * 2.3, gx = cx + ux * t, gz = cz + uz * t;
              grades.push({ x: gx, y: altura(gx, gz), z: gz, ang: ang - Math.PI / 2 + (rnd() - 0.5) * 0.3 });
              solidos.push({ min: new THREE.Vector3(gx - 1.15 * Math.abs(ux) - 0.15, altura(gx, gz), gz - 1.15 * Math.abs(uz) - 0.15), max: new THREE.Vector3(gx + 1.15 * Math.abs(ux) + 0.15, altura(gx, gz) + 1.1, gz + 1.15 * Math.abs(uz) + 0.15) });
            }
          }
        }
      }
      // os postes de luz velhos com os fios, de um lado só, nos anéis do meio
      if (ir >= 1 && ir <= 3 && dist > proxPoste) {
        proxPoste = dist + 26 + rnd() * 8;
        const off = rua.larg / 2 + 1.4, px = b.x + nx * off, pz = b.z + nz * off;
        if (temEspaco(px, pz, 0.6)) {
          const p = { x: px, y: altura(px, pz), z: pz, inc: (rnd() - 0.5) * 0.08 };
          postes.push(p);
          solidos.push({ min: new THREE.Vector3(px - 0.18, p.y, pz - 0.18), max: new THREE.Vector3(px + 0.18, p.y + 7.8, pz + 0.18) });
          if (posteAntes && Math.hypot(px - posteAntes.x, pz - posteAntes.z) < 45) fios.push([posteAntes, p]);
          posteAntes = p;
        } else posteAntes = null;
      }
    }
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  const instanciar = (geo, mat, lista, fn) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, lista.length)); im.count = lista.length;
    lista.forEach((o, k) => { fn(o, E); Q.setFromEuler(E); im.setMatrixAt(k, M.compose(P.set(o.x, o.y, o.z), Q, S)); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im); malhasSolidas.push(im); acertaveis.push(im); return im;
  };
  const imSacos = instanciar(geoSaco, matSaco, sacos, (o, e) => e.set((rnd() - 0.5) * 0.08, o.ang, (rnd() - 0.5) * 0.08));
  // (02/01/2027) quando a barricada de sacos de juta feita no Blender carrega (modelos/beco/sacos-areia.glb), ela
  // entra no lugar dos sacos redondos: um muro inteiro por barricada, no comprimento e na altura de cada uma
  carregarGLB('modelos/beco/sacos-areia.glb').then((gltf) => {
    gltf.scene.updateMatrixWorld(true);
    let malha = null; gltf.scene.traverse((o) => { if (o.isMesh && !malha) malha = o; });
    if (!malha || !muros.length) return;
    const geo = malha.geometry.clone(); geo.applyMatrix4(malha.matrixWorld);
    geo.computeBoundingBox(); const bb = geo.boundingBox, L = bb.max.x - bb.min.x, H = bb.max.y - bb.min.y;
    geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    const im = new THREE.InstancedMesh(geo, malha.material, muros.length);
    muros.forEach((o, k) => { Q.setFromEuler(E.set(0, o.ang - Math.PI / 2, 0)); S.set(o.comp / L, (o.alto + 0.15) / H, o.comp / L); im.setMatrixAt(k, M.compose(P.set(o.x, o.y, o.z), Q, S)); });
    S.set(1, 1, 1);
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); grupo.add(im); malhasSolidas.push(im); acertaveis.push(im);
    imSacos.visible = false;
  }).catch(() => {});
  instanciar(geoGrade, matGrade, grades, (o, e) => e.set(0, o.ang, 0));
  instanciar(geoPoste, matPoste, postes, (o, e) => e.set(o.inc, 0, o.inc * 0.5));
  // os fios: curvas caídas (catenária) entre os postes, 3 por vão
  const geosFio = [];
  for (const [a, b] of fios) for (let k = 0; k < 3; k++) {
    const y = 7.4 - k * 0.35, pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + y - Math.sin(Math.PI * t) * (0.9 + k * 0.3), a.z + (b.z - a.z) * t + (k - 1) * 0.25)); }
    geosFio.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.012, 3, false));
  }
  if (geosFio.length) { const f = new THREE.Mesh(mergeGeometries(geosFio), matFio); f.castShadow = true; grupo.add(f); }
  return { grupo, quantos: { sacos: sacos.length, grades: grades.length, postes: postes.length, fios: fios.length } };
}
