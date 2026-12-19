// ERMO: mundo de teste de um RPG em 3D (terceira e primeira pessoa).
// Controles: teclado + mouse, controle de PS4/PS5/Xbox (Gamepad API) e toque.
// Tudo é feito com formas simples do Three.js (guardado em vendor/), sem nada de fora.
import * as THREE from '../vendor/three.module.min.js';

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

// ---------------------------------------------------------------- Cena
const canvas = $('campo');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const cena = new THREE.Scene();
const corCeu = new THREE.Color(0xd9b98a);
cena.background = corCeu;
cena.fog = new THREE.Fog(corCeu, 25, 140);

const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 400);

const luzCeu = new THREE.HemisphereLight(0xffe2b0, 0x7a6a55, 1.7);
cena.add(luzCeu);
const sol = new THREE.DirectionalLight(0xfff0d0, 2.2);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
const S = 30;
Object.assign(sol.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 120 });
sol.shadow.bias = -0.0005;
cena.add(sol, sol.target);

// Chão: textura de terra desenhada na hora (sem arquivos de imagem)
function texturaChao() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#8a7556'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    const v = Math.random();
    g.fillStyle = v < 0.5 ? 'rgba(60,45,30,0.25)' : 'rgba(200,175,130,0.18)';
    const s = 1 + Math.random() * 3; g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  g.strokeStyle = 'rgba(50,38,25,0.35)'; g.lineWidth = 1;
  for (let i = 0; i < 14; i++) { // rachaduras
    g.beginPath(); let x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(120, 120);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const chao = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: texturaChao(), roughness: 1 }));
chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true;
cena.add(chao);

// ---------------------------------------------------------------- Mundo (obstáculos)
// Cada obstáculo é uma caixa alinhada (min/max) para colisão; o desenho pode ser outra forma.
const solidos = [];        // { min: Vector3, max: Vector3 }
const malhasSolidas = [];  // para a câmera não atravessar paredes
const interativos = [];    // caixas, placas, itens no chão
const mat = (cor, rough = 0.9, metal = 0) => new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: metal });

function solido(malha, min, max) {
  malha.castShadow = true; malha.receiveShadow = true;
  cena.add(malha); malhasSolidas.push(malha);
  solidos.push({ min, max });
}
function bloco(x, z, w, h, d, cor, y = 0, rot = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof cor === 'object' ? cor : mat(cor));
  m.position.set(x, y + h / 2, z);
  solido(m, new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2));
  return m;
}

// Gerador de números com semente (o mundo é sempre igual)
let semente = 7;
const rnd = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; };

// Pedras
const matPedra = mat(0x7d7366);
for (let i = 0; i < 40; i++) {
  const x = (rnd() - 0.5) * 200, z = (rnd() - 0.5) * 200;
  if (Math.hypot(x, z) < 38) continue; // o centro fica livre para as construções
  const r = 0.4 + rnd() * 1.4;
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), matPedra);
  m.position.set(x, r * 0.55, z); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); m.scale.y = 0.7;
  const e = r * 0.8;
  solido(m, new THREE.Vector3(x - e, 0, z - e), new THREE.Vector3(x + e, r * 1.1, z + e));
}

// Árvores secas
const matTronco = mat(0x4a3a2a);
for (let i = 0; i < 35; i++) {
  const x = (rnd() - 0.5) * 200, z = (rnd() - 0.5) * 200;
  if (Math.hypot(x, z) < 38) continue;
  const h = 3 + rnd() * 3;
  const grupo = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.25, h, 6), matTronco);
  tronco.position.y = h / 2; tronco.castShadow = true; grupo.add(tronco);
  for (let k = 0; k < 4; k++) {
    const gl = 0.8 + rnd() * 1.3;
    const galho = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, gl, 5), matTronco);
    galho.position.y = h * (0.5 + rnd() * 0.45); galho.rotation.z = (rnd() > 0.5 ? 1 : -1) * (0.6 + rnd() * 0.6);
    galho.rotation.y = rnd() * 6; galho.translateY(gl / 2); galho.castShadow = true; grupo.add(galho);
  }
  grupo.position.set(x, 0, z);
  cena.add(grupo);
  malhasSolidas.push(tronco);
  solidos.push({ min: new THREE.Vector3(x - 0.25, 0, z - 0.25), max: new THREE.Vector3(x + 0.25, h, z + 0.25) });
}

// Ruínas de concreto (paredes quebradas)
const matConcreto = mat(0x9a9286);
function ruina(cx, cz, larg, prof) {
  const alt = 3.2, esp = 0.3;
  for (let i = 0; i < larg; i += 1) { // parede de trás com buracos
    const h = alt * (0.35 + rnd() * 0.65);
    if (rnd() < 0.15) continue;
    bloco(cx - larg / 2 + i + 0.5, cz - prof / 2, 1, h, esp, matConcreto);
  }
  for (let i = 0; i < prof; i += 1) { // laterais
    if (i > 0 && rnd() < 0.25) continue;
    bloco(cx - larg / 2, cz - prof / 2 + i + 0.5, esp, alt * (0.3 + rnd() * 0.7), 1, matConcreto);
    if (rnd() < 0.7) bloco(cx + larg / 2, cz - prof / 2 + i + 0.5, esp, alt * (0.3 + rnd() * 0.7), 1, matConcreto);
  }
}
ruina(-18, -20, 8, 6);
ruina(22, -12, 6, 5);
ruina(-8, 30, 10, 7);

// Barracão de metal com telhado (dá para entrar e subir pelas caixas)
const matMetal = mat(0x6d6a63, 0.6, 0.5);
bloco(10, 14, 6, 3, 0.2, matMetal);          // fundo
bloco(7.1, 16.5, 0.2, 3, 5, matMetal);       // lado esquerdo
bloco(12.9, 16.5, 0.2, 3, 5, matMetal);      // lado direito
bloco(10, 16.5, 6.2, 0.2, 5.2, matMetal, 3); // telhado (dá para ficar em cima)

// Pilhas de caixas para testar pulo e degraus
const matMadeira = mat(0x8b6a3e);
bloco(4, -6, 1.2, 0.4, 1.2, matMadeira);           // degrau baixo (sobe andando)
bloco(5.5, -6, 1.2, 0.9, 1.2, matMadeira);         // precisa pular
bloco(7, -6, 1.2, 1.5, 1.2, matMadeira);           // pular de novo
bloco(8.6, -6, 1.4, 2.1, 1.4, matMadeira);         // topo
bloco(11.2, 16.5, 1.2, 1, 1.2, matMadeira);        // caixa dentro do barracão
// caixas do lado de fora para subir no telhado
bloco(16.4, 17, 1.2, 0.8, 1.2, matMadeira);
bloco(15.2, 17, 1.2, 1.6, 1.2, matMadeira);
bloco(14.0, 17, 1.2, 2.4, 1.2, matMadeira);
// Rampa de escada (degraus de 0.3)
for (let i = 0; i < 8; i++) bloco(-6, -4 - i * 0.8, 2, 0.3 * (i + 1), 0.8, matConcreto);
bloco(-6, -11.5, 2, 2.4, 3, matConcreto);    // plataforma no alto da escada

// Barris
const matBarril = mat(0x5f6b4a, 0.7, 0.3);
for (const [x, z] of [[3, 3], [3.8, 3.4], [-3, 6], [15, -4], [16, -3.3], [-20, -16]]) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 14), matBarril);
  m.position.set(x, 0.55, z);
  solido(m, new THREE.Vector3(x - 0.4, 0, z - 0.4), new THREE.Vector3(x + 0.4, 1.1, z + 0.4));
}

// Torre de vigia com escada de degraus
bloco(-25, 15, 0.3, 6, 0.3, matTronco); bloco(-22, 15, 0.3, 6, 0.3, matTronco);
bloco(-25, 18, 0.3, 6, 0.3, matTronco); bloco(-22, 18, 0.3, 6, 0.3, matTronco);
bloco(-23.5, 16.5, 3.6, 0.25, 3.6, matMadeira, 6);
// escada de madeira até o alto da torre (degraus de 0.38)
for (let i = 0; i < 16; i++) bloco(-21.7 + 0.275 + (15 - i) * 0.55, 16.5, 0.55, 0.38 * (i + 1), 1.2, matMadeira);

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
caixaDeItens(2, -3, 0.3);
caixaDeItens(-17, -21.5, 0);
caixaDeItens(10, 15, 0);
caixaDeItens(-23.5, 16.5, 0.8, 6.25); // em cima da torre
caixaDeItens(10, 16.5, 0.5, 3.2);      // no telhado do barracão
caixaDeItens(-6, -12.2, 1.6, 2.4);     // no alto da escada
caixaDeItens(21, -13, 2.2);
caixaDeItens(-9, 28.5, 0);

// Placa de boas-vindas
{
  const g = new THREE.Group();
  const poste = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), matTronco); poste.position.y = 0.8; g.add(poste);
  const tab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.06), matMadeira); tab.position.y = 1.5; g.add(tab);
  g.traverse((o) => { o.castShadow = true; });
  g.position.set(0, 0, -4); cena.add(g);
  interativos.push({
    tipo: 'placa', pos: new THREE.Vector3(0, 1.3, -4), texto: () => 'Ler placa',
    agir() { mensagem('“Bem-vindo ao Ermo. Por enquanto o mundo é plano. Ache as 8 caixas!”', 4500); },
  });
}

// ---------------------------------------------------------------- Personagem (feito de blocos)
function criarPersonagem() {
  const raiz = new THREE.Group();
  const corpo = new THREE.Group(); raiz.add(corpo);
  const roupa = mat(0x3d5a73, 0.8), pele = mat(0xe0b48a, 0.8), calca = mat(0x463a2c, 0.9), bota = mat(0x2a221a, 0.9), bolsa = mat(0x6b5a3a, 0.9);
  const parte = (geo, m, x, y, z, pai = corpo) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; pai.add(o); return o; };
  const tronco = parte(new THREE.BoxGeometry(0.5, 0.62, 0.28), roupa, 0, 1.18, 0);
  parte(new THREE.BoxGeometry(0.36, 0.42, 0.16), bolsa, 0, 1.2, -0.22); // mochila nas costas
  const cabeca = parte(new THREE.BoxGeometry(0.28, 0.3, 0.28), pele, 0, 1.68, 0);
  parte(new THREE.BoxGeometry(0.3, 0.1, 0.3), mat(0x3a2a1a), 0, 1.86, 0); // cabelo
  const membro = (x, y, w, h, m, pe) => {
    const p = new THREE.Group(); p.position.set(x, y, 0); corpo.add(p);
    parte(new THREE.BoxGeometry(w, h, w), m, 0, -h / 2, 0, p);
    if (pe) parte(new THREE.BoxGeometry(w + 0.02, 0.12, w + 0.12), pe, 0, -h + 0.02, 0.05, p);
    return p;
  };
  const bracoE = membro(-0.33, 1.46, 0.14, 0.6, roupa);
  const bracoD = membro(0.33, 1.46, 0.14, 0.6, roupa);
  parte(new THREE.BoxGeometry(0.12, 0.12, 0.12), pele, 0, -0.62, 0, bracoE);
  parte(new THREE.BoxGeometry(0.12, 0.12, 0.12), pele, 0, -0.62, 0, bracoD);
  const pernaE = membro(-0.13, 0.87, 0.18, 0.8, calca, bota);
  const pernaD = membro(0.13, 0.87, 0.18, 0.8, calca, bota);
  // lanterna no peito
  const lanterna = new THREE.SpotLight(0xfff2cc, 0, 30, 0.45, 0.5, 1.2);
  lanterna.position.set(0.12, 1.4, 0.16); lanterna.castShadow = false;
  const alvoLuz = new THREE.Object3D(); alvoLuz.position.set(0.12, 1.2, 5); corpo.add(alvoLuz); lanterna.target = alvoLuz;
  corpo.add(lanterna);
  const lampada = parte(new THREE.BoxGeometry(0.08, 0.08, 0.04), new THREE.MeshBasicMaterial({ color: 0x222222 }), 0.12, 1.4, 0.15);
  return { raiz, corpo, tronco, cabeca, bracoE, bracoD, pernaE, pernaD, lanterna, lampada };
}
const boneco = criarPersonagem();
cena.add(boneco.raiz);

// ---------------------------------------------------------------- Estado do jogador
const jog = {
  pos: new THREE.Vector3(0, 0, 0),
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
const cam = { yaw: Math.PI, pitch: -0.12, primeira: false, dist: 3.2, zoom: 0 };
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
function alternarLanterna() { jog.lanterna = !jog.lanterna; boneco.lanterna.intensity = jog.lanterna ? 40 : 0; boneco.lampada.material.color.set(jog.lanterna ? 0xfff2cc : 0x222222); som('clique'); }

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
  sol.position.set(jog.pos.x + 30, 50, jog.pos.z + 20); sol.target.position.copy(jog.pos);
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
  const amp = Math.min(1, v / 4) * (jog.correndo ? 0.9 : 0.6);
  const s = Math.sin(jog.passo * 2);
  if (jog.noChao) {
    b.pernaE.rotation.x = s * amp; b.pernaD.rotation.x = -s * amp;
    b.bracoE.rotation.x = -s * amp * 0.8; b.bracoD.rotation.x = s * amp * 0.8;
  } else { b.pernaE.rotation.x = -0.5; b.pernaD.rotation.x = 0.3; b.bracoE.rotation.x = -0.9; b.bracoD.rotation.x = -0.9; }
  // arremesso / mira
  const arr = b.bracoD.userData.arremesso || 0;
  if (arr > 0) { b.bracoD.userData.arremesso = arr - dt; b.bracoD.rotation.x = -2.6 + (0.3 - arr) * 6; }
  else if (jog.mirando) b.bracoD.rotation.x = -Math.PI / 2 - cam.pitch;
  // agachado: abaixa o corpo e dobra as pernas
  const ag = (FIS.altura - jog.alturaAtual) / (FIS.altura - FIS.alturaAgachado);
  b.corpo.position.y = -ag * 0.5;
  b.corpo.rotation.x = ag * 0.35 + (jog.correndo ? 0.15 : 0);
  if (ag > 0.1 && jog.noChao) { b.pernaE.rotation.x += -0.9 * ag; b.pernaD.rotation.x += -0.9 * ag; }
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
  mensagem('Ache as caixas marcadas na bússola (◆).', 3500);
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
function ajustar() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', ajustar); ajustar();
montarBussola();

let ultimo = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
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
  renderer.render(cena, camera);
}
requestAnimationFrame(quadro);

// para testes automáticos
window.__ermo = { jog, cam, ent, FIS, interativos, mochila };
