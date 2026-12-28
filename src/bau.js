// O baú (28/12/2026): fica numa casa sorteada da cidade. Dentro tem o aparelho de choque (usos a mais).
// Depois de aberto, some e aparece outro baú em outra casa. O baú é o "Treasure Chest" do Poly Haven (licença
// CC0), em modelos/bau.glb; a tampa abre girando na dobradiça de trás.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three-extras.min.js';

// o modelo é carregado uma vez só; cada baú usa uma cópia (as malhas e as texturas são as mesmas)
let modeloBau = null;
export function criarBau(cena, solidos) {
  const grupo = new THREE.Group(); grupo.name = 'bau'; grupo.visible = false; cena.add(grupo);
  const dentro = new THREE.Group(); grupo.add(dentro); // some de longe (são muitos baús na cidade)
  let tampa = null;
  if (!modeloBau) modeloBau = new GLTFLoader().loadAsync('modelos/bau.glb').then((g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g.scene; });
  modeloBau.then((cena0) => {
    const m = cena0.clone(true);
    tampa = m.getObjectByName('treasure_chest_lid');
    if (tampa && b.aberto) tampa.rotation.x = -1.9 * (1 - (1 - b.abrir) ** 3);
    dentro.add(m);
  }).catch(() => {});
  const solido = { min: new THREE.Vector3(), max: new THREE.Vector3() };
  const b = { grupo, pos: new THREE.Vector3(), aberto: false, abrir: 0, casa: null, sumir: -1 };
  // põe o baú encostado na parede do fundo da casa (o lado contrário da porta), virado para a porta
  b.colocar = (casa, y = 0.06) => {
    const PORTA = { '+z': [0, 1], '-z': [0, -1], '+x': [1, 0], '-x': [-1, 0] }[casa.porta] || [0, 1];
    const meioL = (casa.largura || 8) / 2, meioF = (casa.fundo || 7) / 2;
    const fundo = PORTA[0] ? meioL : meioF;
    b.pos.set(casa.x - PORTA[0] * (fundo - 0.75), y, casa.z - PORTA[1] * (fundo - 0.75));
    grupo.position.copy(b.pos); grupo.rotation.y = Math.atan2(PORTA[0], PORTA[1]);
    grupo.visible = true; b.aberto = false; b.abrir = 0; b.casa = casa; b.sumir = -1;
    if (tampa) tampa.rotation.x = 0;
    solido.min.set(b.pos.x - 0.5, y, b.pos.z - 0.5); solido.max.set(b.pos.x + 0.5, y + 0.6, b.pos.z + 0.5);
    if (!solidos.includes(solido)) solidos.push(solido);
  };
  // põe o baú num lugar qualquer (as casas secretas), virado para o ângulo dado
  b.colocarEm = (pos, ang) => {
    b.pos.copy(pos); grupo.position.copy(pos); grupo.rotation.y = ang;
    grupo.visible = true; b.aberto = false; b.abrir = 0; b.casa = null; b.sumir = -1;
    if (tampa) tampa.rotation.x = 0;
    solido.min.set(pos.x - 0.5, pos.y, pos.z - 0.5); solido.max.set(pos.x + 0.5, pos.y + 0.6, pos.z + 0.5);
    if (!solidos.includes(solido)) solidos.push(solido);
  };
  b.perto = (x, z, lim = 70) => { dentro.visible = Math.hypot(b.pos.x - x, b.pos.z - z) < lim; };
  b.esconder = () => { grupo.visible = false; const i = solidos.indexOf(solido); if (i >= 0) solidos.splice(i, 1); };
  b.atualizar = (dt) => {
    if (b.aberto && b.abrir < 1) { b.abrir = Math.min(1, b.abrir + dt * 1.6); if (tampa) tampa.rotation.x = -1.9 * (1 - (1 - b.abrir) ** 3); }
    if (b.sumir > 0) { b.sumir -= dt; if (b.sumir <= 0) b.esconder(); }
  };
  return b;
}
