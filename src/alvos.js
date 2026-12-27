// Campo de tiro perto de onde o jogador começa: placas com anéis (8, 15 e 25 m) e latinhas numa mesa.
// As placas mostram o furo da bala e dão pontos pelo anel; as latinhas voam quando acertadas e voltam depois.
import * as THREE from 'three';
import { materialPBR } from './pbr.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function texturaAlvo() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e1cf'; g.fillRect(0, 0, 512, 512);
  // papel um pouco sujo
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(120,100,70,${Math.random() * 0.08})`; g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
  const aneis = ['#e9e1cf', '#1c1c1c', '#e9e1cf', '#1c1c1c', '#b8322a', '#b8322a', '#e8c23a'];
  for (let i = 0; i < 7; i++) {
    g.beginPath(); g.arc(256, 256, 250 - i * 36, 0, Math.PI * 2);
    g.fillStyle = aneis[i]; g.fill();
    g.lineWidth = 2; g.strokeStyle = i % 2 ? '#e9e1cf' : '#1c1c1c'; g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function criarAlvos(cena, solidos, malhasSolidas) {
  const mMadeira = materialPBR('madeira', { metros: 1.2, cor: 0xd8c4b0 });
  const mAlvo = new THREE.MeshStandardMaterial({ map: texturaAlvo(), roughness: 0.95 });
  const mFuro = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const geoFuro = new THREE.CircleGeometry(0.012, 10);
  const acertaveis = [];   // malhas que a bala pode acertar
  const placas = [];
  const latas = [];

  // ---- placas de tiro (viradas para o jogador, que começa em z = 10 olhando para -z)
  function placa(x, z, raio) {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.08), mMadeira);
      p.position.set(s * (raio + 0.05), 0.8, -0.05); p.castShadow = true; g.add(p);
    }
    const tab = new THREE.Mesh(new THREE.BoxGeometry(raio * 2 + 0.2, raio * 2 + 0.2, 0.05), mMadeira);
    tab.position.set(0, 1.2 + raio, -0.04); tab.castShadow = true; g.add(tab);
    const papel = new THREE.Mesh(new THREE.CircleGeometry(raio, 48), mAlvo);
    papel.position.set(0, 1.2 + raio, -0.01); papel.castShadow = true; g.add(papel);
    g.position.set(x, 0, z);
    g.rotation.y = Math.atan2(0 - x, 10 - z); // vira para o ponto de partida
    cena.add(g);
    const info = { tipo: 'placa', papel, raio, furos: [] };
    papel.userData.alvo = info; tab.userData.alvo = { tipo: 'madeira' };
    acertaveis.push(papel, tab);
    malhasSolidas.push(tab);
    solidos.push({ min: V(x - raio - 0.15, 0, z - 0.15), max: V(x + raio + 0.15, 1.4 + raio * 2, z + 0.15) });
    placas.push(info);
  }
  placa(-1.5, 2, 0.45);   // 8 m
  placa(2.5, -5, 0.5);    // 15 m
  placa(-3.5, -15, 0.6);  // 25 m

  // ---- mesa com latinhas
  const mx = 4.5, mz = 4, alturaMesa = 0.9;
  const tampo = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 0.8), mMadeira);
  tampo.position.set(mx, alturaMesa - 0.04, mz); tampo.castShadow = tampo.receiveShadow = true; cena.add(tampo);
  tampo.userData.alvo = { tipo: 'madeira' }; acertaveis.push(tampo); malhasSolidas.push(tampo);
  for (const [dx, dz] of [[-0.9, -0.33], [0.9, -0.33], [-0.9, 0.33], [0.9, 0.33]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, alturaMesa - 0.08, 0.07), mMadeira);
    p.position.set(mx + dx, (alturaMesa - 0.08) / 2, mz + dz); p.castShadow = true; cena.add(p);
  }
  solidos.push({ min: V(mx - 1, 0, mz - 0.4), max: V(mx + 1, alturaMesa, mz + 0.4) });
  const coresLata = [0xb8322a, 0x3a6fb0, 0xd6b03a, 0x5a8a4a, 0xc0c0c0];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 16),
      [materialPBR('metal-pintado', { metros: 0.3, cor: coresLata[i], metal: true, relevo: 0.5, local: true }), new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.3, metalness: 1 }), new THREE.MeshStandardMaterial({ color: 0xcfcfcf, roughness: 0.3, metalness: 1 })]);
    m.castShadow = true;
    const casa = V(mx - 0.8 + i * 0.4, alturaMesa + 0.06, mz);
    m.position.copy(casa); cena.add(m);
    const lata = { tipo: 'lata', m, casa, v: V(0, 0, 0), giro: V(0, 0, 0), voando: false, volta: 0 };
    m.userData.alvo = lata;
    acertaveis.push(m); latas.push(lata);
  }

  // Bala acertou alguma coisa: devolve os pontos (ou null) para o jogo mostrar
  function acertar(hit, dir) {
    const a = hit.object.userData.alvo;
    if (!a) return null;
    if (a.tipo === 'placa') {
      const local = a.papel.worldToLocal(hit.point.clone());
      const r = Math.hypot(local.x, local.y) / a.raio;          // 0 no centro, 1 na borda
      const pontos = Math.max(1, 10 - Math.floor(r * 10));
      const f = new THREE.Mesh(geoFuro, mFuro);
      f.position.set(local.x, local.y, 0.002); a.papel.add(f);
      a.furos.push(f);
      if (a.furos.length > 40) { const velho = a.furos.shift(); a.papel.remove(velho); }
      return { pontos, texto: pontos === 10 ? 'Na mosca! 10' : String(pontos) };
    }
    if (a.tipo === 'lata') {
      a.voando = true; a.volta = 5;
      a.v.copy(dir).multiplyScalar(5 + Math.random() * 3); a.v.y += 3 + Math.random() * 2;
      a.giro.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 30);
      return { pontos: 5, texto: 'Latinha!' };
    }
    return null;
  }

  function atualizar(dt) {
    for (const l of latas) {
      if (!l.voando) continue;
      l.volta -= dt;
      if (l.volta <= 0) { // volta para a mesa
        l.voando = false; l.m.position.copy(l.casa); l.m.rotation.set(0, 0, 0); continue;
      }
      l.v.y -= 22 * dt;
      l.m.position.addScaledVector(l.v, dt);
      l.m.rotation.x += l.giro.x * dt; l.m.rotation.y += l.giro.y * dt; l.m.rotation.z += l.giro.z * dt;
      if (l.m.position.y < 0.035) { // quica no chão e vai parando
        l.m.position.y = 0.035; l.v.y *= -0.35; l.v.x *= 0.6; l.v.z *= 0.6; l.giro.multiplyScalar(0.6);
        if (Math.abs(l.v.y) < 0.5) { l.v.y = 0; l.m.rotation.x = Math.PI / 2; l.giro.x = 0; l.giro.z = 0; }
      }
    }
  }

  return { acertaveis, acertar, atualizar };
}
