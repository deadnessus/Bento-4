// Colina e escorregador (feitos de qualquer jeito, só para testar a física).
// A colina é um morro torto e cheio de calombos, a leste de onde o jogador começa. O escorregador é uma rampa
// comprida que desce de uma plataforma de 10 m (com escada de mão atrás). Deslizando morro abaixo, o personagem
// ganha velocidade; morro acima, perde.
// O chão dos dois é uma "altura do terreno" (uma conta), e não caixas: altura(x, z) diz onde fica o chão ali.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';
import { construtor, CORES } from './torre.js';

export const COLINA = { x: 45, z: 10, raio: 24, alto: 9 };
// escorregador: rampa de 4 m de largura, de z0 (alto, 10 m) a z1 (chão)
export const ESCORREGADOR = { x0: 23, x1: 27, z0: 40, z1: 66, alto: 10 };

export function criarColina(cena, solidos, malhasSolidas) {
  const C = COLINA, E = ESCORREGADOR;

  // ---- a altura do chão em cada ponto
  function alturaColina(x, z) {
    const dx = x - C.x, dz = z - C.z, d = Math.hypot(dx, dz) / C.raio;
    if (d >= 1) return 0;
    const ang = Math.atan2(dz, dx);
    // morro torto: o topo fora do centro, um lado mais íngreme e calombos
    const forma = Math.pow(1 - d * d, 1.6) * (1 + 0.18 * Math.sin(ang * 2 + 0.7));
    const calombos = 0.35 * Math.sin(x * 0.55) * Math.cos(z * 0.47) + 0.2 * Math.sin(x * 1.3 + z * 0.9);
    return Math.max(0, C.alto * forma + calombos * (1 - d) * 1.2);
  }
  function alturaRampa(x, z) {
    if (x < E.x0 || x > E.x1 || z < E.z0 || z > E.z1) return 0;
    return E.alto * (E.z1 - z) / (E.z1 - E.z0);
  }
  const altura = (x, z) => Math.max(alturaColina(x, z), alturaRampa(x, z));
  // inclinação (quanto o chão sobe por metro em x e em z)
  const inclinacao = (x, z) => {
    const h = 0.15;
    return { gx: (altura(x + h, z) - altura(x - h, z)) / (2 * h), gz: (altura(x, z + h) - altura(x, z - h)) / (2 * h) };
  };

  const malhas = [];
  // ---- a colina: uma malha com as alturas, facetada ("mal feita")
  const tam = C.raio * 2 + 2, seg = 44;
  const geo = new THREE.PlaneGeometry(tam, tam, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + C.x, z = pos.getZ(i) + C.z, h = alturaColina(x, z);
    pos.setY(i, h > 0 ? h : -0.05);
  }
  geo.computeVertexNormals();
  const morro = new THREE.Mesh(geo, materialPBR('terra', { metros: 4, flatShading: true }));
  morro.position.set(C.x, 0, C.z); morro.receiveShadow = true; morro.castShadow = true;
  cena.add(morro); malhas.push(morro); malhasSolidas.push(morro);

  // ---- o escorregador: uma cunha (triângulo de lado) e a plataforma de cima
  const perfil = new THREE.Shape();
  perfil.moveTo(0, 0); perfil.lineTo(0, E.alto); perfil.lineTo(E.z1 - E.z0, 0); perfil.lineTo(0, 0);
  const cunha = new THREE.ExtrudeGeometry(perfil, { depth: E.x1 - E.x0, bevelEnabled: false });
  const rampa = new THREE.Mesh(cunha, materialPBR('metal-pintado', { metros: 2, cor: 0x6a9ee8, metal: true, relevo: 0.6 }));
  // o perfil fica no plano x-y (x = distância na rampa); gira para a distância virar +z
  rampa.rotation.y = -Math.PI / 2;
  rampa.position.set(E.x1, 0, E.z0); // a espessura da cunha vai de x1 para x0
  rampa.castShadow = rampa.receiveShadow = true;
  cena.add(rampa); malhas.push(rampa); malhasSolidas.push(rampa);
  // parede da cunha: não dá para entrar por baixo nem pelos lados (a física usa a altura da rampa como degrau)

  const { caixa, escada, escadas } = construtor(cena, solidos, malhasSolidas);
  caixa(E.x0 - 1, 0, E.z0 - 4, E.x1 + 1, E.alto, E.z0, CORES.parede);           // plataforma de 10 m
  caixa(E.x0 - 1, E.alto, E.z0 - 4, E.x0 - 0.8, E.alto + 1, E.z0, CORES.escada); // grades dos lados
  caixa(E.x1 + 0.8, E.alto, E.z0 - 4, E.x1 + 1, E.alto + 1, E.z0, CORES.escada);
  escada({ nome: 'Escada do escorregador', x: (E.x0 + E.x1) / 2, z: E.z0 - 4, nx: 0, nz: -1, y0: 0, y1: E.alto });

  return { altura, inclinacao, malhas, escadas };
}
