// O fuzil de assalto tático (01/01/2027, pedido do dono, a foto de referência): montado peça por peça pelo código.
// - cano estriado (anéis) com o quebra-chamas na ponta; guarda-mão com trilhos Picatinny em cima e dos lados;
// - caixa da culatra, punho, gatilho e guarda-mato; carregador curvado; coronha ajustável (tubo e soleira);
// - mira holográfica em cima: a caixa com a janela, a lente meio transparente e o retículo vermelho aceso;
// - luvas táticas: uma segura o guarda-mão, a outra o punho (com os dedos dobrados).
// Material: metal fosco (metalness 0.8, roughness 0.35) com o desgaste que brilha nas quinas (pbr.js).
// O cano aponta para +z, como os outros modelos de arma do jogo.
import * as THREE from 'three';
import { desgastar } from './pbr.js';
import { carregarGLB } from './arma.js';

export function criarModeloFuzilTatico() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x232426, metalness: 0.6, roughness: 0.6 }); // (0.35 fazia o sol de frente virar um clarão branco)
  const polimero = new THREE.MeshStandardMaterial({ color: 0x1c1d1e, metalness: 0.2, roughness: 0.7 });
  const trilhoM = new THREE.MeshStandardMaterial({ color: 0x1f2022, metalness: 0.6, roughness: 0.62 });
  const luva = new THREE.MeshStandardMaterial({ color: 0x4a4636, metalness: 0, roughness: 0.95 });
  const luvaPalma = new THREE.MeshStandardMaterial({ color: 0x2e2b22, metalness: 0, roughness: 0.9 });
  for (const m of [metal, polimero, trilhoM, luva, luvaPalma]) m.envMapIntensity = 0.3; // (o céu tem o sol dentro: refletido de perto, deixava a arma branca)
  for (const m of [metal, polimero, trilhoM]) desgastar(m, { forca: 0.35, metalico: true, escala: 14 }); // (de perto, o desgaste forte deixava as quinas brancas)
  const arma = new THREE.Group(); g.add(arma);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, pai = arma) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; pai.add(m); return m; };
  const caixa = (lx, ly, lz, mat, x, y, z, rx = 0, ry = 0, rz = 0, pai) => add(new THREE.BoxGeometry(lx, ly, lz), mat, x, y, z, rx, ry, rz, pai);
  const tubo = (r, comp, mat, x, y, z, seg = 16) => add(new THREE.CylinderGeometry(r, r, comp, seg), mat, x, y, z, Math.PI / 2);

  // caixa da culatra (parte de cima e de baixo) e a janela de ejeção
  caixa(0.056, 0.05, 0.26, metal, 0, 0.06, 0.02);
  caixa(0.05, 0.045, 0.2, metal, 0, 0.012, 0.0);
  caixa(0.004, 0.022, 0.06, polimero, 0.029, 0.065, 0.04);
  // guarda-mão (quatro lados) e os trilhos Picatinny: dentinhos a cada 1 cm
  caixa(0.06, 0.06, 0.3, metal, 0, 0.048, 0.3);
  for (const [x, y, rz] of [[0, 0.081, 0], [0.032, 0.048, Math.PI / 2], [-0.032, 0.048, -Math.PI / 2]]) {
    const t = new THREE.Group(); t.position.set(x, y, 0); t.rotation.z = rz; arma.add(t);
    caixa(0.022, 0.006, 0.3, trilhoM, 0, 0, 0.3, 0, 0, 0, t);
    for (let z = 0.16; z < 0.45; z += 0.012) caixa(0.026, 0.006, 0.006, trilhoM, 0, 0.005, z, 0, 0, 0, t);
  }
  caixa(0.024, 0.006, 0.24, trilhoM, 0, 0.088, 0.02); // o trilho de cima da culatra (onde fica a mira)
  // o cano: fino, com anéis (o estriado por fora), o bloco de gás e o quebra-chamas
  tubo(0.011, 0.24, metal, 0, 0.05, 0.56);
  for (let z = 0.47; z < 0.66; z += 0.018) tubo(0.013, 0.006, metal, 0, 0.05, z, 12);
  caixa(0.026, 0.03, 0.03, metal, 0, 0.055, 0.47);
  tubo(0.016, 0.06, metal, 0, 0.05, 0.7);
  for (let k = 0; k < 4; k++) caixa(0.034, 0.004, 0.03, polimero, 0, 0.05, 0.705, 0, 0, k * Math.PI / 4); // os cortes do quebra-chamas
  // punho, gatilho e guarda-mato
  caixa(0.036, 0.11, 0.045, polimero, 0, -0.05, -0.03, -0.32);
  caixa(0.006, 0.022, 0.006, metal, 0, -0.018, 0.035, 0.3);
  caixa(0.03, 0.005, 0.07, metal, 0, -0.035, 0.04);
  // o carregador curvado: 6 fatias que se inclinam para a frente
  for (let k = 0; k < 6; k++) caixa(0.03, 0.03, 0.07, metal, 0, -0.018 - k * 0.026, 0.11 + k * k * 0.0035, 0.06 + k * 0.05);
  // a coronha ajustável: o tubo, a peça que corre nele e a soleira de borracha
  tubo(0.016, 0.2, metal, 0, 0.048, -0.19);
  caixa(0.04, 0.075, 0.13, polimero, 0, 0.03, -0.24);
  caixa(0.042, 0.11, 0.025, polimero, 0, 0.02, -0.31);
  caixa(0.044, 0.02, 0.05, polimero, 0, 0.082, -0.24);
  const mira = new THREE.Group(); arma.add(mira);
  // a mira holográfica: a base no trilho, a caixa com a janela (4 lados) e a lente com o retículo aceso
  caixa(0.03, 0.014, 0.08, trilhoM, 0, 0.098, 0.03, 0, 0, 0, mira);
  caixa(0.054, 0.012, 0.075, metal, 0, 0.11, 0.03, 0, 0, 0, mira);
  caixa(0.054, 0.01, 0.075, metal, 0, 0.18, 0.03, 0, 0, 0, mira);
  caixa(0.008, 0.07, 0.075, metal, -0.023, 0.145, 0.03, 0, 0, 0, mira);
  caixa(0.008, 0.07, 0.075, metal, 0.023, 0.145, 0.03, 0, 0, 0, mira);
  caixa(0.054, 0.02, 0.03, metal, 0, 0.102, -0.02, 0, 0, 0, mira); // a traseira baixa (onde ficam os botões): a janela fica aberta para o olho
  const vidro = new THREE.MeshPhysicalMaterial({ color: 0x8fb8c8, metalness: 0, roughness: 0.05, transmission: 0, transparent: true, opacity: 0.22, depthWrite: false });
  add(new THREE.PlaneGeometry(0.038, 0.058), vidro, 0, 0.145, 0.06, 0, 0, 0, mira);
  const rc = document.createElement('canvas'); rc.width = rc.height = 64; const x2 = rc.getContext('2d');
  x2.strokeStyle = '#ff2a1a'; x2.lineWidth = 3; x2.beginPath(); x2.arc(32, 32, 20, 0, Math.PI * 2); x2.stroke();
  x2.fillStyle = '#ff2a1a'; x2.beginPath(); x2.arc(32, 32, 3.5, 0, Math.PI * 2); x2.fill();
  const ret = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(rc), transparent: true, depthWrite: false, color: new THREE.Color(3, 1.2, 1) }); // acima de 1: pega o brilho (bloom)
  add(new THREE.PlaneGeometry(0.03, 0.03), ret, 0, 0.145, 0.058, 0, 0, 0, mira);
  // a lanterna do lado do guarda-mão
  tubo(0.012, 0.06, metal, 0.045, 0.048, 0.38);

  // ---- as luvas
  const mao = (x, y, z, rx, fechada) => {
    const m = new THREE.Group(); m.position.set(x, y, z); m.rotation.x = rx; g.add(m);
    caixa(0.075, 0.03, 0.085, luva, 0, 0, 0, 0, 0, 0, m);                       // as costas da mão
    caixa(0.07, 0.012, 0.06, luvaPalma, 0, -0.018, 0.005, 0, 0, 0, m);           // a palma reforçada
    for (let d = 0; d < 4; d++) {                                                  // os dedos, dobrados em volta
      const dx = -0.027 + d * 0.018;
      caixa(0.016, 0.018, 0.04, luva, dx, -0.005, 0.058, 0.35, 0, 0, m);
      caixa(0.015, 0.017, 0.032, luva, dx, -0.03, 0.078, fechada ? 1.5 : 1.1, 0, 0, m);
    }
    caixa(0.018, 0.018, 0.05, luva, 0.045, -0.02, 0.02, 0.2, 0.5, -0.6, m);        // o dedão
    caixa(0.08, 0.05, 0.05, luva, 0, 0.002, -0.06, 0, 0, 0, m);                    // o punho da luva
    return m;
  };
  // (01/01/2027) o dono pediu para tirar as luvas que seguravam a metralhadora: a função mao() fica, sem uso

  // (01/01/2027) o corpo de verdade: o fuzil estilo M4 dos pacotes grátis do Quaternius (CC0), no lugar das caixas.
  // Fica a mira holográfica e as luvas feitas aqui; o corpo feito de caixas só aparece se o arquivo não carregar.
  carregarGLB('modelos/armas/carabina.glb').then((gltf) => {
    const m = gltf.scene;
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; const mt = o.material; if (mt) { mt.envMapIntensity = 0.8; if (mt.color) mt.color.multiplyScalar(0.32); mt.roughness = Math.max(mt.roughness ?? 0.6, 0.55); } /* (02/01/2027, a foto de referência: o M4 todo preto fosco, sem a coronha cor de areia) */ } }); // (01/01/2027: mais claro e com reflexo do céu, como o metal fosco da foto; antes ficava preto chapado) // (01/01/2027) a carabina realista do pacote Sint3D (CC BY 4.0) já vem com as texturas de metal gasto: não pinta por cima
    const caixa0 = new THREE.Box3().setFromObject(m), tam = caixa0.getSize(new THREE.Vector3());
    // o lado comprido vira o eixo z (o cano para a frente); 1,0 m de comprimento
    if (tam.x >= tam.z) m.rotation.y = -Math.PI / 2;
    m.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), esc = 1.0 / sz.z;
    m.scale.multiplyScalar(esc); m.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(m);
    // a traseira da coronha em z = -0.31 e o alto da caixa da culatra em y = 0.095 (onde a mira se apoia)
    m.position.set(-(b2.min.x + b2.max.x) / 2, 0.095 - (b2.min.y + (b2.max.y - b2.min.y) * 0.72), -0.31 - b2.min.z);
    for (const c of [...arma.children]) if (c !== mira) c.visible = false;
    arma.add(m); modeloReal = m;
  }).catch(() => {});
  let modeloReal = null;
  const boca = new THREE.Object3D(); boca.position.set(0, 0.05, 0.74); g.add(boca);
  const ejetor = new THREE.Object3D(); ejetor.position.set(0.03, 0.065, 0.04); g.add(ejetor);
  g.scale.setScalar(0.85);
  function coice(v) { arma.position.z = -v * 0.03; }
  return { g, boca, ejetor, coice, comprida: true, tatico: true, get real() { return modeloReal; } };
}
