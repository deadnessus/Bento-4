// O aparelho de choque (28/12/2026): pesquisei como é uma arma de choque de verdade (a "pistola de choque" que a
// polícia usa): o corpo em forma de pistola, amarelo bem forte para ninguém confundir com uma arma de fogo, o
// cabo preto de borracha, um cartucho preto na frente com as duas saídas dos dardos, a mira laser e a luz de
// carga atrás. Não achei um modelo grátis dela, então o jogo monta o aparelho com peças arredondadas.
// Quando dispara, os dois fios com os dardos saem da frente e a corrente faz faíscas azuis.
// A origem é o punho; a frente aponta para +z (como as outras armas).
import * as THREE from 'three';
import { arredondar } from './personagem.js';

export const CHOQUE = { alcance: 4.5, usosPorBau: 3 };

export function criarModeloChoque() {
  const g = new THREE.Group();
  const amarelo = new THREE.MeshPhysicalMaterial({ color: 0xf2c414, roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const preto = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.82 });
  const cinza = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.5, metalness: 0.5 });
  const peca = (geo, m, x, y, z, r = 0) => { if (r) arredondar(geo, r); const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  peca(new THREE.BoxGeometry(0.036, 0.05, 0.15, 2, 2, 3), amarelo, 0, 0.05, 0.045, 0.012);           // o corpo amarelo
  const cabo = peca(new THREE.BoxGeometry(0.032, 0.1, 0.045, 2, 3, 2), preto, 0, -0.02, -0.01, 0.01); // o cabo de borracha
  cabo.rotation.x = -0.28;
  peca(new THREE.BoxGeometry(0.04, 0.056, 0.05, 2, 2, 2), preto, 0, 0.048, 0.14, 0.008);             // o cartucho
  for (const s of [-1, 1]) { const f = peca(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), cinza, 0, 0.048 + s * 0.013, 0.166); f.rotation.x = Math.PI / 2; } // as saídas dos dardos
  peca(new THREE.BoxGeometry(0.012, 0.012, 0.03), cinza, 0, 0.018, 0.11);                             // a mira laser embaixo
  const guarda = peca(new THREE.TorusGeometry(0.018, 0.004, 6, 14, Math.PI), preto, 0, 0.022, 0.035);
  guarda.rotation.set(Math.PI, Math.PI / 2, 0);
  // a luz de carga atrás (verde com carga; acende quando dispara)
  const luz = peca(new THREE.BoxGeometry(0.014, 0.008, 0.004), new THREE.MeshStandardMaterial({ color: 0x103010, emissive: 0x30ff50, emissiveIntensity: 1.4 }), 0, 0.068, -0.031);
  const boca = new THREE.Object3D(); boca.position.set(0, 0.048, 0.17); g.add(boca);
  return { g, boca, luz };
}
