// As pessoas do acampamento: todas com a roupa de soldado (o soldado Rocketbox "Military_Male_03", MIT, o mesmo
// do jogo guardado). O modelo é carregado uma vez só e copiado com o esqueleto para cada pessoa.
// - andando: vão e voltam pelos caminhos da praça e das ruas (o movimento Walk do próprio modelo); param e
//   esperam quando você está bem na frente;
// - dormindo: deitadas nas camas das barracas (o movimento "Sleeping" do Mesh2Motion, CC0);
// - o médico: fica em pé na barraca da enfermaria; quando você chega perto, vira para você e fala com as mãos
//   ("Idle_Talking" do Mesh2Motion, CC0).
// Longe da câmera, os movimentos param de ser calculados (para não pesar).
// Desde 28/12/2026:
// - quem leva tiro entra em combate com você: levanta (se estava dormindo), vem atrás de você e atira com a pistola
//   (os movimentos "Pistol_Aim_Neutral" e "Pistol_Shoot" da UAL 1). É 40% mais fraco que você: 60 de vida e o tiro
//   dele tira 40% menos (5 em vez de 8);
// - você não atravessa as pessoas: quem você esbarra cai de costas ("Hit_Knockback" da UAL 2), fica no chão e se
//   levanta ("LayToIdle" da UAL 2); você também toma um pouco de dano;
// - o aparelho de choque derruba a pessoa do mesmo jeito, por mais tempo, tremendo e com faíscas.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three-extras.min.js';
import { criarModeloPistola } from './arma.js';

const VIDA = 60;                  // 40% menos que os 100 de vida do jogador
const DANO_TIRO = 8 * 0.6;        // o tiro das pessoas: 40% menos que o tiro normal (8)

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
      for (const j of js) if (['Dormir', 'Conversar', 'Continencia', 'Levantar', 'Empurrado', 'PistolaMirar', 'PistolaTiro', 'Morte'].includes(j.name)) clips[j.name] = THREE.AnimationClip.parse(j);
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

// a roupa azul dos guardas da praia (o mesmo soldado, com a farda, o capacete e o equipamento pintados de azul)
const AZUL = { corpo: 0x6f8fd6, capacete: 0x4a62a8, equipamento: 0x5d6f96 };
const azuis = new Map();
function pintarAzul(corpo) {
  corpo.traverse((o) => {
    if (!o.isMesh || !o.material || !AZUL[o.material.name]) return;
    if (!azuis.has(o.material)) { const m = o.material.clone(); m.color.setHex(AZUL[o.material.name]); azuis.set(o.material, m); }
    o.material = azuis.get(o.material);
  });
}

function novaPessoa(B) {
  const corpo = clonar(B.cena);
  corpo.scale.setScalar(B.esc); corpo.position.y = B.chaoY;
  const suporte = new THREE.Group(); suporte.add(corpo); suporte.rotation.y = Math.PI; // o modelo olha para -z; aqui a frente é +z
  const pivo = new THREE.Group(); pivo.add(suporte);
  const raiz = new THREE.Group(); raiz.add(pivo);
  const mixer = new THREE.AnimationMixer(corpo), acoes = {};
  let atual = null;
  // uma vez só: o movimento para no último quadro (cair, levantar, morrer, o tiro)
  const UMA_VEZ = /^(Levantar|Empurrado|Morte|PistolaTiro)$/;
  function tocar(nome, mistura = 0.3, deNovo = false) {
    const clip = B.clips[nome]; if (!clip || (atual === nome && !deNovo)) return;
    const a = acoes[nome] || (acoes[nome] = mixer.clipAction(clip));
    if (UMA_VEZ.test(nome)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    a.reset().play();
    if (atual === nome) return;
    if (atual && acoes[atual]) acoes[atual].crossFadeTo(a, mistura, false);
    atual = nome;
  }
  const osso = (n) => corpo.getObjectByName('mixamorig' + n);
  // a caixa invisível que a bala acerta (o corpo animado não serve para a bala)
  const alvo = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.8, 0.5), new THREE.MeshBasicMaterial({ visible: false }));
  alvo.position.y = 0.9; raiz.add(alvo);
  return { raiz, pivo, corpo, mixer, tocar, osso, alvo, get atual() { return atual; } };
}

/**
 * Põe as pessoas: camas (lugar e ângulo de cada cama, com a altura do colchão), caminhos (listas de pontos, cada
 * pessoa anda pelo seu) e o médico (lugar e ângulo). Devolve { atualizar, medico }.
 */
export function criarGente(cena, { camas = [], caminhos = [], medico = null, contadores = [], guardas = [], aoAlertar = () => {}, solidos = [], altura, acertaveis = null, atirarNoJogador = () => {}, aoEmpurrar = () => {}, paredes = [], noNavio = null }) {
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
      cena.add(p.raiz); pessoas.push({ ...p, tipo: 'dorme', x: c.x, z: c.z, cama: { x: c.x, z: c.z, ang: c.ang, giro, pivoPos: p.pivo.position.clone() } });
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
      cena.add(p.raiz); pessoas.push({ ...p, tipo: 'medico', fala: med, x: medico.x, z: medico.z, angBase: medico.ang, casa: { x: medico.x, z: medico.z } });
    }
    // as pessoas paradas que contam segredos (como o médico: viram para você e conversam)
    for (const c of contadores) {
      const p = novaPessoa(B);
      p.tocar('Idle', 0);
      p.raiz.position.set(c.x, altura(c.x, c.z), c.z); p.raiz.rotation.y = c.ang;
      cena.add(p.raiz); pessoas.push({ ...p, tipo: 'medico', fala: c.fala, x: c.x, z: c.z, angBase: c.ang, casa: { x: c.x, z: c.z } });
    }
    // os guardas da praia (roupa azul): ficam no meio da praia olhando em volta; se veem você na praia, todos do
    // acampamento vêm atrás de você. Agachado e fora da vista deles, você fica escondido.
    for (const g of guardas) {
      const p = novaPessoa(B); pintarAzul(p.corpo);
      p.tocar('Idle', 0); p.mixer.update(Math.random() * 2);
      p.raiz.position.set(g.x, altura(g.x, g.z), g.z); p.raiz.rotation.y = g.ang;
      cena.add(p.raiz); pessoas.push({ ...p, tipo: 'guarda', x: g.x, z: g.z, angBase: g.ang, casa: { x: g.x, z: g.z }, acamp: g.acamp, navio: g.navio, dentroNavio: !!g.dentro, fase: Math.random() * 6, tVer: Math.random() * 0.3, perdido: 0 });
      if (g.navio != null) p.raiz.visible = false; // (o guarda do navio aparece quando o navio carrega)
    }
    for (const P of pessoas) {
      P.vida = VIDA; P.estado = 'normal'; P.tipoInicial = P.tipo; P.dx = 0; P.dz = 0;
      P.alvo.userData.pessoa = P;
      if (P.tipo === 'dorme') { P.alvo.scale.set(1, 0.3, 3.6); P.alvo.position.y = 0.55; } // deitada na cama
      if (acertaveis) acertaveis.push(P.alvo);
    }
    med.pronto = true;
  }).catch(() => {});

  // ---- a pistola das pessoas em combate (uma para cada, criada na hora)
  const raio = new THREE.Raycaster();
  function pistolaDe(P) {
    if (!P.arma) { P.arma = criarModeloPistola(); P.arma.g.scale.setScalar(1.2); cena.add(P.arma.g); }
    return P.arma;
  }
  const matRastro = new THREE.LineBasicMaterial({ color: 0xffe8a0, transparent: true, opacity: 0.8 });
  const rastros = [];
  // faíscas do choque (pontinhos azuis em volta da pessoa)
  const faiscas = [];
  const matFaisca = new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 1 });

  // levou tiro: entra em combate (dormindo, levanta antes); sem vida, cai
  function acertar(hit, fator = 1) {
    const P = hit.object.userData.pessoa;
    if (!P || P.estado === 'morto') return null;
    const cabeca = hit.point.y - P.raiz.position.y > 1.5;
    P.vida -= 20 * fator * (cabeca ? 2 : 1);
    if (P.vida <= 0) {
      P.vida = 0; P.estado = 'morto'; P.tocar('Morte', 0.15);
      P.alvo.removeFromParent(); if (acertaveis) { const i = acertaveis.indexOf(P.alvo); if (i >= 0) acertaveis.splice(i, 1); }
      if (P.arma) P.arma.g.visible = false;
      return { texto: 'Derrubado!' };
    }
    entrarEmCombate(P);
    if (P.tipo === 'guarda') alertar(P); // os outros guardas do acampamento ouvem e vêm também
    return { texto: cabeca ? 'Na cabeça!' : 'Acertou' };
  }
  function entrarEmCombate(P) {
    if (P.estado === 'combate' || P.estado === 'morto') return;
    if (P.estado === 'caido') { P.depois = 'combate'; return; }
    if (P.tipo === 'dorme') { levantarDaCama(P); P.depois = 'combate'; return; }
    P.estado = 'combate'; P.espera = 0.8 + Math.random() * 0.6;
  }
  // um guarda viu você (ou levou tiro): todos do mesmo acampamento entram em combate
  function alertar(P0) {
    let novo = false;
    for (const P of pessoas) if (P.tipo === 'guarda' && P.acamp === P0.acamp && P.estado !== 'morto') { if (P.estado !== 'combate') novo = true; P.perdido = 0; entrarEmCombate(P); }
    if (novo) aoAlertar();
  }
  // dá para ver de A até B? (as dunas e o relevo no meio, e as paredes, tapam a vista)
  const VER = new THREE.Raycaster();
  // a altura do chão de uma pessoa: a dos guardas do porão de um navio é o chão do porão
  const altP = (P, x, z) => (P.chaoY != null ? P.chaoY : altura(x, z));
  function linhaLivre(ax, ay, az, bx, by, bz, semChao = false) {
    if (!semChao) for (let k = 1; k < 10; k++) { const t = k / 10, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (altura(x, z) > ay + (by - ay) * t - 0.05) return false; }
    const d = Math.hypot(bx - ax, by - ay, bz - az);
    VER.set(OLHO.set(ax, ay, az), PARA.set(bx - ax, by - ay, bz - az).normalize()); VER.far = d - 0.6;
    return paredes.length === 0 || VER.intersectObjects(paredes, false).length === 0;
  }
  // quem dormia sai da cama: fica em pé do lado dela e se levanta
  function levantarDaCama(P) {
    const a = P.raiz.rotation.y;
    P.x = P.raiz.position.x + Math.cos(a) * 1.0; P.z = P.raiz.position.z - Math.sin(a) * 1.0;
    P.tipo = 'solto'; P.pivo.position.set(0, 0, 0); P.pivo.rotation.set(0, 0, 0);
    P.alvo.scale.set(1, 1, 1); P.alvo.position.y = 0.9;
    P.raiz.position.set(P.x, altP(P, P.x, P.z), P.z);
    P.estado = 'caido'; P.tCaido = 1.6; P.levantou = true; P.tocar('Levantar', 0.1);
  }
  // cair de costas (empurrão ou choque); depois de um tempo, levanta
  function derrubar(P, dirX, dirZ, tempo, choque = false) {
    if (P.estado === 'morto' || P.estado === 'caido') return false;
    if (P.tipo === 'dorme') return false;
    if (P.tipo === 'anda' || P.tipo === 'medico') { P.voltar = P.tipo; P.tipo = 'solto'; }
    P.depois = P.estado === 'combate' ? 'combate' : 'normal';
    P.estado = 'caido'; P.tCaido = tempo; P.levantou = false; P.choque = choque ? tempo - 1.6 : 0;
    P.ang = Math.atan2(-dirX, -dirZ); P.raiz.rotation.y = P.ang; // de frente para quem empurrou, cai de costas
    P.empurrao = { x: dirX * 2.8, z: dirZ * 2.8, t: 0.45 };
    P.tocar('Empurrado', 0.08, true);
    if (P.arma) P.arma.g.visible = false;
    return true;
  }
  // o aparelho de choque: derruba a pessoa mais perto na frente de você (até o alcance dos dardos)
  function chocar(origem, frente, alcance = 4.5) {
    let melhor = null, dm = alcance;
    for (const P of pessoas) {
      if (P.estado === 'morto' || P.estado === 'caido' || P.tipo === 'dorme') continue;
      const dx = P.raiz.position.x - origem.x, dz = P.raiz.position.z - origem.z, d = Math.hypot(dx, dz);
      if (d < dm && (dx * frente.x + dz * frente.z) / (d || 1) > 0.3) { dm = d; melhor = P; }
    }
    if (!melhor) return null;
    const dx = melhor.raiz.position.x - origem.x, dz = melhor.raiz.position.z - origem.z, d = Math.hypot(dx, dz) || 1;
    derrubar(melhor, dx / d, dz / d, 5.5, true);
    return melhor;
  }
  function raioDe(a, b, cor = matFaisca) {
    const pts = [a.clone()];
    for (let k = 1; k < 6; k++) pts.push(a.clone().lerp(b, k / 6).add(new THREE.Vector3((Math.random() - 0.5) * 0.18, (Math.random() - 0.5) * 0.18, (Math.random() - 0.5) * 0.18)));
    pts.push(b.clone());
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cor.clone()); cena.add(l);
    faiscas.push({ l, t: 0.12 });
  }
  function reiniciar() {
    for (const P of pessoas) {
      if (P.alvo.parent !== P.raiz) { P.raiz.add(P.alvo); if (acertaveis && !acertaveis.includes(P.alvo)) acertaveis.push(P.alvo); }
      if (P.arma) P.arma.g.visible = false;
      P.vida = VIDA; P.estado = 'normal'; P.depois = null; P.dx = 0; P.dz = 0; P.empurrao = null;
      if (P.tipoInicial === 'dorme') {
        P.tipo = 'dorme'; P.raiz.position.set(P.cama.x, altura(P.cama.x, P.cama.z), P.cama.z); P.raiz.rotation.y = P.cama.ang;
        P.pivo.position.copy(P.cama.pivoPos); P.pivo.rotation.y = P.cama.giro; P.alvo.scale.set(1, 0.3, 3.6); P.alvo.position.y = 0.55;
        P.tocar('Dormir', 0.1);
      } else if (P.tipoInicial === 'guarda') {
        P.tipo = 'guarda'; P.x = P.casa.x; P.z = P.casa.z; P.perdido = 0; P.raiz.position.set(P.x, altP(P, P.x, P.z), P.z); P.raiz.rotation.y = P.angBase; P.tocar('Idle');
      } else if (P.tipoInicial === 'medico') {
        P.tipo = 'medico'; P.x = P.casa.x; P.z = P.casa.z; P.raiz.position.set(P.x, altura(P.x, P.z), P.z); P.raiz.rotation.y = P.angBase; P.tocar('Idle');
      } else { P.tipo = 'anda'; P.tocar('Walk'); }
    }
  }

  // ponto do caminho no comprimento s
  function noCaminho(P, s) {
    const pts = P.cam.pts; let k = 0;
    while (k < P.L.length - 1 && s > P.L[k]) { s -= P.L[k]; k++; }
    const a = pts[k], b = pts[(k + 1) % pts.length], t = Math.min(1, s / (P.L[k] || 1));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ang: Math.atan2(b.x - a.x, b.z - a.z) };
  }
  const longe = (P, cam) => Math.hypot(P.x - cam.x, P.z - cam.z);
  const OLHO = new THREE.Vector3(), MAO = new THREE.Vector3(), PARA = new THREE.Vector3();
  const naAreia = (x, z) => { const h = altura(x, z); return h > 0.2 && h < 7.5; };
  // até onde cada guarda anda: os da praia, só na areia; os do convés, só em cima do navio; os do porão, só lá dentro (as paredes seguram)
  const naoSaiDoNavio = (x, z) => (noNavio ? noNavio(x, z) : true);
  const filtroGuarda = (P) => (P.navio == null ? naAreia : P.chaoY != null ? undefined : naoSaiDoNavio);
  // ---- as pessoas não atravessam as coisas (28/12/2026): as mesmas caixas de batida do jogador. Cada pessoa guarda
  // a lista das caixas perto dela (refeita quando ela anda 3 m, a cada meio segundo ou quando a lista muda).
  const RAIO = 0.3;
  function caixasPerto(P, x, z) {
    const c = P.caixas, agora = performance.now();
    if (!c || Math.hypot(x - c.x, z - c.z) > 3 || agora - c.t > 500 || c.n !== solidos.length) {
      P.caixas = { x, z, t: agora, n: solidos.length, l: solidos.filter((b) => b.max.x > x - 6 && b.min.x < x + 6 && b.max.z > z - 6 && b.min.z < z + 6) };
    }
    return P.caixas.l;
  }
  // tira a pessoa de dentro das caixas; devolve a direção em que ela foi empurrada (ou null)
  function soltar(P, pos) {
    const y = altP(P, pos.x, pos.z); let bateu = null;
    for (const b of caixasPerto(P, pos.x, pos.z)) {
      if (b.max.y <= y + 0.4 || b.min.y >= y + 1.7) continue; // degrau baixo ou coisa acima da cabeça
      const cx = Math.max(b.min.x, Math.min(pos.x, b.max.x)), cz = Math.max(b.min.z, Math.min(pos.z, b.max.z));
      let dx = pos.x - cx, dz = pos.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= RAIO * RAIO) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); dx /= d; dz /= d; pos.x += dx * (RAIO - d); pos.z += dz * (RAIO - d); bateu = { x: dx, z: dz }; }
      else {
        const op = [pos.x - b.min.x, b.max.x - pos.x, pos.z - b.min.z, b.max.z - pos.z]; let k = 0; for (let j = 1; j < 4; j++) if (op[j] < op[k]) k = j;
        if (k === 0) { pos.x = b.min.x - RAIO; bateu = { x: -1, z: 0 }; } else if (k === 1) { pos.x = b.max.x + RAIO; bateu = { x: 1, z: 0 }; }
        else if (k === 2) { pos.z = b.min.z - RAIO; bateu = { x: 0, z: -1 }; } else { pos.z = b.max.z + RAIO; bateu = { x: 0, z: 1 }; }
      }
    }
    return bateu;
  }
  // anda na direção (dx, dz) normalizada, v metros. Se bater numa coisa, contorna: anda um tempo ao longo dela (para
  // o lado que mais leva ao destino) e depois tenta de novo o caminho direto
  const PASSO = { x: 0, z: 0 };
  function andar(P, dx, dz, v, podeIr = () => true) {
    const r = P.raiz.position;
    let ux = dx, uz = dz;
    if (P.contorno && P.contorno.t > 0) {
      P.contorno.t -= 1 / 60; // (mais ou menos um quadro)
      ux = P.contorno.x * 0.85 + dx * 0.15; uz = P.contorno.z * 0.85 + dz * 0.15; const n = Math.hypot(ux, uz) || 1; ux /= n; uz /= n;
    }
    PASSO.x = r.x + ux * v; PASSO.z = r.z + uz * v;
    if (!podeIr(PASSO.x, PASSO.z)) return false;
    const b = soltar(P, PASSO);
    if (b && !(P.contorno && P.contorno.t > 0)) {
      let tx = -b.z, tz = b.x;
      const lado = tx * dx + tz * dz;
      if (Math.abs(lado) < 0.15) { P.ladoContorno = P.ladoContorno || (Math.random() < 0.5 ? 1 : -1); tx *= P.ladoContorno; tz *= P.ladoContorno; }
      else if (lado < 0) { tx = -tx; tz = -tz; }
      P.contorno = { x: tx, z: tz, t: 1.3, vel: v };
    }
    if (!podeIr(PASSO.x, PASSO.z)) return false;
    r.x = PASSO.x; r.z = PASSO.z; r.y = altP(P, r.x, r.z);
    return true;
  }
  function atualizar(dt, { jogador, camera, velJogador = 0, jogadorVivo = true, jogadorNaPraia = false, jogadorAgachado = false, jogadorDentro = null }) {
    // quem pode ver você: dentro do porão de um navio, só os guardas desse porão; fora, só os de fora
    const podeVer = (P) => (jogadorDentro === null ? P.chaoY == null : P.chaoY != null && P.navio === jogadorDentro);
    for (let i = rastros.length - 1; i >= 0; i--) { const r = rastros[i]; r.t -= dt; r.l.material.opacity = Math.max(0, r.t / 0.08); if (r.t <= 0) { cena.remove(r.l); r.l.geometry.dispose(); rastros.splice(i, 1); } }
    for (let i = faiscas.length - 1; i >= 0; i--) { const r = faiscas[i]; r.t -= dt; if (r.t <= 0) { cena.remove(r.l); r.l.geometry.dispose(); faiscas.splice(i, 1); } }
    for (const P of pessoas) {
      let dCam = longe(P, camera.position);
      // os guardas do porão só existem na tela com você no porão deles; com você num porão, os de fora não aparecem
      // (o casco e o teto escondem). Quem não aparece também não move o esqueleto, que é o que mais pesa
      const escondido = P.navio != null && (P.chaoY != null ? jogadorDentro !== P.navio : jogadorDentro !== null);
      if (escondido) dCam = 1e9;
      P.raiz.visible = dCam < 140; // de longe a pessoa não é desenhada (cada uma tem esqueleto e pesa)
      if (escondido && P.estado !== 'combate') continue; // (parado no lugar, sem pensar, até você chegar)
      // ---- esbarrou em você: cai de costas (e você toma um pouco de dano)
      if (P.estado !== 'morto' && P.estado !== 'caido' && P.tipo !== 'dorme' && jogadorVivo) {
        const px = P.raiz.position.x, pz = P.raiz.position.z, dx = px - jogador.x, dz = pz - jogador.z, d = Math.hypot(dx, dz);
        if (d < 0.62 && Math.abs(jogador.y - P.raiz.position.y) < 1.2 && velJogador > 0.6 && !(P.tEmpurrao > 0)) {
          derrubar(P, dx / (d || 1), dz / (d || 1), 2.6); P.tEmpurrao = 1.5;
          aoEmpurrar(P, velJogador);
        }
      }
      if (P.tEmpurrao > 0) P.tEmpurrao -= dt;
      if (P.estado === 'morto') { if (dCam < 60) P.mixer.update(dt); continue; }
      if (P.estado === 'caido') {
        P.tCaido -= dt;
        if (P.empurrao && P.empurrao.t > 0) { // escorrega para trás enquanto cai
          const k = Math.min(dt, P.empurrao.t); P.empurrao.t -= dt;
          P.raiz.position.x += P.empurrao.x * k; P.raiz.position.z += P.empurrao.z * k;
          soltar(P, P.raiz.position); // cai encostada na parede, não dentro dela
          P.raiz.position.y = altP(P, P.raiz.position.x, P.raiz.position.z);
        }
        if (P.choque > 0) { // o choque: o corpo treme e solta faíscas
          P.choque -= dt;
          P.corpo.position.x = (Math.random() - 0.5) * 0.04 / P.corpo.scale.x;
          if (Math.random() < dt * 14) {
            const c = (P.osso('Spine2') || P.osso('Hips')).getWorldPosition(OLHO);
            raioDe(c, c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, Math.random() * 0.5, (Math.random() - 0.5) * 0.9)));
          }
        } else P.corpo.position.x = 0;
        if (!P.levantou && P.tCaido < 1.55) { P.levantou = true; P.tocar('Levantar', 0.15); }
        if (P.tCaido <= 0) {
          P.x = P.raiz.position.x; P.z = P.raiz.position.z; P.ang = P.raiz.rotation.y;
          if (P.depois === 'combate') { P.estado = 'combate'; P.espera = 0.6; }
          else if (P.voltar) {  // volta para o que fazia (o médico para a barraca, quem andava para o caminho)
            P.estado = 'normal'; P.tipo = P.voltar; P.voltar = null;
            if (P.tipo === 'anda') { const q = noCaminho(P, P.s); P.dx = P.x - q.x; P.dz = P.z - q.z; }
            if (P.tipo === 'medico') { P.raiz.position.set(P.casa.x, altura(P.casa.x, P.casa.z), P.casa.z); }
          } else if (P.tipo === 'guarda') { P.estado = 'volta'; } // o guarda volta para o lugar dele
          else { P.estado = 'normal'; P.tocar('Idle'); }
          P.depois = null;
        }
        if (dCam < 70) P.mixer.update(dt);
        continue;
      }
      if (P.estado === 'combate') {
        const px = P.raiz.position.x, pz = P.raiz.position.z, dx = jogador.x - px, dz = jogador.z - pz, d = Math.hypot(dx, dz);
        const alvoAng = Math.atan2(dx, dz);
        let da = alvoAng - P.raiz.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); P.raiz.rotation.y += da * Math.min(1, dt * 6);
        if (P.tipo === 'guarda') {
          // o guarda perde você: se você sai da praia, ou se fica agachado onde ele não vê, por uns segundos
          P.tVer -= dt;
          if (P.tVer <= 0) { P.tVer = 0.3; P.vendo = podeVer(P) && linhaLivre(px, P.raiz.position.y + 1.6, pz, jogador.x, jogador.y + (jogadorAgachado ? 0.8 : 1.4), jogador.z, P.chaoY != null); }
          const some = (!jogadorNaPraia && jogadorDentro === null) || !podeVer(P) || (jogadorAgachado && (!P.vendo || d > 30));
          P.perdido = some ? P.perdido + dt : 0;
          // você entrou no porão de um navio (ou saiu dele): os guardas do outro lado desistem na hora e não atiram mais
          if (P.perdido > 4 || !jogadorVivo || !podeVer(P)) { P.estado = 'volta'; P.perdido = 0; if (P.arma) P.arma.g.visible = false; continue; }
        }
        if (!jogadorVivo || d > 120) { // você morreu ou foi longe: desiste
          if (P.tipo === 'guarda') { P.estado = 'volta'; P.perdido = 0; if (P.arma) P.arma.g.visible = false; continue; }
          P.estado = 'normal'; if (P.arma) P.arma.g.visible = false;
          if (P.tipoInicial === 'anda') { P.tipo = 'anda'; const q = noCaminho(P, P.s); P.dx = px - q.x; P.dz = pz - q.z; }
          else { P.tipo = 'solto'; P.tocar('Idle'); }
          continue;
        }
        const alcanceTiro = P.tipo === 'guarda' ? (P.vendo === false ? 8 : 30) : 13; // (os guardas atiram de mais longe, quando veem você)
        if (d > alcanceTiro) { // longe: corre até você
          P.tocar('Run'); const v = 3.6 * dt;
          if (!andar(P, dx / d, dz / d, v, P.tipo === 'guarda' ? filtroGuarda(P) : undefined)) P.tocar('PistolaMirar', 0.2); // os guardas não saem da areia (os dos navios, do navio)
          if (P.arma) P.arma.g.visible = false;
        } else {
          if (!(P.tTiro > 0)) P.tocar('PistolaMirar', 0.2);
          P.espera -= dt;
          const arma = pistolaDe(P); arma.g.visible = true;
          // a pistola na mão direita, apontando para você
          P.osso('RightHand').getWorldPosition(MAO);
          PARA.set(jogador.x, jogador.y + 1.3, jogador.z);
          arma.g.position.copy(MAO); arma.g.lookAt(PARA);
          if (P.espera <= 0) {
            P.espera = 1.3 + Math.random() * 0.9;
            P.tocar('PistolaTiro', 0.05, true); P.tTiro = 0.4;
            // o tiro sai da boca do cano; uma parede no meio segura a bala
            const boca = arma.boca.getWorldPosition(new THREE.Vector3());
            const dir = PARA.clone().sub(boca), dist = dir.length(); dir.normalize();
            raio.set(boca, dir); raio.far = dist;
            let parede = paredes.length ? raio.intersectObjects(paredes, false)[0] : null;
            if (!parede && P.tipo === 'guarda' && !P.vendo) parede = { point: PARA.clone().lerp(boca, 0.3) }; // a duna no meio segura a bala
            const chance = Math.max(0.15, 0.8 - d * 0.04);
            const acertou = !parede && Math.random() < chance;
            const fim = parede ? parede.point : acertou ? PARA : PARA.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.5), (Math.random() - 0.5) * 1.5));
            const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([boca, fim]), matRastro.clone()); cena.add(l); rastros.push({ l, t: 0.08 });
            atirarNoJogador(acertou ? DANO_TIRO : 0, boca);
          }
          if (P.tTiro > 0) P.tTiro -= dt;
        }
        if (dCam < 70) P.mixer.update(dt);
        continue;
      }
      if (P.tipo === 'guarda') {
        const px = P.raiz.position.x, pz = P.raiz.position.z;
        if (P.estado === 'volta') { // volta andando para o lugar dele
          const dx = P.casa.x - px, dz = P.casa.z - pz, d = Math.hypot(dx, dz);
          if (d < 0.4) { P.estado = 'normal'; P.tocar('Idle'); }
          else {
            P.tocar('Walk'); const v = Math.min(d, 1.4 * dt);
            andar(P, dx / d, dz / d, v);
            let da = Math.atan2(dx, dz) - P.raiz.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); P.raiz.rotation.y += da * Math.min(1, dt * 5);
          }
        } else {
          // ronda (pedido do dono, 30/12/2026: "os guardas não se movimentam"): anda devagar entre o lugar dele e um
          // ponto a uns 8 m, para um pouco em cada ponta olhando em volta, e volta
          if (!P.ronda) {
            const fx = P.rondaDir ? P.rondaDir.x : Math.cos(P.angBase), fz = P.rondaDir ? P.rondaDir.z : -Math.sin(P.angBase), L = P.rondaDist || 8;
            P.ronda = { x: P.casa.x + fx * L, z: P.casa.z + fz * L, ida: Math.random() < 0.5, pausa: Math.random() * 4 };
          }
          const R = P.ronda;
          if (R.pausa > 0) { // parado, olhando devagar para um lado e para o outro
            R.pausa -= dt; P.tocar('Idle');
            P.fase += dt * 0.35;
            const alvo = P.angBase + Math.sin(P.fase) * 0.7;
            let da = alvo - P.raiz.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); P.raiz.rotation.y += da * Math.min(1, dt * 2);
          } else {
            const tx = R.ida ? R.x : P.casa.x, tz = R.ida ? R.z : P.casa.z, dx = tx - px, dz = tz - pz, d = Math.hypot(dx, dz);
            if (d < 0.4) { R.ida = !R.ida; R.pausa = 3 + Math.random() * 4; P.tocar('Idle'); }
            else {
              P.tocar('Walk');
              if (!andar(P, dx / d, dz / d, Math.min(d, 1.3 * dt), filtroGuarda(P))) { R.ida = !R.ida; R.pausa = 2; }
              let da = Math.atan2(dx, dz) - P.raiz.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); P.raiz.rotation.y += da * Math.min(1, dt * 5);
            }
          }
        }
        P.x = P.raiz.position.x; P.z = P.raiz.position.z;
        // vigia: você na praia, perto e à vista. Em pé, ele vê de longe (75 m) para todo lado; agachado, só bem
        // perto (9 m) e se você estiver na frente dele
        P.tVer -= dt;
        if (jogadorVivo && (jogadorNaPraia || jogadorDentro !== null) && podeVer(P) && P.tVer <= 0) {
          P.tVer = 0.25;
          const dx = jogador.x - px, dz = jogador.z - pz, d = Math.hypot(dx, dz);
          const frente = (dx * Math.sin(P.raiz.rotation.y) + dz * Math.cos(P.raiz.rotation.y)) / (d || 1);
          const alcance = jogadorAgachado ? 9 : 75;
          if (d < alcance && (!jogadorAgachado || frente > 0.25 || d < 3) && linhaLivre(px, P.raiz.position.y + 1.6, pz, jogador.x, jogador.y + (jogadorAgachado ? 0.8 : 1.4), jogador.z, P.chaoY != null)) alertar(P);
        }
        if (dCam < 60) P.mixer.update(dt);
        continue;
      }
      if (P.tipo === 'solto') { if (dCam < 60) P.mixer.update(dt); continue; } // levantou e ficou parado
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
        // depois de cair fora do caminho, volta para ele aos poucos
        const k = Math.min(1, dt * 0.8); P.dx -= P.dx * k; P.dz -= P.dz * k;
        P.x = q.x + P.dx; P.z = q.z + P.dz;
        // uma coisa no caminho (um carro, um baú, destroços): contorna pelo lado e depois volta para o caminho
        PASSO.x = P.x; PASSO.z = P.z;
        const bt = soltar(P, PASSO);
        if (bt) { P.ladoContorno = P.ladoContorno || 1; PASSO.x += -bt.z * P.ladoContorno * 0.05; PASSO.z += bt.x * P.ladoContorno * 0.05; soltar(P, PASSO); P.dx = PASSO.x - q.x; P.dz = PASSO.z - q.z; P.x = PASSO.x; P.z = PASSO.z; }
        const alvo = q.ang + (P.sentido < 0 ? Math.PI : 0);
        let da = alvo - P.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); P.ang += da * Math.min(1, dt * 5);
        P.raiz.position.set(P.x, altura(P.x, P.z), P.z); P.raiz.rotation.y = P.ang;
        if (dCam < 60) P.mixer.update(dt);
        P.raiz.visible = dCam < 140; // de longe não (cada pessoa tem esqueleto e pesa)
      } else if (P.tipo === 'medico') {
        const dx = jogador.x - P.x, dz = jogador.z - P.z, d = Math.hypot(dx, dz);
        const conversa = P.fala.falando > 0 || d < 4;
        P.fala.falando = Math.max(0, P.fala.falando - dt);
        P.tocar(P.fala.falando > 0 ? 'Conversar' : 'Idle');
        // vira para você quando você chega perto
        const alvo = conversa ? Math.atan2(dx, dz) : P.angBase;
        let da = alvo - P.raiz.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); P.raiz.rotation.y += da * Math.min(1, dt * 3);
        if (dCam < 60) P.mixer.update(dt);
      } else if (dCam < 30) P.mixer.update(dt); // dormindo: só respira de perto
    }
  }
  // (para o jogo salvo) deixa a pessoa caída, como quem foi derrubado
  function derrubar(P) {
    if (!P || P.estado === 'morto') return;
    P.vida = 0; P.estado = 'morto'; P.tocar('Morte', 0); P.mixer.update(5);
    P.alvo.removeFromParent(); if (acertaveis) { const i = acertaveis.indexOf(P.alvo); if (i >= 0) acertaveis.splice(i, 1); }
    if (P.arma) P.arma.g.visible = false;
  }
  return { atualizar, medico: med, pessoas, acertar, chocar, raioDe, reiniciar, entrarEmCombate, derrubar };
}
