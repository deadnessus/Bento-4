// Personagem com gráfico mais realista: corpo com formas arredondadas (torneadas), rosto com detalhes,
// tecido, couro, pele e cabelo com textura e relevo. Visual nosso: macacão verde-oliva com couro marrom.
import * as THREE from 'three';
import { texTecido, texCouro, texPele, texCabelo } from './texturas.js';

// Forma torneada (como um vaso): lista de [raio, altura]; "prof" achata na frente/atrás.
function torneado(pontos, prof = 1, segs = 28) {
  const g = new THREE.LatheGeometry(pontos.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y)), segs);
  g.scale(1, 1, prof);
  g.computeVertexNormals();
  return g;
}
// Liso entre os pontos (curva suave passando por eles)
function suavizar(pontos, n = 4) {
  const curva = new THREE.SplineCurve(pontos.map(([r, y]) => new THREE.Vector2(r, y)));
  return curva.getPoints(pontos.length * n).map((p) => [p.x, p.y]);
}

export function criarPersonagem() {
  // ---------- materiais
  const corRoupa = [92, 98, 66], corCouro = [96, 62, 38], corPele = [214, 164, 130], corCabelo = [52, 38, 28];
  const tRoupa = texTecido(corRoupa), tCouro = texCouro(corCouro), tPele = texPele(corPele), tCabelo = texCabelo(corCabelo);
  for (const t of [tRoupa]) for (const k in t) t[k].repeat.set(3, 3);
  const roupa = new THREE.MeshPhysicalMaterial({ ...tRoupa, roughness: 1, sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x9aa07a), normalScale: new THREE.Vector2(1.2, 1.2) });
  const couro = new THREE.MeshPhysicalMaterial({ ...tCouro, roughness: 1, clearcoat: 0.15, clearcoatRoughness: 0.6 });
  const couroEsc = new THREE.MeshPhysicalMaterial({ ...texCouro([46, 34, 26]), roughness: 1, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  const pele = new THREE.MeshPhysicalMaterial({ ...tPele, roughness: 1, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xd06a5a), normalScale: new THREE.Vector2(0.4, 0.4) });
  const cabelo = new THREE.MeshPhysicalMaterial({ ...tCabelo, roughness: 1, sheen: 0.6, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x8a6a50) });
  const metal = new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.35, metalness: 1 });
  const sola = new THREE.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.95 });
  const olhoBranco = new THREE.MeshPhysicalMaterial({ color: 0xe8e2da, roughness: 0.2, clearcoat: 1 });
  const iris = new THREE.MeshPhysicalMaterial({ color: 0x4a3626, roughness: 0.2, clearcoat: 1 });
  const labio = new THREE.MeshPhysicalMaterial({ color: 0xb07468, roughness: 0.45, sheen: 0.3 });
  const lona = new THREE.MeshPhysicalMaterial({ ...texTecido([110, 96, 70]), roughness: 1, sheen: 0.3 });
  const saco = new THREE.MeshPhysicalMaterial({ ...texTecido([120, 70, 52]), roughness: 1, sheen: 0.3 });

  const raiz = new THREE.Group();
  const corpo = new THREE.Group(); raiz.add(corpo);
  const parte = (geo, m, x, y, z, pai = corpo) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z);
    o.castShadow = true; o.receiveShadow = true; pai.add(o); return o;
  };

  // ---------- tronco: quadril, cintura, peito e ombros numa forma só
  const tronco = parte(torneado(suavizar([
    [0.02, 0.88], [0.13, 0.9], [0.165, 0.96], [0.172, 1.02], [0.158, 1.1], [0.152, 1.17],
    [0.168, 1.26], [0.188, 1.35], [0.198, 1.42], [0.18, 1.48], [0.12, 1.53], [0.07, 1.56], [0.001, 1.565],
  ]), 0.66), roupa, 0, 0, 0);
  // ombros arredondados e trapézio
  for (const s of [-1, 1]) {
    const o = parte(new THREE.SphereGeometry(0.07, 20, 14), roupa, s * 0.19, 1.45, -0.005);
    o.scale.set(1.1, 0.9, 1);
    const tr = parte(new THREE.SphereGeometry(0.08, 16, 10), roupa, s * 0.1, 1.5, -0.02); tr.scale.set(1.2, 0.5, 0.8);
  }
  // gola, zíper e bolsos do peito
  const gola = parte(new THREE.TorusGeometry(0.068, 0.018, 8, 24), roupa, 0, 1.545, 0.005); gola.rotation.x = Math.PI / 2 - 0.25; gola.scale.set(1, 0.85, 1);
  parte(new THREE.BoxGeometry(0.012, 0.5, 0.008), metal, 0, 1.25, 0.122).rotation.x = -0.12;
  parte(new THREE.BoxGeometry(0.016, 0.025, 0.012), metal, 0, 1.47, 0.11);
  for (const s of [-1, 1]) {
    const b = parte(new THREE.BoxGeometry(0.085, 0.09, 0.02), roupa, s * 0.085, 1.36, 0.118); b.rotation.x = -0.18; b.rotation.y = s * 0.15;
    parte(new THREE.BoxGeometry(0.09, 0.03, 0.025), roupa, s * 0.085, 1.4, 0.122).rotation.y = s * 0.15;
  }
  // cinto com fivela e bolsinhas
  const cinto = parte(torneado([[0.176, 0.99], [0.18, 1.0], [0.18, 1.045], [0.176, 1.055]], 0.68), couroEsc, 0, 0, 0);
  parte(new THREE.BoxGeometry(0.06, 0.045, 0.012), metal, 0, 1.022, 0.123);
  for (const [x, z, r] of [[0.15, 0.07, 0.9], [-0.14, 0.08, -0.85], [0.1, -0.1, 2.5]]) {
    const b = parte(new THREE.BoxGeometry(0.07, 0.085, 0.04), couro, x, 1.0, z); b.rotation.y = r;
    parte(new THREE.BoxGeometry(0.074, 0.03, 0.044), couro, x, 1.035, z).rotation.y = r;
  }
  // alça de couro cruzando o peito
  const alcaG = new THREE.Group(); alcaG.position.set(0, 1.28, 0); alcaG.rotation.z = 0.8; corpo.add(alcaG);
  const alca = parte(new THREE.TorusGeometry(0.2, 0.012, 6, 48), couro, 0, 0, 0, alcaG);
  alca.rotation.x = Math.PI / 2; alca.scale.set(1.22, 0.74, 1);
  parte(new THREE.BoxGeometry(0.035, 0.035, 0.01), metal, 0.06, 1.3, 0.13).rotation.z = 0.6;

  // ---------- mochila de lona com saco de dormir
  const moc = parte(new THREE.BoxGeometry(0.3, 0.36, 0.14, 4, 4, 2), lona, 0, 1.28, -0.19);
  { const p = moc.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const f = 1 - 0.15 * (Math.abs(x) / 0.15) * (Math.abs(y) / 0.18); p.setXYZ(i, x, y, z * f + (z > 0 ? 0 : -0.01 * (1 - Math.abs(x) / 0.15))); } moc.geometry.computeVertexNormals(); }
  parte(new THREE.BoxGeometry(0.2, 0.12, 0.04), lona, 0, 1.2, -0.27);
  for (const s of [-1, 1]) parte(new THREE.BoxGeometry(0.025, 0.36, 0.02), couro, s * 0.09, 1.28, -0.265);
  const sc = parte(new THREE.CylinderGeometry(0.075, 0.075, 0.36, 20), saco, 0, 1.5, -0.18); sc.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { const a = parte(new THREE.TorusGeometry(0.078, 0.008, 6, 20), couro, s * 0.11, 1.5, -0.18); a.rotation.y = Math.PI / 2; }

  // ---------- cabeça
  const cabeca = new THREE.Group(); cabeca.position.set(0, 1.56, 0); corpo.add(cabeca);
  parte(torneado([[0.05, -0.02], [0.054, 0.04], [0.05, 0.08], [0.045, 0.1]], 0.95), pele, 0, 0, 0.005, cabeca); // pescoço
  const cranio = parte(new THREE.SphereGeometry(0.1, 32, 24), pele, 0, 0.15, -0.005, cabeca); cranio.scale.set(0.86, 1.05, 1.0);
  const queixo = parte(new THREE.SphereGeometry(0.07, 24, 16), pele, 0, 0.085, 0.03, cabeca); queixo.scale.set(1.0, 0.9, 0.95);
  for (const s of [-1, 1]) { const b = parte(new THREE.SphereGeometry(0.04, 16, 12), pele, s * 0.045, 0.11, 0.045, cabeca); b.scale.set(1, 1.1, 0.8); } // bochechas
  const nariz = parte(new THREE.SphereGeometry(0.017, 14, 10), pele, 0, 0.135, 0.098, cabeca); nariz.scale.set(0.9, 1.6, 1.1);
  parte(new THREE.SphereGeometry(0.013, 10, 8), pele, 0, 0.116, 0.104, cabeca);
  for (const s of [-1, 1]) {
    parte(new THREE.SphereGeometry(0.008, 8, 6), pele, s * 0.012, 0.115, 0.1, cabeca);        // asas do nariz
    const orelha = parte(new THREE.SphereGeometry(0.025, 14, 10), pele, s * 0.087, 0.14, -0.005, cabeca); orelha.scale.set(0.35, 1.2, 0.8);
    parte(new THREE.SphereGeometry(0.0135, 14, 10), olhoBranco, s * 0.032, 0.153, 0.082, cabeca);
    parte(new THREE.SphereGeometry(0.0068, 12, 8), iris, s * 0.032, 0.153, 0.0945, cabeca);
    const palp = parte(new THREE.SphereGeometry(0.016, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), pele, s * 0.032, 0.155, 0.08, cabeca); palp.rotation.x = 0.5; // pálpebra
    const sob = parte(new THREE.BoxGeometry(0.032, 0.007, 0.012), cabelo, s * 0.033, 0.176, 0.088, cabeca); sob.rotation.z = -s * 0.12; // sobrancelha
  }
  const boca = parte(new THREE.SphereGeometry(0.02, 14, 8), labio, 0, 0.093, 0.088, cabeca); boca.scale.set(1.25, 0.32, 0.5);
  // cabelo curto penteado para o lado
  const cab = parte(new THREE.SphereGeometry(0.104, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), cabelo, 0, 0.16, -0.01, cabeca); cab.scale.set(0.9, 1.0, 1.06);
  const topete = parte(new THREE.SphereGeometry(0.06, 16, 10), cabelo, 0.01, 0.235, 0.05, cabeca); topete.scale.set(1.3, 0.45, 0.8); topete.rotation.z = -0.2;
  for (const s of [-1, 1]) { const l = parte(new THREE.SphereGeometry(0.04, 12, 8), cabelo, s * 0.08, 0.17, -0.02, cabeca); l.scale.set(0.35, 0.9, 1.2); }
  const nuca = parte(new THREE.SphereGeometry(0.08, 16, 10), cabelo, 0, 0.13, -0.05, cabeca); nuca.scale.set(1, 0.9, 0.7);

  // ---------- braços e pernas (com cotovelo e joelho)
  function braco(s) {
    const ombro = new THREE.Group(); ombro.position.set(s * 0.205, 1.44, 0); corpo.add(ombro);
    parte(torneado(suavizar([[0.001, 0.02], [0.05, 0.01], [0.058, -0.04], [0.054, -0.15], [0.046, -0.26], [0.042, -0.3]]), 0.92), roupa, 0, 0, 0, ombro);
    const cot = new THREE.Group(); cot.position.set(0, -0.29, 0); ombro.add(cot);
    parte(new THREE.SphereGeometry(0.043, 16, 12), roupa, 0, 0, 0, cot);
    parte(torneado(suavizar([[0.043, 0], [0.046, -0.06], [0.04, -0.17], [0.033, -0.24], [0.034, -0.26]]), 0.85), roupa, 0, 0, 0, cot);
    const punho = parte(new THREE.TorusGeometry(0.034, 0.01, 6, 18), roupa, 0, -0.245, 0, cot); punho.rotation.x = Math.PI / 2;
    // luva: palma, dedos juntos e polegar
    const mao = new THREE.Group(); mao.position.set(0, -0.265, 0); cot.add(mao);
    const palma = parte(new THREE.BoxGeometry(0.07, 0.085, 0.032, 2, 2, 2), couroEsc, 0, -0.04, 0, mao);
    arredondar(palma.geometry, 0.012);
    const dedos = parte(new THREE.BoxGeometry(0.066, 0.06, 0.028, 2, 3, 2), couroEsc, 0, -0.105, 0.006, mao); arredondar(dedos.geometry, 0.012); dedos.rotation.x = 0.35;
    const pol = parte(new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), couroEsc, -s * 0.035, -0.045, 0.018, mao); pol.rotation.z = s * 0.6; pol.rotation.x = 0.4;
    return { ombro, cot };
  }
  function perna(s) {
    const quadril = new THREE.Group(); quadril.position.set(s * 0.095, 0.95, 0); corpo.add(quadril);
    parte(torneado(suavizar([[0.07, 0.04], [0.088, 0.0], [0.084, -0.12], [0.07, -0.3], [0.056, -0.42], [0.052, -0.44]]), 0.95), roupa, 0, 0, 0, quadril);
    const joelho = new THREE.Group(); joelho.position.set(0, -0.43, 0); quadril.add(joelho);
    parte(new THREE.SphereGeometry(0.054, 16, 12), roupa, 0, 0, 0, joelho);
    const jp = parte(new THREE.SphereGeometry(0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), couro, 0, -0.01, 0.025, joelho); jp.rotation.x = Math.PI / 2; jp.scale.set(1, 1.2, 0.55); // joelheira
    parte(torneado(suavizar([[0.052, 0], [0.056, -0.09], [0.047, -0.2], [0.04, -0.28]]), 0.95), roupa, 0, 0, 0, joelho);
    // bota de cano alto
    parte(torneado(suavizar([[0.047, -0.2], [0.05, -0.27], [0.046, -0.34], [0.045, -0.39]]), 0.95), couroEsc, 0, 0, 0, joelho);
    const pe = parte(new THREE.BoxGeometry(0.1, 0.07, 0.22, 2, 2, 3), couroEsc, 0, -0.39, 0.04, joelho); arredondar(pe.geometry, 0.03);
    parte(new THREE.BoxGeometry(0.105, 0.025, 0.235), sola, 0, -0.43, 0.04, joelho);
    for (let i = 0; i < 3; i++) parte(new THREE.BoxGeometry(0.05, 0.006, 0.006), metal, 0, -0.25 - i * 0.04, 0.046, joelho); // ilhoses
    return { quadril, joelho };
  }
  const bE = braco(-1), bD = braco(1), pE = perna(-1), pD = perna(1);

  // ---------- lanterna presa na alça
  const lanterna = new THREE.SpotLight(0xfff2cc, 0, 35, 0.45, 0.5, 1.2);
  lanterna.position.set(0.08, 1.36, 0.15);
  const alvoLuz = new THREE.Object3D(); alvoLuz.position.set(0.08, 1.1, 5); corpo.add(alvoLuz); lanterna.target = alvoLuz;
  corpo.add(lanterna);
  const lampada = parte(new THREE.CylinderGeometry(0.022, 0.026, 0.06, 14), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000, metalness: 0.6, roughness: 0.4 }), 0.08, 1.36, 0.14);
  lampada.rotation.x = Math.PI / 2;

  return {
    raiz, corpo, tronco, cabeca,
    bracoE: bE.ombro, bracoD: bD.ombro, cotoveloE: bE.cot, cotoveloD: bD.cot,
    pernaE: pE.quadril, pernaD: pD.quadril, joelhoE: pE.joelho, joelhoD: pD.joelho,
    lanterna, lampada,
  };
}

// arredonda as quinas de uma caixa (empurra os vértices para uma forma de "sabonete")
export function arredondar(g, r) {
  g.computeBoundingBox();
  const b = g.boundingBox, p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(Math.max(b.min.x + r, Math.min(b.max.x - r, v.x)), Math.max(b.min.y + r, Math.min(b.max.y - r, v.y)), Math.max(b.min.z + r, Math.min(b.max.z - r, v.z)));
    const d = v.clone().sub(c);
    if (d.lengthSq() > 0) { d.setLength(r); v.copy(c).add(d); p.setXYZ(i, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
}
