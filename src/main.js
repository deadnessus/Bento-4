// ERMO: mundo de teste de um RPG em 3D (terceira e primeira pessoa).
// Controles: teclado + mouse, controle de PS4/PS5/Xbox (Gamepad API) e toque.
// Three.js fica guardado em vendor/ (nada de fora). Gráficos em graficos.js, mundo em mundo.js, texturas em texturas.js.
import * as THREE from 'three';
import { criarGraficos, NIVEIS } from './graficos.js';
import { criarMundo, solidos, malhasSolidas, lugaresCaixas } from './mundo.js';

const $ = (id) => document.getElementById(id);

// Aviso anônimo para a medição do queres.games (fora do site não faz nada).
function evento(nome, dados) { try { if (window.QG && window.QG.evento) window.QG.evento(nome, dados); } catch (e) { /* nunca atrapalha */ } }

// ---------------------------------------------------------------- Ajustes da física
const FIS = {
  gravidade: -22,
  puloVel: 7.2,
  andar: 4.2,
  correr: 7.5,
  agachado: 2.0,
  mirando: 2.4,
  acelChao: 14,      // quão rápido chega na velocidade (no chão)
  acelAr: 2.5,       // controle no ar
  raio: 0.35,        // largura do corpo
  altura: 1.8,
  alturaAgachado: 1.15,
  degrau: 0.4,       // sobe sozinho em coisas até esta altura
  tempoCoiote: 0.12, // ainda pode pular logo depois de sair da beirada
  folegoMax: 100,
  gastoCorrer: 22,
  gastoPulo: 12,
  recupera: 18,
};

// ---------------------------------------------------------------- Cena e gráficos
const canvas = $('campo');
const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 1500);
const gfx = criarGraficos(canvas, cena, camera);
const mundo = criarMundo(cena);
const interativos = [];    // caixas, placas
const mat = (cor, rough = 0.9, metal = 0) => new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: metal });

// ---------------------------------------------------------------- Coisas para interagir
const ITENS = ['Garrafa de água', 'Lata de feijão', 'Parafusos', 'Pilha', 'Fita adesiva', 'Bússola velha', 'Maçã', 'Corda'];
const mochila = {};

function caixaDeItens(x, z, rot, y = 0) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.55, 0.6), mat(0x3e5a6b, 0.5, 0.4));
  base.position.y = 0.275; base.castShadow = base.receiveShadow = true; g.add(base);
  const dobra = new THREE.Group(); dobra.position.set(0, 0.55, -0.3); g.add(dobra);
  const tampa = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.62), mat(0x2f4654, 0.5, 0.4));
  tampa.position.set(0, 0.04, 0.3); tampa.castShadow = true; dobra.add(tampa);
  const faixa = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.02), mat(0xffb547, 0.4));
  faixa.position.set(0, 0.4, 0.305); g.add(faixa);
  g.position.set(x, y, z); g.rotation.y = rot;
  cena.add(g); malhasSolidas.push(base);
  solidos.push({ min: new THREE.Vector3(x - 0.5, y, z - 0.5), max: new THREE.Vector3(x + 0.5, y + 0.6, z + 0.5) });
  interativos.push({
    tipo: 'caixa', pos: new THREE.Vector3(x, y + 0.4, z), aberta: false, dobra, abrir: 0,
    texto: () => 'Abrir caixa',
    agir(it) {
      if (it.aberta) return;
      it.aberta = true;
      const n = 1 + Math.floor(Math.random() * 2), achou = [];
      for (let k = 0; k < n; k++) { const nome = ITENS[Math.floor(Math.random() * ITENS.length)]; mochila[nome] = (mochila[nome] || 0) + 1; achou.push(nome); }
      mensagem('Você pegou: ' + achou.join(', '));
      som('abrir');
    },
  });
}
for (const l of lugaresCaixas) caixaDeItens(l.x, l.z, l.rot, l.y || 0);
const totalCaixas = lugaresCaixas.length;

// ---------------------------------------------------------------- Personagem
// Macacão de trabalho verde-oliva, cinto e alça de couro, botas e mochila com saco de dormir.
function criarPersonagem() {
  const raiz = new THREE.Group();
  const corpo = new THREE.Group(); raiz.add(corpo);
  const roupa = mat(0x59603f, 0.95), pele = mat(0xd9a882, 0.6), couro = mat(0x5a3b24, 0.6), bota = mat(0x2b2119, 0.8);
  const cabelo = mat(0x2a1d14, 0.8), bolsa = mat(0x6e5e44, 0.95), metal = mat(0x8a8478, 0.4, 0.8), saco = mat(0x7a4a36, 0.95);
  const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 6, 12);
  const parte = (geo, m, x, y, z, pai = corpo) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; pai.add(o); return o; };

  // tronco: peito, barriga e quadril
  const tronco = parte(cap(0.17, 0.26), roupa, 0, 1.3, 0); tronco.scale.set(1.25, 1, 0.78);
  parte(cap(0.15, 0.08), roupa, 0, 1.0, 0).scale.set(1.2, 1, 0.8);
  parte(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 16), couro, 0, 1.04, 0).scale.set(1.07, 1, 0.82); // cinto
  parte(new THREE.BoxGeometry(0.07, 0.06, 0.02), metal, 0, 1.04, 0.16);                           // fivela
  const alca = parte(new THREE.BoxGeometry(0.06, 0.62, 0.32), couro, 0, 1.3, 0); alca.rotation.z = 0.62; alca.scale.z = 1;
  parte(new THREE.BoxGeometry(0.1, 0.08, 0.05), couro, 0.15, 1.02, 0.12);                          // bolsinha no cinto
  parte(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), roupa, 0, 1.53, 0);                      // gola
  // mochila com saco de dormir
  parte(new THREE.BoxGeometry(0.32, 0.38, 0.16), bolsa, 0, 1.3, -0.2);
  const sc = parte(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 12), saco, 0, 1.53, -0.2); sc.rotation.z = Math.PI / 2;
  // cabeça
  const cabeca = new THREE.Group(); cabeca.position.set(0, 1.6, 0); corpo.add(cabeca);
  parte(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 10), pele, 0, -0.02, 0, cabeca);              // pescoço
  const rosto = parte(new THREE.SphereGeometry(0.11, 20, 16), pele, 0, 0.1, 0.01, cabeca); rosto.scale.set(0.92, 1.12, 1);
  parte(new THREE.SphereGeometry(0.03, 8, 6), pele, 0, 0.09, 0.115, cabeca);                        // nariz
  const cab = parte(new THREE.SphereGeometry(0.118, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), cabelo, 0, 0.13, -0.008, cabeca); cab.scale.set(0.95, 1.05, 1.05);
  for (const lx of [-0.04, 0.04]) parte(new THREE.SphereGeometry(0.012, 6, 4), mat(0x1a1410, 0.3), lx, 0.12, 0.1, cabeca);
  // braços e pernas com cotovelo e joelho
  const membro = (x, y, r1, l1, r2, l2, m1, m2, extremidade) => {
    const ombro = new THREE.Group(); ombro.position.set(x, y, 0); corpo.add(ombro);
    parte(cap(r1, l1), m1, 0, -l1 / 2 - r1 * 0.5, 0, ombro);
    const junta = new THREE.Group(); junta.position.set(0, -l1 - r1, 0); ombro.add(junta);
    parte(cap(r2, l2), m2, 0, -l2 / 2 - r2 * 0.5, 0, junta);
    extremidade(junta, -l2 - r2 * 1.5);
    return { ombro, junta };
  };
  const mao = (j, y) => parte(new THREE.SphereGeometry(0.045, 10, 8), couro, 0, y + 0.02, 0, j).scale.set(1, 1.3, 0.8); // luvas
  const pe = (j, y) => { parte(new THREE.BoxGeometry(0.12, 0.1, 0.24), bota, 0, y + 0.08, 0.04, j); parte(cap(0.065, 0.1), bota, 0, y + 0.17, 0, j); };
  const bE = membro(-0.25, 1.45, 0.06, 0.2, 0.05, 0.18, roupa, roupa, mao);
  const bD = membro(0.25, 1.45, 0.06, 0.2, 0.05, 0.18, roupa, roupa, mao);
  const pE = membro(-0.1, 0.98, 0.085, 0.3, 0.07, 0.3, roupa, roupa, pe);
  const pD = membro(0.1, 0.98, 0.085, 0.3, 0.07, 0.3, roupa, roupa, pe);
  // lanterna no peito
  const lanterna = new THREE.SpotLight(0xfff2cc, 0, 35, 0.45, 0.5, 1.2);
  lanterna.position.set(0.1, 1.38, 0.16);
  const alvoLuz = new THREE.Object3D(); alvoLuz.position.set(0.1, 1.1, 5); corpo.add(alvoLuz); lanterna.target = alvoLuz;
  corpo.add(lanterna);
  const lampada = parte(new THREE.CylinderGeometry(0.03, 0.035, 0.07, 10), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0x000000 }), 0.1, 1.38, 0.15);
  lampada.rotation.x = Math.PI / 2;
  return { raiz, corpo, tronco, cabeca, bracoE: bE.ombro, bracoD: bD.ombro, cotoveloE: bE.junta, cotoveloD: bD.junta, pernaE: pE.ombro, pernaD: pD.ombro, joelhoE: pE.junta, joelhoD: pD.junta, lanterna, lampada };
}
const boneco = criarPersonagem();
cena.add(boneco.raiz);

// ---------------------------------------------------------------- Estado do jogador
const jog = {
  pos: new THREE.Vector3(0, 0, 10),
  vel: new THREE.Vector3(),
  noChao: true, tempoFora: 0,
  agachado: false, alturaAtual: FIS.altura,
  correndo: false, mirando: false,
  folego: FIS.folegoMax, descanso: 0,
  vida: 100,
  angCorpo: Math.PI, passo: 0,
  lanterna: false,
  pularPedido: 0,
  maiorQueda: 0,
};
const cam = { yaw: 0, pitch: -0.12, primeira: false, dist: 3.2, zoom: 0 };
const opcoes = { inverter: false, sens: 1 };

// ---------------------------------------------------------------- Entrada (teclado, mouse, controle, toque)
const teclas = new Set();
const ent = { mx: 0, mz: 0, olharX: 0, olharY: 0, correr: false, mirar: false, atirar: false };
let ultimoDispositivo = 'teclado'; // 'teclado' | 'xbox' | 'ps' | 'toque'
let estado = 'inicio';

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  ultimoDispositivo = 'teclado';
  teclas.add(e.code);
  if (estado === 'jogando') {
    if (e.code === 'Space') { jog.pularPedido = 0.15; e.preventDefault(); }
    if (e.code === 'KeyE') agir();
    if (e.code === 'KeyC' || e.code === 'ControlLeft') alternarAgachar();
    if (e.code === 'KeyV') trocarCamera();
    if (e.code === 'KeyF') alternarLanterna();
    if (e.code === 'Tab' || e.code === 'KeyI') { e.preventDefault(); abrirMochila(); }
    if (e.code === 'Escape' && !document.pointerLockElement) pausar();
  } else if (estado === 'mochila' && (e.code === 'Tab' || e.code === 'KeyI' || e.code === 'Escape')) { e.preventDefault(); fecharMochila(); }
  else if (estado === 'pausa' && e.code === 'Escape') continuar();
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());

// Mouse (trava o ponteiro no jogo)
canvas.addEventListener('mousedown', (e) => {
  if (estado !== 'jogando' || ultimoDispositivo === 'toque') return;
  if (!document.pointerLockElement) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) jogarBola();
  if (e.button === 2) ent.mirarMouse = true;
});
addEventListener('mouseup', (e) => { if (e.button === 2) ent.mirarMouse = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || estado !== 'jogando') return;
  ultimoDispositivo = 'teclado';
  const k = 0.0022 * opcoes.sens * (jog.mirando ? 0.55 : 1);
  cam.yaw -= e.movementX * k;
  cam.pitch -= e.movementY * k * (opcoes.inverter ? -1 : 1);
});
document.addEventListener('pointerlockchange', () => {
  // Esc solta o mouse: aí o jogo pausa
  if (!document.pointerLockElement && estado === 'jogando' && ultimoDispositivo === 'teclado') pausar();
});

// Controle (Gamepad API, mapeamento "standard": funciona com PS4, PS5 e Xbox)
const BOT = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, SELECT: 8, START: 9, L3: 10, R3: 11, CIMA: 12, BAIXO: 13, ESQ: 14, DIR: 15 };
let botoesAntes = [];
let nomeControle = '';
addEventListener('gamepadconnected', (e) => { nomeControle = e.gamepad.id; mensagem('Controle conectado!'); });
addEventListener('gamepaddisconnected', () => { nomeControle = ''; if (estado === 'jogando') pausar(); });

function zonaMorta(v, z = 0.15) { const a = Math.abs(v); if (a < z) return 0; return Math.sign(v) * ((a - z) / (1 - z)); }
function tipoControle(id) { return /054c|playstation|dualsense|dualshock|wireless controller/i.test(id) ? 'ps' : 'xbox'; }

function lerControle(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const p of pads) if (p && p.connected) { gp = p; break; }
  if (!gp) return false;
  const b = gp.buttons.map((x) => x.pressed || x.value > 0.5);
  const apertou = (i) => b[i] && !botoesAntes[i];
  const lx = zonaMorta(gp.axes[0] || 0), ly = zonaMorta(gp.axes[1] || 0);
  const rx = zonaMorta(gp.axes[2] || 0, 0.12), ry = zonaMorta(gp.axes[3] || 0, 0.12);
  const algo = b.some(Boolean) || lx || ly || rx || ry;
  if (algo) { ultimoDispositivo = tipoControle(gp.id); nomeControle = gp.id; }

  if (estado === 'jogando') {
    if (ultimoDispositivo !== 'teclado' && ultimoDispositivo !== 'toque') {
      ent.mx = lx; ent.mz = ly;
      // curva de resposta: precisão no meio, rápido na ponta
      const curva = (v) => Math.sign(v) * v * v;
      const vel = 3.2 * opcoes.sens * (jog.mirando ? 0.5 : 1);
      cam.yaw -= curva(rx) * vel * dt;
      cam.pitch -= curva(ry) * vel * 0.7 * dt * (opcoes.inverter ? -1 : 1);
      ent.correrPad = b[BOT.LB];
      ent.mirarPad = b[BOT.LT];
    }
    if (apertou(BOT.A)) jog.pularPedido = 0.15;
    if (apertou(BOT.X)) agir();
    if (apertou(BOT.L3)) alternarAgachar();
    if (apertou(BOT.R3)) trocarCamera();
    if (apertou(BOT.RT) || apertou(BOT.RB)) jogarBola();
    if (apertou(BOT.CIMA)) alternarLanterna();
    if (apertou(BOT.Y)) abrirMochila();
    if (apertou(BOT.START) || apertou(BOT.SELECT)) pausar();
  } else {
    // Menus com o controle: A/✕ confirma, B/○ volta, setas trocam de botão
    if (apertou(BOT.A)) clicarFoco();
    if (apertou(BOT.BAIXO) || apertou(BOT.DIR) || (ly > 0.6 && !ent.navegou)) moverFoco(1);
    if (apertou(BOT.CIMA) || apertou(BOT.ESQ) || (ly < -0.6 && !ent.navegou)) moverFoco(-1);
    ent.navegou = Math.abs(ly) > 0.6;
    if (apertou(BOT.B) || apertou(BOT.Y) || apertou(BOT.START)) {
      if (estado === 'pausa' && !apertou(BOT.Y)) continuar();
      else if (estado === 'mochila') fecharMochila();
    }
  }
  botoesAntes = b;
  return true;
}

// Foco dos menus para o controle
let focoIdx = 0;
function botoesVisiveis() { return [...document.querySelectorAll('.tela:not([hidden]) button')]; }
function marcarFoco() { const bs = botoesVisiveis(); bs.forEach((x, i) => x.classList.toggle('foco', i === focoIdx)); }
function moverFoco(d) { const bs = botoesVisiveis(); if (!bs.length) return; focoIdx = (focoIdx + d + bs.length) % bs.length; marcarFoco(); }
function clicarFoco() { const bs = botoesVisiveis(); if (bs[focoIdx]) bs[focoIdx].click(); }

// Toque
const ehToque = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const toque = { idMover: null, idOlhar: null, cx: 0, cy: 0, ox: 0, oy: 0, correr: false };
if (ehToque) {
  const area = $('toque-mover'), pino = $('toque-pino');
  area.addEventListener('pointerdown', (e) => {
    ultimoDispositivo = 'toque'; toque.idMover = e.pointerId;
    const r = area.getBoundingClientRect(); toque.cx = r.left + r.width / 2; toque.cy = r.top + r.height / 2;
    area.setPointerCapture(e.pointerId); moverPino(e);
  });
  const moverPino = (e) => {
    if (e.pointerId !== toque.idMover) return;
    let dx = e.clientX - toque.cx, dy = e.clientY - toque.cy; const d = Math.hypot(dx, dy), max = 55;
    if (d > max) { dx *= max / d; dy *= max / d; }
    pino.style.transform = `translate(${dx}px, ${dy}px)`;
    ent.mx = dx / max; ent.mz = dy / max;
  };
  area.addEventListener('pointermove', moverPino);
  const soltar = (e) => { if (e.pointerId !== toque.idMover) return; toque.idMover = null; ent.mx = ent.mz = 0; pino.style.transform = ''; };
  area.addEventListener('pointerup', soltar); area.addEventListener('pointercancel', soltar);
  // arrastar no resto da tela gira a câmera
  canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; ultimoDispositivo = 'toque'; toque.idOlhar = e.pointerId; toque.ox = e.clientX; toque.oy = e.clientY; });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== toque.idOlhar) return;
    const k = 0.005 * opcoes.sens;
    cam.yaw -= (e.clientX - toque.ox) * k; cam.pitch -= (e.clientY - toque.oy) * k * (opcoes.inverter ? -1 : 1);
    toque.ox = e.clientX; toque.oy = e.clientY;
  });
  const soltarOlhar = (e) => { if (e.pointerId === toque.idOlhar) toque.idOlhar = null; };
  canvas.addEventListener('pointerup', soltarOlhar); canvas.addEventListener('pointercancel', soltarOlhar);
  const tb = (id, fn) => $(id).addEventListener('pointerdown', (e) => { e.preventDefault(); ultimoDispositivo = 'toque'; fn(); });
  tb('btn-toque-pular', () => { jog.pularPedido = 0.15; });
  tb('btn-toque-agir', agir);
  tb('btn-toque-correr', () => { toque.correr = !toque.correr; $('btn-toque-correr').classList.toggle('ativo', toque.correr); });
  tb('btn-toque-agachar', alternarAgachar);
  tb('btn-toque-jogar-bola', jogarBola);
  tb('btn-toque-camera', trocarCamera);
  tb('btn-toque-mochila', abrirMochila);
  document.body.classList.add('toque');
}

function lerTeclado() {
  if (ultimoDispositivo !== 'teclado') return;
  ent.mx = (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0);
  ent.mz = (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0) - (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0);
}

// ---------------------------------------------------------------- Ações
function alternarAgachar() {
  if (jog.agachado) { if (!cabeTeto(FIS.altura)) { mensagem('Sem espaço para levantar.'); return; } }
  jog.agachado = !jog.agachado;
}
function trocarCamera() { cam.primeira = !cam.primeira; }
function alternarLanterna() { jog.lanterna = !jog.lanterna; boneco.lanterna.intensity = jog.lanterna ? 60 : 0; boneco.lampada.material.emissive.set(jog.lanterna ? 0xfff2cc : 0x000000); boneco.lampada.material.emissiveIntensity = 4; som('clique'); }

let maisPerto = null;
function procurarInterativo() {
  maisPerto = null; let melhor = 2.4;
  const olhar = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  const olho = jog.pos.clone(); olho.y += jog.alturaAtual * 0.6;
  for (const it of interativos) {
    if (it.aberta) continue;
    const d = it.pos.clone().sub(olho);
    const dist = d.length();
    if (dist > melhor) continue;
    const dh = new THREE.Vector3(d.x, 0, d.z).normalize();
    if (dh.dot(olhar) < 0.35 && dist > 1) continue;
    melhor = dist; maisPerto = it;
  }
}
function agir() { if (maisPerto) maisPerto.agir(maisPerto); }

// Bolas (física de quique)
const bolas = [];
const geoBola = new THREE.SphereGeometry(0.12, 12, 8);
const corBolas = [0xff6b4a, 0x4ad0ff, 0xffd23f, 0x7dff6b];
function jogarBola() {
  if (estado !== 'jogando') return;
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const m = new THREE.Mesh(geoBola, mat(corBolas[bolas.length % 4], 0.4));
  m.castShadow = true;
  const ini = jog.pos.clone(); ini.y += jog.alturaAtual * 0.8;
  const lado = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(cam.primeira ? 0.15 : 0.3);
  ini.add(lado).addScaledVector(dir, 0.5);
  m.position.copy(ini); cena.add(m);
  const forca = jog.mirando ? 22 : 15;
  bolas.push({ m, v: dir.multiplyScalar(forca).add(new THREE.Vector3(0, 2, 0)).add(jog.vel.clone().multiplyScalar(0.5)), vida: 20 });
  if (bolas.length > 40) { const b = bolas.shift(); cena.remove(b.m); b.m.material.dispose(); }
  boneco.bracoD.userData.arremesso = 0.3;
  som('jogar');
}
function atualizarBolas(dt) {
  const r = 0.12;
  for (let i = bolas.length - 1; i >= 0; i--) {
    const b = bolas[i];
    b.vida -= dt;
    if (b.vida <= 0) { cena.remove(b.m); b.m.material.dispose(); bolas.splice(i, 1); continue; }
    b.v.y += FIS.gravidade * dt;
    const p = b.m.position;
    p.addScaledVector(b.v, dt);
    if (p.y < r) { p.y = r; if (b.v.y < 0) { if (b.v.y < -2) som('quique', Math.min(1, -b.v.y / 12)); b.v.y *= -0.55; b.v.x *= 0.85; b.v.z *= 0.85; } }
    for (const s of solidos) {
      if (p.x < s.min.x - r || p.x > s.max.x + r || p.y < s.min.y - r || p.y > s.max.y + r || p.z < s.min.z - r || p.z > s.max.z + r) continue;
      // empurra para fora pelo lado mais perto e quica
      const pens = [p.x - (s.min.x - r), (s.max.x + r) - p.x, p.y - (s.min.y - r), (s.max.y + r) - p.y, p.z - (s.min.z - r), (s.max.z + r) - p.z];
      let k = 0; for (let j = 1; j < 6; j++) if (pens[j] < pens[k]) k = j;
      const eixo = ['x', 'x', 'y', 'y', 'z', 'z'][k], sinal = k % 2 === 0 ? -1 : 1;
      p[eixo] += sinal * pens[k];
      if (b.v[eixo] * sinal < 0) { if (Math.abs(b.v[eixo]) > 2) som('quique', Math.min(1, Math.abs(b.v[eixo]) / 12)); b.v[eixo] *= -0.5; }
      if (eixo === 'y') { b.v.x *= 0.9; b.v.z *= 0.9; }
    }
    b.m.rotation.x += b.v.z * dt * 4; b.m.rotation.z -= b.v.x * dt * 4;
  }
}

// ---------------------------------------------------------------- Física do jogador
function sobrepoeXZ(p, s, r) {
  const cx = Math.max(s.min.x, Math.min(p.x, s.max.x));
  const cz = Math.max(s.min.z, Math.min(p.z, s.max.z));
  const dx = p.x - cx, dz = p.z - cz;
  return dx * dx + dz * dz < r * r;
}
function cabeTeto(altura) {
  for (const s of solidos) if (sobrepoeXZ(jog.pos, s, FIS.raio * 0.95) && s.min.y > jog.pos.y + 0.05 && s.min.y < jog.pos.y + altura) return false;
  return true;
}

function fisica(dt) {
  // direção pedida, relativa à câmera
  let mx = ent.mx, mz = ent.mz;
  const mag = Math.min(1, Math.hypot(mx, mz));
  if (mag > 0) { const n = Math.hypot(mx, mz); mx /= n; mz /= n; }
  const sin = Math.sin(cam.yaw), cos = Math.cos(cam.yaw);
  const dirX = mx * cos + mz * sin, dirZ = -mx * sin + mz * cos;

  jog.mirando = !!(ent.mirarMouse || ent.mirarPad);
  const querCorrer = (teclas.has('ShiftLeft') || teclas.has('ShiftRight') || ent.correrPad || toque.correr) && mag > 0.3 && !jog.mirando;
  if (querCorrer && jog.agachado && cabeTeto(FIS.altura)) jog.agachado = false; // correr levanta
  jog.correndo = querCorrer && jog.folego > 0 && !jog.agachado && mz < 0.3;

  let vmax = jog.agachado ? FIS.agachado : jog.mirando ? FIS.mirando : jog.correndo ? FIS.correr : FIS.andar;
  vmax *= mag; // analógico meio apertado = anda devagar

  const acel = jog.noChao ? FIS.acelChao : FIS.acelAr;
  const t = 1 - Math.exp(-acel * dt);
  jog.vel.x += (dirX * vmax - jog.vel.x) * t;
  jog.vel.z += (dirZ * vmax - jog.vel.z) * t;

  // fôlego
  if (jog.correndo && jog.noChao) { jog.folego -= FIS.gastoCorrer * dt; jog.descanso = 1; if (jog.folego <= 0) { jog.folego = 0; jog.descanso = 1.5; } }
  else { jog.descanso -= dt; if (jog.descanso <= 0) jog.folego = Math.min(FIS.folegoMax, jog.folego + FIS.recupera * dt); }

  // pulo (com "tempo de coiote" e pedido guardado por um instante)
  jog.pularPedido -= dt;
  if (jog.noChao) jog.tempoFora = 0; else jog.tempoFora += dt;
  if (jog.pularPedido > 0 && jog.tempoFora < FIS.tempoCoiote) {
    if (jog.agachado) { if (cabeTeto(FIS.altura)) jog.agachado = false; }
    else if (jog.folego >= 4) {
      jog.vel.y = FIS.puloVel * (jog.folego < FIS.gastoPulo ? 0.75 : 1);
      jog.folego = Math.max(0, jog.folego - FIS.gastoPulo); jog.descanso = 0.8;
      jog.noChao = false; jog.tempoFora = 1; jog.pularPedido = 0;
      som('pulo');
    }
  }

  jog.vel.y += FIS.gravidade * dt;
  if (jog.vel.y < -40) jog.vel.y = -40;

  // altura do corpo (agachar suave)
  const alvoAlt = jog.agachado ? FIS.alturaAgachado : FIS.altura;
  jog.alturaAtual += (alvoAlt - jog.alturaAtual) * (1 - Math.exp(-12 * dt));

  // move em passos pequenos para não atravessar coisas finas
  const passos = Math.ceil(Math.hypot(jog.vel.x, jog.vel.y, jog.vel.z) * dt / 0.1) || 1;
  const h = dt / passos;
  for (let i = 0; i < passos; i++) {
    jog.pos.x += jog.vel.x * h; jog.pos.z += jog.vel.z * h;
    colisaoLateral();
    jog.pos.y += jog.vel.y * h;
    colisaoVertical();
  }
  if (jog.noChao) {
    if (jog.maiorQueda > 13) { const dano = Math.round((jog.maiorQueda - 13) * 6); jog.vida = Math.max(0, jog.vida - dano); mensagem('Ai! Caiu de muito alto.'); som('dor'); }
    jog.maiorQueda = 0;
  } else if (jog.vel.y < 0) jog.maiorQueda = Math.max(jog.maiorQueda, -jog.vel.y);

  // não sai do mundo
  const lim = 250; jog.pos.x = Math.max(-lim, Math.min(lim, jog.pos.x)); jog.pos.z = Math.max(-lim, Math.min(lim, jog.pos.z));
  // vida volta devagar
  if (jog.vida < 100) jog.vida = Math.min(100, jog.vida + 2 * dt);
}

function colisaoLateral() {
  const r = FIS.raio, p = jog.pos;
  for (const s of solidos) {
    // ignora o que está abaixo dos pés (ou é degrau baixo) e o que está acima da cabeça
    if (s.max.y <= p.y + FIS.degrau && jog.noChao) continue;
    if (s.max.y <= p.y + 0.02) continue;
    if (s.min.y >= p.y + jog.alturaAtual) continue;
    const cx = Math.max(s.min.x, Math.min(p.x, s.max.x));
    const cz = Math.max(s.min.z, Math.min(p.z, s.max.z));
    let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2), emp = r - d; dx /= d; dz /= d;
      p.x += dx * emp; p.z += dz * emp;
      const vn = jog.vel.x * dx + jog.vel.z * dz; // tira só a parte da velocidade que vai contra a parede (desliza nela)
      if (vn < 0) { jog.vel.x -= vn * dx; jog.vel.z -= vn * dz; }
    } else {
      // centro dentro da caixa: sai pelo lado mais perto
      const op = [p.x - s.min.x, s.max.x - p.x, p.z - s.min.z, s.max.z - p.z];
      let k = 0; for (let j = 1; j < 4; j++) if (op[j] < op[k]) k = j;
      if (k === 0) p.x = s.min.x - r; else if (k === 1) p.x = s.max.x + r; else if (k === 2) p.z = s.min.z - r; else p.z = s.max.z + r;
    }
  }
}

function colisaoVertical() {
  const p = jog.pos, r = FIS.raio * 0.9;
  let chaoY = 0, tetoY = Infinity;
  for (const s of solidos) {
    if (!sobrepoeXZ(p, s, r)) continue;
    if (s.max.y <= p.y + FIS.degrau + 0.01 && s.max.y > chaoY) chaoY = s.max.y;
    else if (s.min.y >= p.y + 0.1 && s.min.y < tetoY) tetoY = s.min.y;
  }
  // bateu a cabeça
  if (p.y + jog.alturaAtual > tetoY && jog.vel.y > 0) { p.y = tetoY - jog.alturaAtual; jog.vel.y = 0; }
  const estavaNoChao = jog.noChao;
  if (p.y <= chaoY) {
    p.y = chaoY; if (jog.vel.y < 0) jog.vel.y = 0; jog.noChao = true;
  } else if (estavaNoChao && jog.vel.y <= 0 && p.y - chaoY < FIS.degrau) {
    p.y = chaoY; jog.vel.y = 0; jog.noChao = true; // desce degrau sem "voar"
  } else jog.noChao = false;
}

// ---------------------------------------------------------------- Câmera
const raycaster = new THREE.Raycaster();
function atualizarCamera(dt) {
  cam.pitch = Math.max(-1.35, Math.min(1.35, cam.pitch));
  cam.zoom += ((jog.mirando ? 1 : 0) - cam.zoom) * (1 - Math.exp(-10 * dt));
  const fovAlvo = (cam.primeira ? 75 : 70) - cam.zoom * (cam.primeira ? 25 : 18) + (jog.correndo ? 6 : 0);
  camera.fov += (fovAlvo - camera.fov) * (1 - Math.exp(-8 * dt)); camera.updateProjectionMatrix();

  const olhoY = jog.pos.y + jog.alturaAtual - 0.15;
  const frente = new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
  if (cam.primeira) {
    // balanço da cabeça ao andar
    const v = Math.hypot(jog.vel.x, jog.vel.z);
    const bal = jog.noChao ? Math.sin(jog.passo * 2) * 0.04 * Math.min(1, v / 4) : 0;
    camera.position.set(jog.pos.x - Math.sin(cam.yaw) * 0.12, olhoY + bal, jog.pos.z - Math.cos(cam.yaw) * 0.12);
    camera.lookAt(camera.position.clone().add(frente));
    boneco.raiz.visible = false;
  } else {
    boneco.raiz.visible = true;
    // câmera atrás do ombro direito; ao mirar chega mais perto
    const pivo = new THREE.Vector3(jog.pos.x, olhoY - 0.05, jog.pos.z);
    const direita = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    const ombro = 0.55 + cam.zoom * 0.1;
    const dist = cam.dist - cam.zoom * 1.9;
    const base = pivo.clone().addScaledVector(direita, ombro);
    let alvo = base.clone().addScaledVector(frente, -dist);
    // não deixa a câmera entrar nas paredes
    const dir = alvo.clone().sub(pivo); const len = dir.length(); dir.normalize();
    raycaster.set(pivo, dir); raycaster.far = len + 0.2;
    const hit = raycaster.intersectObjects(malhasSolidas, false)[0];
    if (hit) alvo = pivo.clone().addScaledVector(dir, Math.max(0.3, hit.distance - 0.25));
    if (alvo.y < 0.2) alvo.y = 0.2;
    camera.position.copy(alvo);
    camera.lookAt(alvo.clone().add(frente));
  }
  // sol segue o jogador (sombras sempre por perto)
  gfx.seguir(jog.pos);
}

// ---------------------------------------------------------------- Animação do boneco
function animarBoneco(dt) {
  const b = boneco, v = Math.hypot(jog.vel.x, jog.vel.z);
  b.raiz.position.copy(jog.pos);
  // vira para onde anda; mirando (ou em primeira pessoa), vira para a câmera
  let alvo = b.raiz.rotation.y;
  if (jog.mirando || cam.primeira) alvo = cam.yaw + Math.PI;
  else if (v > 0.3) alvo = Math.atan2(jog.vel.x, jog.vel.z);
  let d = alvo - jog.angCorpo; d = Math.atan2(Math.sin(d), Math.cos(d));
  jog.angCorpo += d * (1 - Math.exp(-12 * dt));
  b.raiz.rotation.y = jog.angCorpo;

  jog.passo += v * dt * (jog.correndo ? 1.5 : 2.2);
  const amp = Math.min(1, v / 4) * (jog.correndo ? 0.95 : 0.6);
  const s = Math.sin(jog.passo * 2), c = Math.cos(jog.passo * 2);
  if (jog.noChao) {
    b.pernaE.rotation.x = s * amp; b.pernaD.rotation.x = -s * amp;
    // joelho dobra quando a perna volta para trás e levanta
    b.joelhoE.rotation.x = Math.max(0, -c) * amp * 1.4 + Math.max(0, s) * amp * 0.3;
    b.joelhoD.rotation.x = Math.max(0, c) * amp * 1.4 + Math.max(0, -s) * amp * 0.3;
    b.bracoE.rotation.x = -s * amp * 0.8; b.bracoD.rotation.x = s * amp * 0.8;
    b.cotoveloE.rotation.x = -0.25 - amp * 0.6; b.cotoveloD.rotation.x = -0.25 - amp * 0.6;
    b.corpo.position.x = 0;
  } else {
    b.pernaE.rotation.x = -0.6; b.joelhoE.rotation.x = 1.1; b.pernaD.rotation.x = 0.25; b.joelhoD.rotation.x = 0.5;
    b.bracoE.rotation.x = -0.7; b.bracoD.rotation.x = -0.7; b.cotoveloE.rotation.x = -0.6; b.cotoveloD.rotation.x = -0.6;
  }
  b.bracoE.rotation.z = -0.08; b.bracoD.rotation.z = 0.08; // braços um pouco abertos
  // arremesso / mira
  const arr = b.bracoD.userData.arremesso || 0;
  if (arr > 0) { b.bracoD.userData.arremesso = arr - dt; b.bracoD.rotation.x = -2.6 + (0.3 - arr) * 6; b.cotoveloD.rotation.x = -0.2; }
  else if (jog.mirando) { b.bracoD.rotation.x = -Math.PI / 2 - cam.pitch; b.cotoveloD.rotation.x = 0; }
  // agachado: abaixa o quadril, dobra joelhos e inclina o tronco
  const ag = (FIS.altura - jog.alturaAtual) / (FIS.altura - FIS.alturaAgachado);
  b.corpo.position.y = -ag * 0.42 + (jog.noChao ? Math.abs(c) * amp * 0.04 : 0);
  b.corpo.rotation.x = ag * 0.3 + (jog.correndo ? 0.18 : 0);
  if (ag > 0.05 && jog.noChao) {
    b.pernaE.rotation.x += -1.1 * ag; b.pernaD.rotation.x += -1.1 * ag;
    b.joelhoE.rotation.x += 1.9 * ag; b.joelhoD.rotation.x += 1.9 * ag;
  }
  b.cabeca.rotation.x = -cam.pitch * 0.5;
  // respiração parado
  b.tronco.scale.y = 1 + Math.sin(performance.now() / 600) * 0.01;
}

// ---------------------------------------------------------------- HUD
const pontos = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
const faixa = $('bussola-faixa');
function montarBussola() {
  faixa.innerHTML = '';
  for (let i = 0; i < 8; i++) { const sp = document.createElement('span'); sp.textContent = pontos[i]; sp.dataset.ang = i * 45; if (i % 2) sp.className = 'peq'; faixa.appendChild(sp); }
  for (const it of interativos) if (it.tipo === 'caixa') { const sp = document.createElement('span'); sp.className = 'alvo'; sp.textContent = '◆'; sp.itRef = it; faixa.appendChild(sp); }
}
function atualizarHUD() {
  const larg = $('bussola').clientWidth;
  const rumo = ((-cam.yaw * 180 / Math.PI) % 360 + 540) % 360; // 0 = norte (-z)
  for (const sp of faixa.children) {
    let ang;
    if (sp.itRef) {
      if (sp.itRef.aberta) { sp.style.display = 'none'; continue; }
      const d = sp.itRef.pos.clone().sub(jog.pos); ang = (Math.atan2(d.x, -d.z) * 180 / Math.PI + 360) % 360;
    } else ang = +sp.dataset.ang;
    let dif = ((ang - rumo + 540) % 360) - 180;
    sp.style.display = Math.abs(dif) > 90 ? 'none' : '';
    sp.style.left = (larg / 2 + dif * (larg / 180)) + 'px';
  }
  $('barra-vida').style.width = jog.vida + '%';
  $('barra-folego').style.width = (jog.folego / FIS.folegoMax * 100) + '%';
  $('mira').classList.toggle('mirando', jog.mirando);
  const aviso = $('aviso-acao');
  if (maisPerto) {
    const tecla = { teclado: '[E]', xbox: '(X)', ps: '(□)', toque: '' }[ultimoDispositivo];
    aviso.textContent = (tecla ? tecla + ' ' : '') + maisPerto.texto(maisPerto);
    aviso.hidden = false;
  } else aviso.hidden = true;
  $('estado-controle').textContent = { teclado: 'Teclado e mouse', xbox: 'Controle (Xbox)', ps: 'Controle (PlayStation)', toque: 'Toque' }[ultimoDispositivo]
    + (jog.agachado ? ' · agachado' : '') + (jog.lanterna ? ' · lanterna' : '');
  $('toque').hidden = !(ehToque && ultimoDispositivo === 'toque');
}
let tMensagem = 0;
function mensagem(txt, ms = 2500) { const m = $('mensagem'); m.textContent = txt; m.hidden = false; clearTimeout(tMensagem); tMensagem = setTimeout(() => { m.hidden = true; }, ms); }

// ---------------------------------------------------------------- Sons (feitos na hora, só depois do primeiro toque)
let audio = null;
function som(tipo, vol = 1) {
  if (!audio) return;
  const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
  o.connect(g); g.connect(audio.destination);
  const cfg = { pulo: [220, 330, 0.12, 'triangle'], abrir: [300, 600, 0.25, 'square'], clique: [900, 900, 0.04, 'square'], jogar: [500, 250, 0.1, 'sine'], quique: [180, 120, 0.06, 'sine'], dor: [200, 90, 0.3, 'sawtooth'], passo: [90, 60, 0.05, 'triangle'] }[tipo];
  o.type = cfg[3]; o.frequency.setValueAtTime(cfg[0], t); o.frequency.exponentialRampToValueAtTime(cfg[1], t + cfg[2]);
  g.gain.setValueAtTime(0.12 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + cfg[2]);
  o.start(t); o.stop(t + cfg[2] + 0.02);
}
let ultimoPasso = 0;
function sonsDePasso() {
  const v = Math.hypot(jog.vel.x, jog.vel.z);
  if (!jog.noChao || v < 0.5) return;
  const k = Math.floor(jog.passo * 2 / Math.PI);
  if (k !== ultimoPasso) { ultimoPasso = k; som('passo', jog.agachado ? 0.3 : jog.correndo ? 1 : 0.6); }
}

// ---------------------------------------------------------------- Telas
function mostrar(qual) {
  for (const t of ['tela-inicio', 'tela-pausa', 'tela-mochila']) $(t).hidden = t !== qual;
  $('hud').hidden = qual === 'tela-inicio';
  focoIdx = 0; if (ultimoDispositivo === 'xbox' || ultimoDispositivo === 'ps') marcarFoco();
}
function comecar() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
  estado = 'jogando'; mostrar(null);
  if (!ehToque && ultimoDispositivo === 'teclado') canvas.requestPointerLock?.();
  evento('partida_iniciada');
}
function pausar() { if (estado !== 'jogando') return; estado = 'pausa'; teclas.clear(); mostrar('tela-pausa'); if (document.pointerLockElement) document.exitPointerLock(); }
function continuar() { if (estado !== 'pausa') return; estado = 'jogando'; mostrar(null); if (!ehToque && ultimoDispositivo === 'teclado') canvas.requestPointerLock?.(); }
function abrirMochila() {
  if (estado !== 'jogando') return;
  estado = 'mochila';
  const ul = $('lista-mochila'); ul.innerHTML = '';
  const nomes = Object.keys(mochila);
  if (!nomes.length) { const li = document.createElement('li'); li.textContent = 'Vazia. Abra caixas para achar coisas.'; ul.appendChild(li); }
  for (const n of nomes) { const li = document.createElement('li'); li.innerHTML = '<span></span><b></b>'; li.firstChild.textContent = n; li.lastChild.textContent = '×' + mochila[n]; ul.appendChild(li); }
  mostrar('tela-mochila'); if (document.pointerLockElement) document.exitPointerLock();
}
function fecharMochila() { if (estado !== 'mochila') return; estado = 'jogando'; mostrar(null); if (!ehToque && ultimoDispositivo === 'teclado') canvas.requestPointerLock?.(); }
function sair() { estado = 'inicio'; mostrar('tela-inicio'); }

$('btn-jogar').onclick = comecar;
$('btn-continuar').onclick = continuar;
$('btn-sair').onclick = sair;
$('btn-pausar').onclick = pausar;
$('btn-fechar-mochila').onclick = fecharMochila;
$('opt-inverter').onchange = (e) => { opcoes.inverter = e.target.checked; };
$('opt-sensibilidade').oninput = (e) => { opcoes.sens = +e.target.value; };
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

// ---------------------------------------------------------------- Laço principal
// nível de gráficos: guardado neste aparelho; no celular começa no baixo
let nivelSalvo = null;
try { nivelSalvo = localStorage.getItem('ermo-graficos'); } catch (e) { /* sem armazenamento */ }
function usarNivel(nome, guardar) {
  const n = gfx.aplicarNivel(nome);
  $('opt-graficos').value = nome;
  if (guardar) try { localStorage.setItem('ermo-graficos', nome); } catch (e) { /* tudo bem */ }
}
usarNivel(NIVEIS[nivelSalvo] ? nivelSalvo : (ehToque ? 'baixo' : 'alto'), false);
$('opt-graficos').onchange = (e) => { usarNivel(e.target.value, true); medida.feito = true; };
addEventListener('resize', () => gfx.ajustar());
// se nos primeiros segundos de jogo ficar lento, baixa um nível sozinho (uma vez por nível)
const medida = { quadros: 0, tempo: 0, feito: !!nivelSalvo };
function conferirDesempenho(dt) {
  if (medida.feito || estado !== 'jogando') return;
  medida.quadros++; medida.tempo += dt;
  if (medida.tempo < 4) return;
  const fps = medida.quadros / medida.tempo;
  medida.quadros = 0; medida.tempo = 0;
  if (fps < 40 && gfx.nivel !== 'baixo') {
    const prox = gfx.nivel === 'alto' ? 'medio' : 'baixo';
    usarNivel(prox, false);
    mensagem('Gráficos ajustados para ' + (prox === 'medio' ? 'médio' : 'baixo') + ' para ficar mais leve. Dá para mudar no menu de pausa.', 4000);
  } else medida.feito = true;
}
montarBussola();

let ultimo = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dtReal = (agora - ultimo) / 1000; const dt = Math.min(0.05, dtReal); ultimo = agora;
  conferirDesempenho(dtReal);

  lerControle(dt);
  if (estado === 'jogando') {
    lerTeclado();
    fisica(dt);
    procurarInterativo();
    sonsDePasso();
  }
  // tampas das caixas abrindo
  for (const it of interativos) if (it.aberta && it.abrir < 1) { it.abrir = Math.min(1, it.abrir + dt * 3); it.dobra.rotation.x = -it.abrir * 1.9; }
  atualizarBolas(estado === 'jogando' ? dt : 0);
  if (estado === 'inicio') { cam.yaw += dt * 0.1; } // tela inicial gira devagar
  animarBoneco(dt);
  atualizarCamera(dt);
  if (estado !== 'inicio') atualizarHUD();
  gfx.moverCeu(camera.position);
  gfx.desenhar(agora / 1000);
}
requestAnimationFrame(quadro);

// para testes automáticos
window.__ermo = { jog, cam, ent, FIS, interativos, mochila };
