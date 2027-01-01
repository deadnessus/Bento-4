// Carros para dirigir. No carro, +z é a frente e +x é a esquerda; o motorista senta do lado esquerdo.
// Os carros são modelos grátis feitos por artistas (pesquisados), sem marca nem logotipo:
// - os 6 do pacote "Zuujis Cars" (modelos/carros/, licença CC0): skipjack (carro de 5 portas), broadside (o carro
//   velho de motor V8, o mais rápido), bluehour (superesportivo), longnote (GT), quickstep (cupê) e windshift (com
//   asa). Cada um tem as rodas separadas (wheel_fl, wheel_fr, wheel_rl, wheel_rr), que giram e viram no jogo.
// - real: o "Car Concept" dos exemplos do glTF (modelos/carro-esportivo.glb, de Eric Chadwick / Darmstadt Graphics
//   Group, licença CC-BY 4.0). O motorista senta no meio, como nos carros de corrida.
import * as THREE from 'three';
import { materialPBR, desgastar } from './pbr.js';
import { GLTFLoader, mergeGeometries } from '../vendor/three-extras.min.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const TIPOS = {
  hatch: {
    nome: 'carro', arquivo3d: 'modelos/carros/skipjack.glb', comp: 4.25, larg: 1.98, alto: 1.49, eixos: 2.64, roda: 0.315, rodaX: 0.775, larguraRoda: 0.24,
    velMax: 26, velRe: 7, acel: 9, freio: 14, re: 6, arrasto: 1.4, curvaMax: 0.52,   // 94 km/h
    assento: V(0.37, -0.09, 0.31), volante: V(0.37, 0.89, 0.55), pega: V(0.56, 0.9, 0.53),
    circulos: [-1.38, 0, 1.38], raio: 0.95, saida: 1.55, portaY: 0.85,
  },
  super: {
    nome: 'superesportivo', arquivo3d: 'modelos/carros/bluehour.glb', comp: 4.63, larg: 2.23, alto: 1.18, eixos: 2.75, roda: 0.345, rodaX: 0.85, larguraRoda: 0.24,
    velMax: 44, velRe: 7, acel: 15, freio: 22, re: 6, arrasto: 1.4, curvaMax: 0.52,   // 158 km/h
    assento: V(0.37, -0.24, 0.45), volante: V(0.37, 0.74, 0.69), pega: V(0.56, 0.75, 0.67),
    circulos: [-1.56, 0, 1.56], raio: 0.95, saida: 1.55, portaY: 0.7,
  },
  gt: {
    nome: 'carro GT', arquivo3d: 'modelos/carros/longnote.glb', comp: 4.73, larg: 2.14, alto: 1.27, eixos: 2.73, roda: 0.344, rodaX: 0.81, larguraRoda: 0.24,
    velMax: 42, velRe: 7, acel: 13, freio: 20, re: 6, arrasto: 1.4, curvaMax: 0.52,   // 151 km/h
    assento: V(0.37, -0.16, -0.15), volante: V(0.37, 0.82, 0.09), pega: V(0.56, 0.83, 0.07),
    circulos: [-1.62, 0, 1.62], raio: 0.95, saida: 1.55, portaY: 0.78,
  },
  cupe: {
    nome: 'cupê', arquivo3d: 'modelos/carros/quickstep.glb', comp: 4.4, larg: 2.04, alto: 1.29, eixos: 2.56, roda: 0.327, rodaX: 0.785, larguraRoda: 0.24,
    velMax: 36, velRe: 7, acel: 12, freio: 18, re: 6, arrasto: 1.4, curvaMax: 0.52,   // 130 km/h
    assento: V(0.37, -0.16, 0.02), volante: V(0.37, 0.82, 0.26), pega: V(0.56, 0.83, 0.24),
    circulos: [-1.45, 0, 1.45], raio: 0.95, saida: 1.55, portaY: 0.78,
  },
  asa: {
    nome: 'carro de asa', arquivo3d: 'modelos/carros/windshift.glb', comp: 4.76, larg: 2.14, alto: 1.35, eixos: 2.79, roda: 0.344, rodaX: 0.815, larguraRoda: 0.24,
    velMax: 40, velRe: 7, acel: 14, freio: 21, re: 6, arrasto: 1.4, curvaMax: 0.52,   // 144 km/h
    assento: V(0.37, -0.11, 0.3), volante: V(0.37, 0.87, 0.54), pega: V(0.56, 0.88, 0.52),
    circulos: [-1.63, 0, 1.63], raio: 0.95, saida: 1.55, portaY: 0.83,
  },
  // carro velho (o broadside: motor V8, capô comprido e a tinta desbotada), mas é o mais rápido do jogo
  velho: {
    nome: 'carro velho', arquivo3d: 'modelos/carros/broadside.glb', comp: 5.08, larg: 2.16, alto: 1.42, eixos: 2.95, roda: 0.357, rodaX: 0.835, larguraRoda: 0.24,
    velMax: 54, velRe: 7, acel: 17, freio: 26, re: 6, arrasto: 1.4, curvaMax: 0.52,   // 194 km/h
    assento: V(0.37, -0.02, 0.1), volante: V(0.37, 0.96, 0.34), pega: V(0.56, 0.97, 0.32),
    circulos: [-1.79, 0, 1.79], raio: 0.95, saida: 1.55, portaY: 0.92,
  },
  real: {
    nome: 'carro esportivo', comp: 4.36, larg: 2.05, alto: 1.15, eixos: 2.8, roda: 0.384, rodaX: 0.98, larguraRoda: 0.28,
    velMax: 46, velRe: 7, acel: 15, freio: 26, re: 6, arrasto: 1.3, curvaMax: 0.5,     // 46 m/s = 166 km/h
    assento: V(0, -0.3, 0.6), volante: V(0, 0.655, 0.85), pega: V(0.19, 0.665, 0.83),
    circulos: [-1.45, 0, 1.5], raio: 1.0, saida: 1.6, portaY: 0.7,
    modelo: 'modelos/carro-esportivo.glb', deslocZ: -0.086, // o meio entre os eixos do modelo fica em z = 0,086
  },
  // barco de pesca de 5 m com motor de popa (modelos/barco.glb): anda só na água do lago; o piloto senta no banco
  // do lado do painel e guia pelo volante; o motor vira junto
  barco: {
    nome: 'barco', barco: true, comp: 5.0, larg: 2.14, alto: 0.85, eixos: 2.6,
    velMax: 13, velRe: 2.5, acel: 3.4, freio: 4, re: 1.8, arrasto: 0.7, curvaMax: 0.5,  // 13 m/s = 47 km/h
    assento: V(0.55, 0.01, -0.5), volante: V(0.55, 0.78, -0.2), pega: V(0.72, 0.78, -0.21),
    circulos: [-1.9, 0, 1.9], raio: 1.0, saida: 1.7, portaY: 0.5,
    arquivo: 'modelos/barco.glb',
  },
};
const GRAVIDADE = 22;
// a cor de cada carro, quando a lista do mundo não diz outra (as cores dos modelos)
const CORES = { hatch: 0x2f62c8, super: 0x18b8b0, gt: 0x8a2a9a, cupe: 0xc8301c, asa: 0x2a9a3a };

export function criarCarro(cena, solidos, chao, inicio, tipo = 'hatch') {
  const C = TIPOS[tipo];
  const ASSENTO = C.assento, VOLANTE = C.volante, PEGA_ESQUERDA = C.pega, CIRCULOS = C.circulos, RAIO = C.raio;
  const grupo = new THREE.Group(); grupo.rotation.order = 'YXZ';
  cena.add(grupo);
  const mat = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.55, metalness: 0.1, ...extra });
  // tinta de carro de verdade: a cor metálica embaixo e uma camada de verniz (clearcoat) lisa por cima,
  // que reflete o céu e as coisas em volta
  const verniz = (cor, rough, metal) => desgastar(new THREE.MeshPhysicalMaterial({ color: cor, roughness: rough, metalness: metal, clearcoat: 1, clearcoatRoughness: 0.03 }), { escala: 1.5, forca: 0.6 });
  // o carro velho tem a tinta desbotada (fosca, sem verniz); os outros podem vir de outra cor (inicio.cor)
  const pintura = tipo === 'velho' ? new THREE.MeshStandardMaterial({ color: inicio.cor ?? 0x6f8f86, roughness: 0.78, metalness: 0.15 })
    : verniz(inicio.cor ?? CORES[tipo] ?? 0xe8a020, 0.35, 0.5);
  pintura.userData.tinta = true;
  const escuro = materialPBR('metal', { metros: 0.6, cor: 0x5a5c60, metal: true, relevo: 0.4, local: true });
  // o barco: o casco e o motor vêm do modelo; o motor fica num pivô para virar com o volante
  const barco = C.barco ? { motor: new THREE.Group(), helice: new THREE.Object3D() } : null;
  if (barco) {
    barco.motor.position.set(0, 0, -2.1); grupo.add(barco.motor);
    new GLTFLoader().load(C.arquivo, (gltf) => {
      const casco = gltf.scene.getObjectByName('casco'), motor = gltf.scene.getObjectByName('motor');
      for (const m of [casco, motor]) { if (!m) continue; m.castShadow = true; m.receiveShadow = true; m.material.envMapIntensity = 1; }
      if (casco) grupo.add(casco);
      if (motor) { barco.motor.position.copy(motor.position); motor.position.set(0, 0, 0); barco.motor.add(motor); }
      marcarMalhas();
    });
  }
  const lago = inicio.lago;                          // o barco precisa saber onde tem água
  // volante (virado para o motorista) e a barra que vai até o painel
  const volante = new THREE.Group();
  volante.position.copy(VOLANTE); volante.rotation.x = -0.5; grupo.add(volante);
  if (C.modelo || C.barco) volante.visible = false; // o modelo já tem volante (e o barco também)
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 24), escuro); volante.add(aro);
  const raio1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.02), escuro); volante.add(raio1);
  const miolo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), escuro);
  miolo.rotation.x = Math.PI / 2; miolo.position.z = 0.03; volante.add(miolo);
  // a coluna do volante desce até o painel
  const coluna1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), escuro);
  coluna1.position.set(VOLANTE.x, VOLANTE.y - 0.09, VOLANTE.z + 0.18); coluna1.rotation.x = 2.04; grupo.add(coluna1);
  if (C.modelo || C.barco) coluna1.visible = false;
  // rodas: as da frente viram
  const rodas = [];
  const geoRoda = new THREE.CylinderGeometry(C.roda, C.roda, C.larguraRoda, 18); geoRoda.rotateZ(Math.PI / 2);
  const geoCalota = new THREE.CylinderGeometry(C.roda * 0.6, C.roda * 0.6, C.larguraRoda + 0.01, tipo === 'super' ? 5 : 6); geoCalota.rotateZ(Math.PI / 2);
  const pneu = mat(0x15161a, { roughness: 0.95 }), calota = tipo === 'super' ? mat(0x2a2c30, { metalness: 0.8, roughness: 0.3 }) : mat(0xb8bcc4, { metalness: 0.7, roughness: 0.3 });
  for (const [x, z] of C.barco ? [] : [[C.rodaX, C.eixos / 2], [-C.rodaX, C.eixos / 2], [C.rodaX, -C.eixos / 2], [-C.rodaX, -C.eixos / 2]]) {
    const vira = new THREE.Group(); vira.position.set(x, C.roda, z); grupo.add(vira);
    const gira = new THREE.Group(); vira.add(gira);
    if (!C.modelo && !C.arquivo3d) {
      const p = new THREE.Mesh(geoRoda, pneu); p.castShadow = true; gira.add(p);
      gira.add(new THREE.Mesh(geoCalota, calota));
    }
    rodas.push({ vira, gira, frente: z > 0, nome: 'Wheel' + (z > 0 ? 'Front' : 'Rear') + (x > 0 ? 'L' : 'R') });
  }
  const janelas = []; // vidros das portas (só no carro realista): descem quando o motorista atira
  if (C.modelo) carregarCarroReal(C, grupo, rodas, janelas, () => marcarMalhas());
  if (C.arquivo3d) carregarCarroArtista(C, grupo, rodas, pintura, () => marcarMalhas());

  // ---- estado
  const c = {
    grupo, pos: new THREE.Vector3(inicio.x, 0, inicio.z), ang: inicio.ang || 0,
    vel: 0, vy: 0, curva: 0, noChao: true, motorista: false, giroRodas: 0, topoQueda: 0, janelaAberta: false, janela: 0,
    vida: 100, quebrado: false, acertavel: true, // levando tiros, o carro perde força; com a vida em 0, quebra
    // o carro também é uma caixa sólida para quem anda (o jogador e o inimigo esbarram nele)
    solido: { min: new THREE.Vector3(), max: new THREE.Vector3() },
  };
  // mais duas caixas, na frente e atrás (a caixa do meio encolhe com o carro na diagonal; com estas, o jogador
  // não atravessa a frente nem a traseira do carro). As três são "do carro" (o próprio carro não bate nelas).
  c.solido.dono = c;
  c.pontas = [0, 1].map(() => ({ min: new THREE.Vector3(), max: new THREE.Vector3(), dono: c }));
  solidos.push(c.solido, ...c.pontas);
  const frente = () => new THREE.Vector3(Math.sin(c.ang), 0, Math.cos(c.ang));
  const esquerda = () => new THREE.Vector3(Math.cos(c.ang), 0, -Math.sin(c.ang));
  // as caixas de batida perto do carro (a cidade tem milhares: conferir todas a cada quadro travava o jogo).
  // A lista é refeita quando o carro anda 12 m ou a cada meio segundo.
  let pertos = [], pertoX = 1e9, pertoZ = 1e9, pertoT = 0;
  function atualizarPertos() {
    const agora = performance.now();
    if (Math.hypot(c.pos.x - pertoX, c.pos.z - pertoZ) < 12 && agora - pertoT < 500) return;
    pertoX = c.pos.x; pertoZ = c.pos.z; pertoT = agora;
    const R = 30;
    pertos = solidos.filter((s) => s.dono !== c && s.max.x > c.pos.x - R && s.min.x < c.pos.x + R && s.max.z > c.pos.z - R && s.min.z < c.pos.z + R);
  }
  // chão embaixo de um ponto (o terreno e as caixas baixas o suficiente para subir)
  const chaoEm = (x, z, y) => {
    let h = chao(x, z);
    for (const s of pertos) {
      if (s.dono === c) continue;
      if (x < s.min.x || x > s.max.x || z < s.min.z || z > s.max.z) continue;
      if (s.max.y <= y + 0.5 && s.max.y > h) h = s.max.y;
    }
    return h;
  };
  // bate em alguma coisa nesta posição?
  function bate(p, ang, y, antes) {
    const f = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
    for (const k of CIRCULOS) {
      const cx = p.x + f.x * k, cz = p.z + f.z * k;
      // parede do terreno (o lado do escorregador): o chão sobe de uma vez; ladeira sobe aos poucos e passa
      if (chao(cx, cz) - chao(antes.x + f.x * k, antes.z + f.z * k) > 0.45) return true;
      for (const s of pertos) {
        if (s.dono === c || s.max.y <= y + 0.5 || s.min.y >= y + C.alto - 0.1) continue;
        const dentro = (x, z) => {
          const qx = Math.max(s.min.x, Math.min(x, s.max.x)), qz = Math.max(s.min.z, Math.min(z, s.max.z));
          return (x - qx) ** 2 + (z - qz) ** 2 < RAIO * RAIO;
        };
        // só bate se estiver entrando na coisa (se já estava encostado, por exemplo caindo da beirada, deixa sair)
        if (dentro(cx, cz) && !dentro(antes.x + f.x * k, antes.z + f.z * k)) return true;
      }
    }
    return false;
  }
  function atualizarSolido() {
    // caixa que cobre o carro virado (um pouco menor que o desenho, para não sobrar muito nos cantos)
    const f = frente(), e = esquerda();
    const hx = Math.abs(f.x) * C.comp / 2 * 0.95 + Math.abs(e.x) * C.larg / 2;
    const hz = Math.abs(f.z) * C.comp / 2 * 0.95 + Math.abs(e.z) * C.larg / 2;
    const k = Math.min(1, 0.55 + 0.45 * Math.abs(Math.cos(2 * c.ang))); // na diagonal, encolhe a caixa
    c.solido.min.set(c.pos.x - hx * k, c.pos.y, c.pos.z - hz * k);
    c.solido.max.set(c.pos.x + hx * k, c.pos.y + C.alto, c.pos.z + hz * k);
    const lado = C.larg * 0.5, dist = C.comp / 2 - lado;
    c.pontas.forEach((s, i) => {
      const sx = c.pos.x + f.x * dist * (i ? -1 : 1), sz = c.pos.z + f.z * dist * (i ? -1 : 1);
      s.min.set(sx - lado * 0.85, c.pos.y, sz - lado * 0.85); s.max.set(sx + lado * 0.85, c.pos.y + C.alto * 0.8, sz + lado * 0.85);
    });
  }

  // controle = { acel: -1..1 (frente / ré e freio), virar: -1..1 (esquerda +), freioMao }
  // devolve { batida: velocidade da batida, queda: altura da queda } quando acontece
  function atualizar(dt, controle) {
    if (C.barco) return atualizarBarco(dt, controle);
    const r = {};
    // carro parado, sem motorista e no chão: nada muda (não precisa conferir chão nem batidas)
    if (!c.motorista && c.vel === 0 && c.noChao && c.parado) return r;
    atualizarPertos();
    const a = c.motorista && !c.quebrado ? controle.acel : 0; // quebrado, o motor não funciona
    const velMax = C.velMax * (0.35 + 0.65 * c.vida / 100);    // amassado, anda menos
    const v = c.vel;
    if (!c.motorista || controle.freioMao) c.vel -= Math.sign(v) * Math.min(Math.abs(v), C.freio * dt * (c.motorista ? 1 : 0.5));
    else if (a > 0) c.vel = v < -0.3 ? v + C.freio * dt : Math.min(velMax, v + C.acel * (0.5 + 0.5 * c.vida / 100) * a * dt * (1 - Math.max(0, v) / (velMax * 1.15)));
    else if (a < 0) c.vel = v > 0.3 ? v - C.freio * dt : Math.max(-C.velRe, v - C.re * -a * dt);
    else c.vel -= Math.sign(v) * Math.min(Math.abs(v), (C.arrasto + 0.01 * v * v) * dt);
    if (c.vel > velMax) c.vel = Math.max(velMax, c.vel - 6 * dt);   // levou tiro correndo: perde velocidade
    if (c.quebrado && c.noChao) c.vel -= Math.sign(c.vel) * Math.min(Math.abs(c.vel), 3 * dt);
    if (!c.noChao) c.vel *= 1 - 0.1 * dt;
    else c.vel -= 9.8 * Math.sin(-grupo.rotation.x) * dt; // na ladeira, a subida freia e a descida empurra
    // volante: vira menos quando está rápido
    const alvo = (c.motorista ? controle.virar : 0) * C.curvaMax / (1 + Math.abs(c.vel) / 14);
    c.curva += (alvo - c.curva) * (1 - Math.exp(-6 * dt));
    if (c.noChao) c.ang += c.vel / C.eixos * Math.tan(c.curva) * dt;
    // anda (em passos pequenos, para não atravessar paredes finas)
    const passos = Math.max(1, Math.ceil(Math.abs(c.vel * dt) / 0.3));
    for (let i = 0; i < passos; i++) {
      const f = frente();
      const n = c.pos.clone().addScaledVector(f, c.vel * dt / passos);
      if (bate(n, c.ang, c.pos.y, c.pos)) {
        if (Math.abs(c.vel) > 3) r.batida = Math.abs(c.vel);
        c.vel *= -0.25; break;
      }
      c.pos.x = n.x; c.pos.z = n.z;
    }
    c.pos.x = Math.max(-1200, Math.min(1200, c.pos.x)); c.pos.z = Math.max(-1200, Math.min(1200, c.pos.z));
    // altura: segue o chão (ladeira acima e abaixo); se sair de uma beirada, cai
    const f = frente(), e = esquerda(), m = C.eixos / 2;
    const hF = chaoEm(c.pos.x + f.x * m, c.pos.z + f.z * m, c.pos.y), hT = chaoEm(c.pos.x - f.x * m, c.pos.z - f.z * m, c.pos.y);
    const hE = chaoEm(c.pos.x + e.x * 0.75, c.pos.z + e.z * 0.75, c.pos.y), hD = chaoEm(c.pos.x - e.x * 0.75, c.pos.z - e.z * 0.75, c.pos.y);
    const hC = Math.max((hF + hT) / 2, chaoEm(c.pos.x, c.pos.z, c.pos.y));
    if (c.noChao && hC < c.pos.y - 0.5) { c.noChao = false; c.vy = 0; c.topoQueda = c.pos.y; }
    if (!c.noChao) {
      c.vy -= GRAVIDADE * dt; c.pos.y += c.vy * dt;
      if (c.pos.y <= hC) {
        const altura = c.topoQueda - hC;
        c.pos.y = hC; c.vy = 0; c.noChao = true;
        if (altura > 1) r.queda = altura;
      }
    } else c.pos.y = hC;
    // inclina com o chão (ladeira e lados)
    const kInc = 1 - Math.exp(-(c.noChao ? 10 : 2) * dt);
    grupo.rotation.x += (-Math.atan2(hF - hT, C.eixos) * (c.noChao ? 1 : 0.4) - grupo.rotation.x) * kInc;
    grupo.rotation.z += (Math.atan2(hE - hD, 1.5) * (c.noChao ? 1 : 0.4) - grupo.rotation.z) * kInc;
    grupo.rotation.y = c.ang;
    grupo.position.copy(c.pos);
    // rodas giram e viram; o volante vira junto
    c.giroRodas += c.vel * dt / C.roda;
    for (const w of rodas) { w.gira.rotation.x = c.giroRodas; if (w.frente) w.vira.rotation.y = c.curva; }
    volante.rotation.z = -c.curva * 4;
    // vidros: descem quando o motorista atira e sobem quando ele sai do carro
    if (!c.motorista) c.janelaAberta = false;
    c.janela += ((c.janelaAberta ? 1 : 0) - c.janela) * Math.min(1, dt * 6);
    for (const j of janelas) j.o.position.copy(j.p0).addScaledVector(j.d, c.janela);
    atualizarSolido();
    c.parado = !c.motorista && c.vel === 0 && c.noChao && Math.abs(c.vy) < 1e-6;
    return r;
  }
  // ---- o barco: boia na água, o motor empurra e vira com o volante; bate na beirada do lago
  let tAgua = Math.random() * 10, proxEspuma = 0;
  const espumas = [], geoEspuma = new THREE.CircleGeometry(0.35, 14); geoEspuma.rotateX(-Math.PI / 2);
  const dentroDaAgua = (x, z, ang) => {
    const f = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang)), e = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
    for (const [kf, ke] of [[2.4, 0], [-2.45, 0.85], [-2.45, -0.85], [0.7, 1.0], [0.7, -1.0], [-1.1, 1.0], [-1.1, -1.0]]) {
      const x2 = x + f.x * kf + e.x * ke, z2 = z + f.z * kf + e.z * ke;
      if (!lago.naAgua(x2, z2)) return false;
    }
    return true;
  };
  function atualizarBarco(dt, controle) {
    const r = {};
    tAgua += dt;
    const a = c.motorista && !c.quebrado ? controle.acel : 0;
    const velMax = C.velMax * (0.35 + 0.65 * c.vida / 100);
    const v = c.vel;
    // na água não tem freio: só o motor ao contrário e a água segurando
    if (a > 0) c.vel = Math.min(velMax, v + C.acel * a * dt * (1 - Math.max(0, v) / (velMax * 1.1)));
    else if (a < 0) c.vel = v > 0.3 ? v - C.freio * -a * dt : Math.max(-C.velRe, v - C.re * -a * dt);
    c.vel -= Math.sign(c.vel) * Math.min(Math.abs(c.vel), (C.arrasto + 0.04 * c.vel * c.vel) * dt * (controle.freioMao ? 3 : 1));
    // volante: vira menos quando está rápido; o barco vira mais quando o motor empurra
    const alvo = (c.motorista ? controle.virar : 0) * C.curvaMax;
    c.curva += (alvo - c.curva) * (1 - Math.exp(-4 * dt));
    const empurra = Math.max(-1.6, Math.min(1.6, c.vel * 0.32 + a * 0.5));
    c.giro = (c.giro || 0) + (c.curva * empurra - (c.giro || 0)) * (1 - Math.exp(-2.5 * dt));
    const angNovo = c.ang + c.giro * dt;
    const f = new THREE.Vector3(Math.sin(angNovo), 0, Math.cos(angNovo));
    const n = c.pos.clone().addScaledVector(f, c.vel * dt);
    if (dentroDaAgua(n.x, n.z, angNovo)) { c.pos.x = n.x; c.pos.z = n.z; c.ang = angNovo; }
    else {
      // bateu na beirada: volta um pouco e para
      if (Math.abs(c.vel) > 2.5) r.batida = Math.abs(c.vel);
      c.vel *= -0.3; c.giro *= -0.3;
      if (!dentroDaAgua(c.pos.x, c.pos.z, c.ang)) { const o = lago.paraFora(c.pos.x, c.pos.z); c.pos.x -= o.x * 0.1; c.pos.z -= o.z * 0.1; }
    }
    // boia: sobe e desce devagar com as ondas; correndo, a proa levanta; na curva, inclina para dentro
    const rapido = Math.min(1, Math.max(0, c.vel) / 7);
    c.pos.y = lago.superficie - 0.42 + 0.03 * Math.sin(tAgua * 1.6) + 0.05 * rapido;
    const k = 1 - Math.exp(-3 * dt);
    grupo.rotation.x += (-0.09 * rapido + 0.018 * Math.sin(tAgua * 1.2 + 1) - grupo.rotation.x) * k;
    grupo.rotation.z += (-c.giro * Math.max(0, c.vel) * 0.025 + 0.022 * Math.sin(tAgua * 0.9) - grupo.rotation.z) * k;
    grupo.rotation.y = c.ang;
    grupo.position.copy(c.pos);
    // o motor vira com o volante (ao contrário da curva) e a hélice gira
    barco.motor.rotation.y = -c.curva * 0.7;
    c.giroHelice = (c.giroHelice || 0) + (c.motorista && !c.quebrado ? 8 + Math.abs(a) * 50 : 0) * dt;
    barco.helice.rotation.z = c.giroHelice;
    barco.motor.rotation.x = 0.01 * Math.sin(tAgua * 40) * (c.motorista && !c.quebrado ? 1 : 0); // o motor ligado treme
    // espuma atrás do motor e dos lados quando anda
    proxEspuma -= dt;
    if (Math.abs(c.vel) > 1 && proxEspuma <= 0) {
      proxEspuma = 0.06;
      for (const lado of [0, 0.7, -0.7]) {
        const p = grupo.localToWorld(new THREE.Vector3(lado * 1.25, 0, lado ? -1.9 : -2.8));
        const m = new THREE.Mesh(geoEspuma, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
        m.position.set(p.x, lago.superficie + 0.02, p.z); m.renderOrder = 3; grupo.parent.add(m);
        espumas.push({ m, t: 0, cresce: lado ? 1.2 : 2.2 });
      }
    }
    for (let i = espumas.length - 1; i >= 0; i--) {
      const e = espumas[i]; e.t += dt;
      e.m.scale.setScalar(0.4 + e.t * e.cresce); e.m.material.opacity = Math.max(0, 0.5 * (1 - e.t / 1.6));
      if (e.t > 1.6) { e.m.parent.remove(e.m); e.m.material.dispose(); espumas.splice(i, 1); }
    }
    c.noChao = true;
    atualizarSolido();
    return r;
  }
  atualizar(0, { acel: 0, virar: 0 });

  // ---- tiros no carro
  const malhas = []; let lista = null;
  function marcarMalhas() {
    grupo.traverse((o) => {
      if (!o.isMesh || o.userData.carro) return;
      o.userData.carro = c; malhas.push(o);
      if (lista && c.acertavel) lista.push(o);
    });
  }
  marcarMalhas();
  function levarTiro(dano) {
    if (c.quebrado) return;
    c.vida = Math.max(0, c.vida - dano);
    c.vel *= 0.93;
    if (c.vida <= 0) { c.quebrado = true; c.acabouDeQuebrar = true; }
  }
  // fumaça saindo do motor: clara quando está amassado, preta quando quebrou
  const fumacas = [];
  const geoFumaca = new THREE.SphereGeometry(0.22, 8, 6);
  const pontoFumaca = C.barco ? new THREE.Vector3(0, 1.2, -2.35) : new THREE.Vector3(0, C.alto * 0.75, C.comp / 2 - 0.7); // no barco, sai do motor
  let proxFumaca = 0;
  function atualizarFumaca(dt) {
    proxFumaca -= dt;
    if (c.vida < 50 && proxFumaca <= 0) {
      proxFumaca = c.quebrado ? 0.07 : 0.25 * (0.4 + c.vida / 50);
      const m = new THREE.Mesh(geoFumaca, new THREE.MeshBasicMaterial({ color: c.quebrado ? 0x2a2624 : 0x9a948e, transparent: true, opacity: 0.55, depthWrite: false }));
      m.position.copy(grupo.localToWorld(pontoFumaca.clone())).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4));
      grupo.parent.add(m);
      fumacas.push({ m, t: 0, v: new THREE.Vector3((Math.random() - 0.5) * 0.4, 1.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4) });
    }
    for (let i = fumacas.length - 1; i >= 0; i--) {
      const f = fumacas[i]; f.t += dt;
      f.m.position.addScaledVector(f.v, dt); f.m.scale.setScalar(1 + f.t * 2.2); f.m.material.opacity = Math.max(0, 0.55 * (1 - f.t / 2));
      if (f.t > 2) { f.m.parent.remove(f.m); f.m.material.dispose(); fumacas.splice(i, 1); }
    }
  }

  const _v = new THREE.Vector3();
  return {
    estado: c, grupo, nome: C.nome, inicio, tipo, motoristaNoMeio: !!C.modelo,
    atualizar,
    reiniciar(p) {
      c.vida = 100; c.quebrado = false; c.acabouDeQuebrar = false;
      for (const f of fumacas) { f.m.parent.remove(f.m); f.m.material.dispose(); } fumacas.length = 0;
      c.pos.set(p.x, 0, p.z); c.ang = p.ang || 0; c.vel = 0; c.vy = 0; c.curva = 0; c.giro = 0; c.noChao = true; c.motorista = false; c.parado = false; pertoX = 1e9;
      grupo.rotation.set(0, c.ang, 0); atualizar(0, { acel: 0, virar: 0 });
    },
    get velocidade() { return c.vel; },
    abrirJanelas() { c.janelaAberta = true; },
    atualizarFumaca, levarTiro,
    get vida() { return c.vida; }, get quebrado() { return c.quebrado; },
    // a bala do jogador pode acertar o carro (menos o carro em que ele está)
    registrarAcertaveis(arr) { lista = arr; if (c.acertavel) for (const m of malhas) if (!arr.includes(m)) arr.push(m); },
    acertavel(sim) {
      c.acertavel = sim; if (!lista) return;
      for (const m of malhas) { const i = lista.indexOf(m); if (sim && i < 0) lista.push(m); if (!sim && i >= 0) lista.splice(i, 1); }
    },
    acertar(hit, fator = 1) {
      if (hit.object.userData.carro !== c) return null;
      const antes = c.quebrado; levarTiro(8 * fator);
      return { texto: c.quebrado ? (antes ? 'Carro já quebrado' : 'Carro quebrou!') : 'Carro ' + Math.ceil(c.vida) + '%' };
    },
    // onde o personagem fica sentado (no mundo) e para onde ele olha
    assento: () => grupo.localToWorld(_v.copy(ASSENTO)),
    pegaVolante: () => grupo.localToWorld(PEGA_ESQUERDA.clone()),
    // a mão direita no volante (quando a esquerda está atirando pela janela)
    pegaVolanteDireita: () => grupo.localToWorld(new THREE.Vector3(2 * VOLANTE.x - PEGA_ESQUERDA.x, PEGA_ESQUERDA.y, PEGA_ESQUERDA.z)),
    // onde o personagem sai: pela porta do motorista; se tiver parede, pelo outro lado ou por cima
    lugarDeSaida(livre) {
      if (C.barco) {
        // perto da beirada: sai para o alto do barranco; longe: pula na água (do lado direito)
        const o = lago.paraFora(c.pos.x, c.pos.z);
        for (let d = 0.5; d < 4.5; d += 0.25) {
          const x = c.pos.x + o.x * d, z = c.pos.z + o.z * d;
          if (!lago.naAgua(x, z)) {
            const p = new THREE.Vector3(x + o.x * 0.7, 0, z + o.z * 0.7); p.y = chao(p.x, p.z);
            if (livre(p)) return p;
          }
        }
        const p = grupo.localToWorld(new THREE.Vector3(-1.4, 0, -0.6)); p.y = lago.superficie - 1.3;
        return p;
      }
      for (const lado of [C.saida, -C.saida]) {
        const p = grupo.localToWorld(new THREE.Vector3(lado, 0, ASSENTO.z));
        p.y = chaoEm(p.x, p.z, c.pos.y + 0.5);
        if (livre(p)) return p;
      }
      return c.pos.clone().setY(c.pos.y + C.alto + 0.05); // sem lugar dos lados: sai por cima
    },
    // ponto perto da porta do motorista (para o botão de entrar)
    porta: () => grupo.localToWorld(C.barco ? new THREE.Vector3(0, C.portaY, -1.2) : new THREE.Vector3(C.larg / 2 + 0.05, C.portaY, ASSENTO.z)),
    centro: () => c.pos,
  };
}

// ---- carro feito por artista: carrega o arquivo e põe cada roda no lugar das rodas do jogo (para girar e virar)
function carregarCarroReal(C, grupo, rodas, janelas, pronto) {
  new GLTFLoader().load(C.modelo, (gltf) => {
    const m = gltf.scene;
    m.position.z = C.deslocZ;
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const mt = o.material;
      if (!mt) return;
      if (!(mt.transmission > 0) && !/glass|light/i.test(mt.name)) desgastar(mt, { escala: 1.5, metalico: true }); // (01/01/2027: riscos, poeira e cantos gastos)
      // vidro: transparente simples (o vidro "de verdade" do arquivo pesa muito no celular)
      if (mt.transmission > 0) { mt.transmission = 0; mt.transparent = true; mt.opacity = 0.28; mt.roughness = 0.05; mt.metalness = 0; mt.depthWrite = false; }
      // tinta: com verniz (clearcoat) liso por cima
      if (/Paint|BodyMat/i.test(mt.name) && mt.isMeshPhysicalMaterial) { mt.clearcoat = 1; mt.clearcoatRoughness = 0.03; mt.userData.tinta = true; }
      // lateral do pneu: sem as letras do arquivo
      if (mt.name === 'Tireside') { mt.map = null; mt.color.set(0x1a1a1c); mt.needsUpdate = true; }
    });
    // tira os logotipos que vêm no arquivo (placa e emblema do volante)
    for (const n of ['License_Plate', 'InteriorSteeringEmblem']) { const o = m.getObjectByName(n); if (o) o.visible = false; }
    grupo.add(m);
    grupo.updateMatrixWorld(true);
    for (const n of ['BodyDoorLWindow', 'BodyDoorRWindow']) {
      const o = m.getObjectByName(n);
      if (!o) continue;
      // quanto o vidro desce, no espaço do pai dele (o arquivo pode ter escala nas peças)
      const alto = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y;
      const w = o.getWorldPosition(new THREE.Vector3());
      const a1 = o.parent.worldToLocal(w.clone()), a2 = o.parent.worldToLocal(w.clone().add(new THREE.Vector3(0, -alto * 0.95, 0)));
      janelas.push({ o, p0: o.position.clone(), d: a2.sub(a1) });
    }
    for (const w of rodas) {
      const r = m.getObjectByName(w.nome); if (!r) continue;
      // o centro da roda (no carro) vira o eixo onde ela gira; as pinças do freio não giram
      const centro = new THREE.Box3().setFromObject(r.children.find((c) => /Rim$/.test(c.name)) || r).getCenter(new THREE.Vector3());
      grupo.worldToLocal(centro);
      w.vira.position.copy(centro);
      w.vira.updateMatrixWorld(true);
      // "attach" muda a peça de pai sem tirar ela do lugar
      for (const c of [...r.children]) (/BrakePad$/.test(c.name) ? w.vira : w.gira).attach(c);
    }
    pronto();
  }, undefined, () => { /* sem o arquivo, o carro fica invisível: não acontece no jogo publicado */ });
}

// ---- carros do pacote Zuujis: cada material tem um nome (paint, glass, chrome, tyre...), e cada roda é uma peça
// com o centro no eixo. A tinta vira a do jogo (com verniz, ou desbotada no carro velho); as rodas vão para os
// grupos do jogo que giram e viram.
const cacheCarros = {};
// junta as peças paradas do carro (sem as rodas, que já saíram daqui) numa peça por material: o carro do artista
// vem com umas 40 peças, e o jogo desenha cada uma separada (desde 28/12/2026: travava)
function juntarPecas(m) {
  m.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(m.matrixWorld).invert();
  const porMat = new Map(), velhas = [];
  m.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || o.isSkinnedMesh) return;
    if (!porMat.has(o.material)) porMat.set(o.material, []);
    porMat.get(o.material).push(o); velhas.push(o);
  });
  for (const [mat, lista] of porMat) {
    if (lista.length < 2) continue;
    const geos = lista.map((o) => { const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); return g.index ? g.toNonIndexed() : g; });
    const comuns = Object.keys(geos[0].attributes).filter((k) => geos.every((g) => g.attributes[k]));
    for (const g of geos) { for (const k of Object.keys(g.attributes)) if (!comuns.includes(k)) g.deleteAttribute(k); g.morphAttributes = {}; }
    const junto = mergeGeometries(geos);
    if (!junto) continue;
    const peca = new THREE.Mesh(junto, mat); peca.castShadow = true; peca.receiveShadow = true;
    for (const o of lista) o.parent.remove(o);
    m.add(peca);
  }
}
function carregarCarroArtista(C, grupo, rodas, pintura, pronto) {
  if (!cacheCarros[C.arquivo3d]) cacheCarros[C.arquivo3d] = new Promise((ok, erro) => new GLTFLoader().load(C.arquivo3d, ok, undefined, erro));
  cacheCarros[C.arquivo3d].then((gltf) => {
    const m = gltf.scene.clone(true);
    const trocados = new Map();
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const lista = Array.isArray(o.material) ? o.material : [o.material];
      const novos = lista.map((mt) => {
        if (!mt) return mt;
        if (mt.name === 'paint') return pintura;
        if (!trocados.has(mt)) {
          const n = mt.clone();
          if (mt.name === 'glass') { n.transparent = true; n.opacity = 0.35; n.roughness = 0.05; n.metalness = 0.2; n.depthWrite = false; n.color.set(0x1a2228); }
          else if (mt.name === 'chrome') { n.metalness = 1; n.roughness = 0.12; }
          else if (mt.name === 'tyre') { n.roughness = 0.92; n.metalness = 0; }
          else if (mt.name === 'rim') { n.metalness = 0.9; n.roughness = 0.28; }
          else if (mt.name === 'headlight') { n.emissive = new THREE.Color(0xfff2d8); n.emissiveIntensity = 1.6; }
          if (!/glass|headlight/.test(mt.name)) desgastar(n, { escala: 1.5 });
          else if (mt.name === 'taillight') { n.emissive = new THREE.Color(0xff2010); n.emissiveIntensity = 1.2; }
          else if (mt.name === 'interior' || mt.name === 'trim') { n.roughness = Math.max(0.6, n.roughness); }
          trocados.set(mt, n);
        }
        return trocados.get(mt);
      });
      o.material = Array.isArray(o.material) ? novos : novos[0];
    });
    grupo.add(m);
    for (const w of rodas) {
      const r = m.getObjectByName('wheel_' + (w.frente ? 'f' : 'r') + (w.vira.position.x > 0 ? 'l' : 'r'));
      if (!r) continue;
      w.vira.position.set(r.position.x, r.position.y, r.position.z);
      r.position.set(0, 0, 0); w.gira.add(r);
    }
    juntarPecas(m);
    pronto();
  }).catch(() => { /* sem o arquivo, o carro fica invisível: não acontece no jogo publicado */ });
}
