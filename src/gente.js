// As pessoas do acampamento: todas com a roupa de soldado (o soldado Rocketbox "Military_Male_03", MIT, o mesmo
// do jogo guardado). O modelo é carregado uma vez só e copiado com o esqueleto para cada pessoa.
// - andando: vão e voltam pelos caminhos da praça e das ruas (o movimento Walk do próprio modelo); param e
//   esperam quando você está bem na frente;
// - dormindo: deitadas nas camas das barracas (o movimento "Sleeping" do Mesh2Motion, CC0);
// - o médico: fica em pé na barraca da enfermaria; quando você chega perto, vira para você e fala com as mãos
//   ("Idle_Talking" do Mesh2Motion, CC0).
// Longe da câmera, os movimentos param de ser calculados (para não pesar).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three-extras.min.js';

const ALTURA = 1.8;
let base = null;
export function carregarSoldados() {
  if (!base) {
    base = Promise.all([
      new GLTFLoader().loadAsync('modelos/soldado.glb'),
      fetch('modelos/movimentos.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
    ]).then(([g, js]) => {
      const cena = g.scene;
      cena.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = true;
        if (o.material) { o.material.envMapIntensity = 1; o.material.roughness = 0.85; }
      });
      const caixa = new THREE.Box3().setFromObject(cena), esc = ALTURA / (caixa.max.y - caixa.min.y);
      const clips = {};
      for (const c of g.animations) clips[c.name] = c;
      for (const j of js) if (['Dormir', 'Conversar', 'Continencia'].includes(j.name)) clips[j.name] = THREE.AnimationClip.parse(j);
      return { cena, esc, chaoY: -caixa.min.y * esc, clips };
    });
  }
  return base;
}

// cópia com o esqueleto próprio (cada pessoa mexe os ossos dela)
function clonar(fonte) {
  const copia = fonte.clone(true), ossos = new Map(), originais = [];
  copia.traverse((o) => { if (o.isBone) ossos.set(o.name, o); });
  fonte.traverse((o) => { if (o.isSkinnedMesh) originais.push(o); });
  let k = 0;
  copia.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const src = originais[k++];
    o.bind(new THREE.Skeleton(src.skeleton.bones.map((b) => ossos.get(b.name)), src.skeleton.boneInverses), src.bindMatrix);
  });
  return copia;
}

function novaPessoa(B) {
  const corpo = clonar(B.cena);
  corpo.scale.setScalar(B.esc); corpo.position.y = B.chaoY;
  const suporte = new THREE.Group(); suporte.add(corpo); suporte.rotation.y = Math.PI; // o modelo olha para -z; aqui a frente é +z
  const pivo = new THREE.Group(); pivo.add(suporte);
  const raiz = new THREE.Group(); raiz.add(pivo);
  const mixer = new THREE.AnimationMixer(corpo), acoes = {};
  let atual = null;
  function tocar(nome, mistura = 0.3) {
    const clip = B.clips[nome]; if (!clip || atual === nome) return;
    const a = acoes[nome] || (acoes[nome] = mixer.clipAction(clip));
    a.reset().play();
    if (atual && acoes[atual]) acoes[atual].crossFadeTo(a, mistura, false);
    atual = nome;
  }
  const osso = (n) => corpo.getObjectByName('mixamorig' + n);
  return { raiz, pivo, corpo, mixer, tocar, osso };
}

/**
 * Põe as pessoas: camas (lugar e ângulo de cada cama, com a altura do colchão), caminhos (listas de pontos, cada
 * pessoa anda pelo seu) e o médico (lugar e ângulo). Devolve { atualizar, medico }.
 */
export function criarGente(cena, { camas = [], caminhos = [], medico = null, altura }) {
  const pessoas = [];
  const med = { pos: medico ? new THREE.Vector3(medico.x, 0, medico.z) : null, pronto: false, falando: 0 };
  carregarSoldados().then((B) => {
    // dormindo: deita a pessoa e mede onde ficam a cabeça e os pés, para ela caber na cama (cabeça para trás)
    for (const c of camas) {
      const p = novaPessoa(B);
      p.tocar('Dormir', 0); p.mixer.update(0.4 + Math.random());
      p.raiz.updateMatrixWorld(true);
      const cab = p.osso('Head').getWorldPosition(new THREE.Vector3());
      const pes = p.osso('LeftFoot').getWorldPosition(new THREE.Vector3()).add(p.osso('RightFoot').getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
      const quadril = p.osso('Hips').getWorldPosition(new THREE.Vector3());
      const giro = Math.PI - Math.atan2(cab.x - pes.x, cab.z - pes.z); // dos pés para a cabeça vira -z (a cabeça na cabeceira)
      p.pivo.rotation.y = giro;
      const meio = cab.clone().add(pes).multiplyScalar(0.5).applyAxisAngle(new THREE.Vector3(0, 1, 0), giro);
      p.pivo.position.set(-meio.x, c.y - (quadril.y - 0.13), -meio.z);
      p.raiz.position.set(c.x, altura(c.x, c.z), c.z); p.raiz.rotation.y = c.ang;
      p.mixer.timeScale = 0.6 + Math.random() * 0.3;
      cena.add(p.raiz); pessoas.push({ ...p, tipo: 'dorme', x: c.x, z: c.z });
    }
    // andando: cada uma no seu caminho, começando num ponto diferente
    caminhos.forEach((cam, i) => {
      const p = novaPessoa(B);
      p.tocar('Walk', 0);
      const L = []; let total = 0;
      for (let k = 0; k < cam.pts.length; k++) { const a = cam.pts[k], b = cam.pts[(k + 1) % cam.pts.length]; if (!cam.fechado && k === cam.pts.length - 1) break; L.push(Math.hypot(b.x - a.x, b.z - a.z)); total += L[L.length - 1]; }
      cena.add(p.raiz);
      pessoas.push({ ...p, tipo: 'anda', cam, L, total, s: (cam.inicio ?? i * 0.37 % 1) * total, sentido: 1, vel: 1.35 + Math.random() * 0.2, parado: 0, x: 0, z: 0, ang: 0 });
    });
    if (medico) {
      const p = novaPessoa(B);
      p.tocar('Idle', 0);
      p.raiz.position.set(medico.x, altura(medico.x, medico.z), medico.z); p.raiz.rotation.y = medico.ang;
      cena.add(p.raiz); pessoas.push({ ...p, tipo: 'medico', x: medico.x, z: medico.z, angBase: medico.ang });
    }
    med.pronto = true;
  }).catch(() => {});

  // ponto do caminho no comprimento s
  function noCaminho(P, s) {
    const pts = P.cam.pts; let k = 0;
    while (k < P.L.length - 1 && s > P.L[k]) { s -= P.L[k]; k++; }
    const a = pts[k], b = pts[(k + 1) % pts.length], t = Math.min(1, s / (P.L[k] || 1));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ang: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  const longe = (P, cam) => Math.hypot(P.x - cam.x, P.z - cam.z);
  function atualizar(dt, { jogador, camera }) {
    for (const P of pessoas) {
      const dCam = longe(P, camera.position);
      if (P.tipo === 'anda') {
        // espera se você está bem na frente dela
        const dx = jogador.x - P.x, dz = jogador.z - P.z, d = Math.hypot(dx, dz);
        const naFrente = d < 1.6 && dx * Math.sin(P.ang) + dz * Math.cos(P.ang) > 0; // P.ang já é para onde ela anda
        if (naFrente) { P.parado = 0.8; }
        if (P.parado > 0) { P.parado -= dt; P.tocar('Idle'); }
        else {
          P.tocar('Walk');
          P.s += P.vel * dt * P.sentido;
          if (P.cam.fechado) P.s = ((P.s % P.total) + P.total) % P.total;
          else if (P.s > P.total) { P.s = P.total; P.sentido = -1; } else if (P.s < 0) { P.s = 0; P.sentido = 1; }
        }
        const q = noCaminho(P, P.s);
        P.x = q.x; P.z = q.z;
        const alvo = q.ang + (P.sentido < 0 ? Math.PI : 0);
        let da = alvo - P.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); P.ang += da * Math.min(1, dt * 5);
        P.raiz.position.set(P.x, altura(P.x, P.z), P.z); P.raiz.rotation.y = P.ang;
        if (dCam < 90) P.mixer.update(dt);
        P.raiz.visible = dCam < 260;
      } else if (P.tipo === 'medico') {
        const dx = jogador.x - P.x, dz = jogador.z - P.z, d = Math.hypot(dx, dz);
        const conversa = med.falando > 0 || d < 4;
        med.falando = Math.max(0, med.falando - dt);
        P.tocar(med.falando > 0 ? 'Conversar' : 'Idle');
        // vira para você quando você chega perto
        const alvo = conversa ? Math.atan2(dx, dz) : P.angBase;
        let da = alvo - P.raiz.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); P.raiz.rotation.y += da * Math.min(1, dt * 3);
        if (dCam < 90) P.mixer.update(dt);
      } else if (dCam < 30) P.mixer.update(dt); // dormindo: só respira de perto
    }
  }
  return { atualizar, medico: med, pessoas };
}
