// Materiais emissivos: coisas que têm luz própria (não precisam do sol para aparecer).
// O brilho delas passa de 1, então o efeito de brilho (bloom, em src/graficos.js) espalha a luz em volta.
// - postes de luz no caminho do começo até a arena (lâmpada acesa);
// - faixas de luz no alto das torres da arena (vermelho e azul, como luz de aviso);
// - uma placa de neon perto do começo, com o desenho das letras num mapa emissivo (desenhado pelo jogo).
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

const POSTES = [[5, -16], [5, -32], [5, -48], [5, -64], [-6, -70], [6, -70], [-5, -24], [-5, -40], [-5, -56]];

export function criarEmissivos(cena, solidos, malhasSolidas, { torresArena = [], ANDAR = 8 } = {}) {
  const grupo = new THREE.Group(); grupo.name = 'emissivos'; cena.add(grupo);
  const metal = materialPBR('metal', { metros: 1, cor: 0x7a7f86, metal: true, relevo: 0.5 });

  // ---- postes de luz
  const lampada = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 9, roughness: 0.3 });
  const geoPoste = new THREE.CylinderGeometry(0.07, 0.11, 5.2, 10), geoBraco = new THREE.BoxGeometry(0.08, 0.08, 1.2);
  const geoCupula = new THREE.CylinderGeometry(0.12, 0.28, 0.22, 14), geoLuz = new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14);
  for (const [x, z] of POSTES) {
    const lado = x > 0 ? -1 : 1; // o braço aponta para o meio do caminho
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const poste = new THREE.Mesh(geoPoste, metal); poste.position.y = 2.6; poste.castShadow = true; g.add(poste);
    const braco = new THREE.Mesh(geoBraco, metal); braco.rotation.y = Math.PI / 2; braco.position.set(lado * 0.55, 5.1, 0); braco.castShadow = true; g.add(braco);
    const cupula = new THREE.Mesh(geoCupula, metal); cupula.position.set(lado * 1.1, 5.0, 0); cupula.castShadow = true; g.add(cupula);
    const luz = new THREE.Mesh(geoLuz, lampada); luz.position.set(lado * 1.1, 4.88, 0); g.add(luz);
    grupo.add(g); malhasSolidas.push(poste);
    solidos.push({ min: new THREE.Vector3(x - 0.12, 0, z - 0.12), max: new THREE.Vector3(x + 0.12, 5.2, z + 0.12) });
  }

  // ---- faixas de luz no alto das torres da arena
  const faixaVermelha = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2a1a, emissiveIntensity: 6 });
  const faixaAzul = new THREE.MeshStandardMaterial({ color: 0x001030, emissive: 0x2a8cff, emissiveIntensity: 6 });
  torresArena.forEach((t, i) => {
    const alto = t.n * ANDAR, lado = 2.5 * 2 + 0.08; // o corpo da torre tem 5 m de lado
    const f = new THREE.Mesh(new THREE.BoxGeometry(lado, 0.22, lado), i % 2 ? faixaAzul : faixaVermelha);
    f.position.set(t.x, alto - 0.7, t.z); grupo.add(f);
  });

  // ---- placa de neon: as letras são um mapa emissivo (só elas acendem; o fundo é a placa escura)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
  const c = cv.getContext('2d');
  c.fillStyle = '#000'; c.fillRect(0, 0, 512, 192);
  c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = 'bold 118px sans-serif';
  c.shadowColor = '#ff4fb0'; c.shadowBlur = 18; c.strokeStyle = '#ff7cc8'; c.lineWidth = 9; c.strokeText('ERMO', 230, 98);
  c.shadowColor = '#4ff0ff'; c.strokeStyle = '#8af6ff'; c.lineWidth = 7;
  c.beginPath(); c.moveTo(420, 60); c.lineTo(470, 98); c.lineTo(420, 136); c.stroke(); // setinha para a arena
  const mapaNeon = new THREE.CanvasTexture(cv); mapaNeon.colorSpace = THREE.SRGBColorSpace;
  const placa = new THREE.Group(); placa.position.set(-12, 0, -18); placa.rotation.y = 0.35;
  const fundo = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.6, 0.12), [metal, metal, metal, metal,
    new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6, emissive: 0xffffff, emissiveMap: mapaNeon, emissiveIntensity: 3 }), metal]);
  fundo.position.y = 2.9; fundo.castShadow = true; placa.add(fundo);
  for (const s of [-1.6, 1.6]) { const pe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), metal); pe.position.set(s, 1.1, 0); pe.castShadow = true; placa.add(pe); }
  grupo.add(placa); malhasSolidas.push(fundo);
  const pp = placa.position;
  solidos.push({ min: new THREE.Vector3(pp.x - 2, 0, pp.z - 0.5), max: new THREE.Vector3(pp.x + 2, 3.7, pp.z + 0.5) });

  return { grupo };
}
