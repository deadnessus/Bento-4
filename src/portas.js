// Casinhas com portas que abrem e fecham. A porta gira na dobradiça e é sólida (o jogador e a bala batem nela).
// A porta sempre abre para longe de quem abre (empurrando) e o personagem faz o movimento de abrir
// ("Open Door") ou de fechar ("Interact", puxando), os dois do Mesh2Motion (domínio público, CC0).
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

// casinhas: centro (x, z); a porta fica na parede virada para -x (para o lado de onde o jogador começa)
export const CASAS = [{ x: 12, z: 3 }, { x: 12, z: -6 }, { x: 18, z: -1.5 }];
const LADO = 4, ALTO = 2.8, ESP = 0.15;                 // casinha de 4 m x 4 m, paredes de 15 cm
const PORTA = { larg: 1.0, alto: 2.1, esp: 0.06 };
const ABERTA = 1.65;                                       // quanto a porta gira aberta (rad)

export function criarPortas(cena, solidos, malhasSolidas) {
  const mat = (cor, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: cor, roughness: r, metalness: m });
  // texturas PBR (src/pbr.js): reboco nas paredes, tábuas no telhado, madeira na porta e no batente, metal na maçaneta
  const parede = materialPBR('reboco', { metros: 2.5, cor: 0xf0e2cc }), teto = materialPBR('tabuas', { metros: 2, cor: 0xb8a090 });
  const madeira = materialPBR('madeira', { metros: 1.2, cor: 0xd0a888, local: true, verniz: 0.8 }) /* porta envernizada */, metal = materialPBR('metal', { metros: 0.2, cor: 0xe0c070, metal: true, local: true });
  const batente = materialPBR('madeira', { metros: 1.2, cor: 0xa88a70 });
  const malhas = [], portas = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const caixa = (x0, y0, z0, x1, y1, z1, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
    b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = true; b.receiveShadow = true;
    cena.add(b); malhas.push(b); malhasSolidas.push(b);
    solidos.push({ min: V(x0, y0, z0), max: V(x1, y1, z1) });
    return b;
  };

  for (const C of CASAS) {
    const x0 = C.x - LADO / 2, x1 = C.x + LADO / 2, z0 = C.z - LADO / 2, z1 = C.z + LADO / 2;
    const pz0 = C.z - PORTA.larg / 2, pz1 = C.z + PORTA.larg / 2;
    // paredes: a da frente (x0) tem o vão da porta
    caixa(x0, 0, z0, x0 + ESP, ALTO, pz0, parede);
    caixa(x0, 0, pz1, x0 + ESP, ALTO, z1, parede);
    caixa(x0, PORTA.alto, pz0, x0 + ESP, ALTO, pz1, parede);
    caixa(x1 - ESP, 0, z0, x1, ALTO, z1, parede);
    caixa(x0, 0, z0, x1, ALTO, z0 + ESP, parede);
    caixa(x0, 0, z1 - ESP, x1, ALTO, z1, parede);
    caixa(x0 - 0.2, ALTO, z0 - 0.2, x1 + 0.2, ALTO + 0.15, z1 + 0.2, teto);
    // batente em volta do vão (só enfeite)
    for (const z of [pz0 - 0.04, pz1 + 0.04]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(ESP + 0.06, PORTA.alto + 0.04, 0.08), batente);
      b.position.set(x0 + ESP / 2, PORTA.alto / 2, z); cena.add(b);
    }
    // a porta: gira na dobradiça (no lado pz0)
    const dobradica = new THREE.Group();
    dobradica.position.set(x0 + ESP / 2, 0, pz0); cena.add(dobradica);
    const folha = new THREE.Mesh(new THREE.BoxGeometry(PORTA.esp, PORTA.alto - 0.01, PORTA.larg - 0.02), madeira);
    folha.position.set(0, PORTA.alto / 2, PORTA.larg / 2); folha.castShadow = true; folha.receiveShadow = true;
    dobradica.add(folha);
    // almofadas da porta (relevo) e maçanetas dos dois lados
    for (const s of [1, -1]) {
      for (const y of [0.6, 1.5]) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.6, 0.62), batente);
        a.position.set(s * (PORTA.esp / 2 + 0.005), y, PORTA.larg / 2); dobradica.add(a);
      }
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), metal);
      m.position.set(s * (PORTA.esp / 2 + 0.04), 1.0, PORTA.larg - 0.1); dobradica.add(m);
      const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), metal);
      haste.rotation.z = Math.PI / 2; haste.position.set(s * (PORTA.esp / 2 + 0.02), 1.0, PORTA.larg - 0.1); dobradica.add(haste);
    }
    malhas.push(folha); malhasSolidas.push(folha);
    const solido = { min: V(), max: V() };
    solidos.push(solido);
    const p = {
      dobradica, folha, solido, aberta: false, ang: 0, alvo: 0, paredeX: x0 + ESP / 2,
      centro: V(x0 + ESP / 2, 1.0, C.z),
    };
    portas.push(p);
    atualizarSolido(p);
  }

  function atualizarSolido(p) {
    p.dobradica.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(p.folha);
    p.solido.min.copy(b.min); p.solido.max.copy(b.max);
  }

  // abre ou fecha. "de": de onde vem quem mexe na porta (para abrir para longe dele)
  function mexer(p, de) {
    if (!p.aberta) { p.alvo = de.x < p.paredeX ? ABERTA : -ABERTA; p.aberta = true; }
    else { p.alvo = 0; p.aberta = false; }
  }
  // gira a porta até o alvo (a parte "giro" vai de 0 a 1 durante o movimento do personagem)
  function atualizar(dt) {
    for (const p of portas) {
      const d = p.alvo - p.ang;
      if (Math.abs(d) < 1e-4) continue;
      p.ang += Math.sign(d) * Math.min(Math.abs(d), dt * (p.rapidez || 2.4));
      p.dobradica.rotation.y = p.ang;
      atualizarSolido(p);
    }
  }
  function reiniciar() {
    for (const p of portas) { p.aberta = false; p.alvo = 0; p.ang = 0; p.dobradica.rotation.y = 0; atualizarSolido(p); }
  }
  return { portas, malhas, mexer, atualizar, reiniciar };
}
