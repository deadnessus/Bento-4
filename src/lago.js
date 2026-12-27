// Lago (feito de qualquer jeito, só para testar nadar).
// É um buraco cheio de água no meio de um barranco de terra: o barranco sobe pelo lado de fora (dá para andar
// até a beirada) e, por dentro, a parede cai reto até o fundo. A água fica um pouco abaixo da beirada, como numa
// piscina. Para sair, o personagem nada até a beirada e sobe por ela (o mesmo movimento do alto da escada).
// Como a colina, o chão do barranco é uma conta: altura(x, z) diz onde fica o chão ali.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';
import { mapaNormaisAgua } from './mapas.js';

export const LAGO = {
  x: -32, z: 45,      // o meio do lago (atrás e à esquerda de onde o jogador começa)
  raio: 11,           // raio da água (torto: muda com o ângulo)
  margem: 1.6,        // largura do alto do barranco (plano)
  rampa: 8,           // largura da descida do barranco, por fora
  beirada: 2.7,       // altura da beirada (m)
  agua: 2.6,          // altura da superfície da água (m); o fundo fica no chão (0)
};

export function criarLago(cena, malhasSolidas) {
  const L = LAGO;
  // raio da água em cada direção: um círculo amassado, "mal feito"
  const raioEm = (ang) => L.raio * (1 + 0.16 * Math.sin(ang * 3 + 0.8) + 0.09 * Math.sin(ang * 5 + 2.1) + 0.05 * Math.cos(ang * 7));
  function medir(x, z) {
    const dx = x - L.x, dz = z - L.z, ang = Math.atan2(dz, dx);
    return { d: Math.hypot(dx, dz), r: raioEm(ang) };
  }
  // está em cima da água (dentro do buraco)?
  const naAgua = (x, z) => { const { d, r } = medir(x, z); return d < r; };
  function altura(x, z) {
    const { d, r } = medir(x, z);
    if (d < r) return 0;                                   // fundo do lago
    const fora = d - r - L.margem;
    if (fora <= 0) return L.beirada;                       // alto do barranco
    if (fora >= L.rampa) return 0;
    const k = fora / L.rampa;
    return L.beirada * (1 - k * k * (3 - 2 * k));          // descida suave por fora
  }
  // direção da beirada mais perto (para fora, do meio do lago para o ponto)
  function paraFora(x, z) {
    const dx = x - L.x, dz = z - L.z, n = Math.hypot(dx, dz) || 1;
    return { x: dx / n, z: dz / n };
  }

  const malhas = [];
  // ---- o barranco: uma malha com as alturas, facetada
  const tam = (L.raio * 1.35 + L.margem + L.rampa) * 2, seg = 70;
  const geo = new THREE.PlaneGeometry(tam, tam, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + L.x, z = pos.getZ(i) + L.z, h = altura(x, z);
    pos.setY(i, naAgua(x, z) ? 0.02 : h > 0 ? h : -0.05);
  }
  geo.computeVertexNormals();
  const barranco = new THREE.Mesh(geo, materialPBR('terra', { metros: 4, cor: 0xe8ddd0, flatShading: true }));
  barranco.position.set(L.x, 0, L.z); barranco.receiveShadow = true; barranco.castShadow = true;
  cena.add(barranco); malhas.push(barranco); malhasSolidas.push(barranco);

  // ---- a água: o contorno torto, azul e meio transparente
  const contorno = new THREE.Shape(), N = 64;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, r = raioEm(a) + 0.25; // passa um pouco por baixo da beirada
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (i === 0) contorno.moveTo(x, -z); else contorno.lineTo(x, -z);
  }
  const geoAgua = new THREE.ShapeGeometry(contorno);
  geoAgua.rotateX(-Math.PI / 2);
  // mapa de normais: as ondinhas (desenhadas pelo jogo, uma repetição a cada 4 m; andam com o tempo, em src/reflexo.js)
  const ondas = mapaNormaisAgua(); ondas.repeat.set(0.25, 0.25);
  const agua = new THREE.Mesh(geoAgua, new THREE.MeshStandardMaterial({ color: 0x2f7fb5, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.72, depthWrite: false,
    normalMap: ondas, normalScale: new THREE.Vector2(0.35, 0.35) }));
  agua.position.set(L.x, L.agua, L.z);
  agua.renderOrder = 2;
  cena.add(agua);
  // paredes de dentro (terra molhada), para não ver o chão verde do mundo por baixo da água
  const paredes = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, L.beirada, N, 1, true),
    materialPBR('lama', { metros: 2.5, cor: 0xb8ab98, side: THREE.BackSide }));
  const pp = paredes.geometry.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const r = raioEm(Math.atan2(pp.getZ(i), pp.getX(i)));
    // o cilindro vem com raio 1: estica cada ponto até a beirada torta
    const n = Math.hypot(pp.getX(i), pp.getZ(i)) || 1;
    pp.setX(i, (pp.getX(i) / n) * r); pp.setZ(i, (pp.getZ(i) / n) * r);
  }
  paredes.geometry.computeVertexNormals();
  paredes.position.set(L.x, L.beirada / 2, L.z);
  cena.add(paredes);
  const fundo = new THREE.Mesh(new THREE.CircleGeometry(L.raio * 1.4, 40), materialPBR('lama', { metros: 2.5, cor: 0x9a8f80 }));
  fundo.rotation.x = -Math.PI / 2; fundo.position.set(L.x, 0.03, L.z);
  cena.add(fundo);

  return { altura, naAgua, paraFora, superficie: L.agua, beirada: L.beirada, malhas, agua };
}
