// A missão do resgate (28/12/2026): o pai numa casa da cidade pede para você salvar a família dele, presa num navio
// da praia em guerra. Aqui ficam as coisas do mundo da missão:
// - a família: o pai, a mãe e o filho (Microsoft Rocketbox Avatars, MIT, os mesmos do soldado), presos ao esqueleto
//   do Mixamo, com movimentos da Universal Animation Library (CC0) adaptados pela skill movimentos-humanos
//   (modelos/familia/);
// - o navio-prisão: um navio de carga de metal ancorado num cais de madeira, com uma escada do cais até o convés e,
//   no convés, a casa de metal com a cela onde estão a mãe e o filho;
// - a família que segue você depois de sair da cela (andando ou correndo atrás, sem atravessar as coisas).
// A conversa, as cenas e as etapas da missão ficam em main.js.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three-extras.min.js';
import { materialPBR } from './pbr.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UMA_VEZ = /^(Sentar|Escrever)$/;

function carregarPessoa(nome, movimentos) {
  return Promise.all([
    new GLTFLoader().loadAsync('modelos/familia/' + nome + '.glb'),
    fetch('modelos/familia/' + movimentos + '.json').then((r) => (r.ok ? r.json() : [])).catch(() => []),
  ]).then(([g, js]) => {
    const corpo = g.scene;
    corpo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; for (const m of [].concat(o.material)) { m.envMapIntensity = 1; m.roughness = 0.8; } } });
    const clips = {}; for (const j of js) clips[j.name] = THREE.AnimationClip.parse(j);
    return { corpo, clips };
  });
}

// uma pessoa da família: raiz (lugar e para onde olha: a frente é +z), movimentos e o jeito de andar atrás de você
function pessoa(cena, arquivo, movimentos) {
  const raiz = new THREE.Group(); raiz.visible = false; cena.add(raiz);
  const P = { raiz, pronto: false, atual: null, acoes: {}, mixer: null, vel: 0, preso: 0, ultimo: V(0, 0, 0) };
  P.tocar = (nome, mistura = 0.3, rapidez = 1) => {
    if (!P.pronto) { P.pedido = [nome, mistura, rapidez]; return; }
    const clip = P.clips[nome]; if (!clip) return;
    const a = P.acoes[nome] || (P.acoes[nome] = P.mixer.clipAction(clip));
    a.timeScale = rapidez;
    if (P.atual === nome) return;
    if (UMA_VEZ.test(nome)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    a.reset().play();
    if (P.atual && P.acoes[P.atual]) P.acoes[P.atual].crossFadeTo(a, mistura, false);
    P.atual = nome;
  };
  P.carregado = carregarPessoa(arquivo, movimentos).then(({ corpo, clips }) => {
    raiz.add(corpo); P.clips = clips; P.mixer = new THREE.AnimationMixer(corpo); P.pronto = true;
    if (P.pedido) P.tocar(...P.pedido); else P.tocar('Idle', 0);
  }).catch(() => {});
  P.olharPara = (x, z) => { raiz.rotation.y = Math.atan2(x - raiz.position.x, z - raiz.position.z); };
  return P;
}

/**
 * O navio-prisão e a família. acamp: o acampamento da praia (o 1º, ao leste), lar: a casa do pai, uma das casas
 * secretas das montanhas ({ x, y, z, ang }: o meio da cabana, a altura do chão dela e para onde a porta olha).
 * Devolve { pai, mae, filho, alturaExt, sobreEstrutura, guardas, cela, ... }.
 */
export function criarResgate(cena, { altura, solidos, malhasSolidas, acertaveis, acamp, lar }) {
  const grupo = new THREE.Group(); grupo.name = 'navio-prisao'; cena.add(grupo);
  const madeira = materialPBR('madeira', { metros: 1.2, cor: 0x8a7056 });
  const casco = materialPBR('ferrugem', { metros: 3, cor: 0x5a4a44, metal: true });
  const conves = materialPBR('metal-pintado', { metros: 2, cor: 0x6c7468, metal: true });
  const branco = materialPBR('metal-pintado', { metros: 2, cor: 0xc8ccc8, metal: true });
  const cinza = materialPBR('metal-pintado', { metros: 1.5, cor: 0x6f777c, metal: true });
  const ferro = materialPBR('metal', { metros: 1, cor: 0x55585c, metal: true });
  const vidro = new THREE.MeshStandardMaterial({ color: 0x1a2830, roughness: 0.15, metalness: 0.4 });
  const luz = new THREE.MeshStandardMaterial({ color: 0xfff2c8, emissive: 0xffe2a0, emissiveIntensity: 2.2 });
  const caixas = [];
  // uma caixa desenhada e (se sólida) uma caixa de batida igual (sem girar)
  function bloco(x0, y0, z0, x1, y1, z1, mat, solida = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; grupo.add(m);
    if (solida) { const s = { min: V(x0, y0, z0), max: V(x1, y1, z1) }; solidos.push(s); caixas.push(m); m.userData.solido = s; }
    return m;
  }

  // ---- onde fica: o acampamento do leste fica quase no eixo x (ângulo 0,04), então o cais vai para +x (o mar)
  // e o navio fica de lado, ao longo de z (assim as caixas de batida, que não giram, cabem certinho)
  const zp = Math.round(acamp.centro.z - 150);
  let xIni = acamp.rAreia; for (let x = acamp.rAreia; x < acamp.rAgua + 40; x += 1) if (altura(x, zp) < 1.3) { xIni = x - 1; break; }
  const xFim = Math.max(xIni + 30, acamp.rAgua + 26);
  const PY = 1.7, DY = 4.7;                       // o alto do cais e o convés do navio (o mar fica em 0)
  const N0 = xFim + 2.5, N1 = N0 + 14;            // o navio: 14 m de largura (em x), de N0 a N1
  const Z0 = zp - 38, Z1 = zp + 26;               // e 64 m de comprimento (em z)

  // ---- o cais: tábuas em cima de vigas e estacas
  bloco(xIni, PY - 0.25, zp - 2, xFim, PY, zp + 2, madeira);
  for (let x = xIni + 1; x < xFim; x += 4) for (const dz of [-1.8, 1.8]) {
    const e = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, PY + 8, 8), madeira); e.position.set(x, (PY - 8) / 2, zp + dz); e.castShadow = true; grupo.add(e);
  }
  bloco(xIni, PY, zp - 2.05, xFim, PY + 0.9, zp - 1.95, madeira); // o corrimão dos lados (não deixa cair)
  bloco(xIni, PY, zp + 1.95, xFim, PY + 0.9, zp + 2.05, madeira);
  // a subida da areia para o cais (degraus baixos)
  { const h0 = Math.max(0, altura(xIni - 1, zp)); const n = Math.max(1, Math.ceil((PY - h0) / 0.3));
    for (let k = 0; k < n; k++) bloco(xIni - (n - k) * 0.5, h0 - 1, zp - 2, xIni - (n - k - 1) * 0.5, h0 + (PY - h0) * (k + 1) / n, zp + 2, madeira); }

  // ---- a escada do cais até o convés (degraus de 30 cm), com corrimão
  const nE = Math.ceil((DY - PY) / 0.3), xE0 = xFim - nE * 0.5;
  for (let k = 0; k < nE; k++) bloco(xE0 + k * 0.5, PY - 0.05, zp - 1.1, xE0 + (k + 1) * 0.5, PY + (DY - PY) * (k + 1) / nE, zp + 1.1, ferro);
  bloco(xE0, PY, zp - 1.2, N0, DY + 1, zp - 1.1, ferro); bloco(xE0, PY, zp + 1.1, N0, DY + 1, zp + 1.2, ferro);
  bloco(xFim, PY - 0.25, zp - 1.1, N0, DY, zp + 1.1, ferro); // o pedaço entre a escada e o navio

  // ---- o navio de carga: o casco (paredes até o convés), a proa fina, o convés, a amurada e a ponte de comando
  bloco(N0, -6, Z0 + 6, N0 + 0.4, DY, Z1 - 8, casco);          // os lados do casco
  bloco(N1 - 0.4, -6, Z0 + 6, N1, DY, Z1 - 8, casco);
  bloco(N0, -6, Z0, N1, DY, Z0 + 6, casco);                      // a popa (reta)
  // a proa: vai afinando em degraus de caixas (cada uma mais estreita)
  for (let k = 0; k < 8; k++) { const f = k / 8, m = 7 * f; bloco(N0 + m, -6, Z1 - 8 + k, N1 - m, DY, Z1 - 7 + k, casco); }
  bloco(N0, DY - 0.4, Z0, N1, DY, Z1 - 8, conves);               // o convés
  bloco(N0, -0.3, Z0 + 0.2, N1, 0.3, Z1 - 8.2, casco, false);    // a faixa do casco na linha da água (só desenho)
  const amurada = (x0, z0, x1, z1) => bloco(x0, DY, z0, x1, DY + 1.0, z1, cinza);
  amurada(N0, Z0, N0 + 0.15, zp - 1.2); amurada(N0, zp + 1.2, N0 + 0.15, Z1 - 8);   // o lado do cais tem a passagem
  amurada(N1 - 0.15, Z0, N1, Z1 - 8); amurada(N0, Z0, N1, Z0 + 0.15);
  // a ponte de comando na popa, com janelas e uma chaminé
  bloco(N0 + 1, DY, Z0 + 1, N1 - 1, DY + 7, Z0 + 10, branco);
  bloco(N0 + 2, DY + 7, Z0 + 2, N1 - 2, DY + 9.5, Z0 + 8, branco);
  for (const zz of [Z0 + 10.02]) { const j = new THREE.Mesh(new THREE.PlaneGeometry(N1 - N0 - 4, 1.1), vidro); j.position.set((N0 + N1) / 2, DY + 8.4, zz - 2); grupo.add(j); }
  { const j = new THREE.Mesh(new THREE.PlaneGeometry(N1 - N0 - 3, 1.0), vidro); j.position.set((N0 + N1) / 2, DY + 5.4, Z0 + 10.03); grupo.add(j); }
  const cham = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 5, 16), casco); cham.position.set((N0 + N1) / 2, DY + 11, Z0 + 4); cham.castShadow = true; grupo.add(cham);
  // contêineres no convés (para se esconder dos guardas)
  const cores = [0x7a3a2a, 0x2a4a6a, 0x4a6a3a, 0x8a6a2a];
  [[N0 + 1.5, Z1 - 20], [N0 + 1.5, Z1 - 13.5], [N1 - 4, Z0 + 14], [N1 - 4, Z0 + 20.5]].forEach(([x, z], i) => {
    const mat = materialPBR('metal-pintado', { metros: 1, cor: cores[i], metal: true });
    bloco(x, DY, z, x + 2.5, DY + 2.6, z + 6, mat);
  });

  // ---- a casa da cela no convés: paredes de metal, a porta do lado do cais, uma lâmpada, e a cela com grades
  const C = { x0: N0 + 3.5, x1: N0 + 12.5, z0: zp + 2, z1: zp + 13 }, CH = 3.2, E = 0.25;
  const portaZ0 = (C.z0 + C.z1) / 2 - 1, portaZ1 = portaZ0 + 2;
  bloco(C.x0, DY, C.z0, C.x0 + E, DY + CH, portaZ0, cinza); bloco(C.x0, DY, portaZ1, C.x0 + E, DY + CH, C.z1, cinza);
  bloco(C.x0, DY + 2.2, portaZ0, C.x0 + E, DY + CH, portaZ1, cinza);
  bloco(C.x1 - E, DY, C.z0, C.x1, DY + CH, C.z1, cinza);
  bloco(C.x0, DY, C.z0, C.x1, DY + CH, C.z0 + E, cinza); bloco(C.x0, DY, C.z1 - E, C.x1, DY + CH, C.z1, cinza);
  bloco(C.x0 - 0.1, DY + CH, C.z0 - 0.1, C.x1 + 0.1, DY + CH + 0.2, C.z1 + 0.1, cinza);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), luz); lamp.position.set((C.x0 + C.x1) / 2 - 1.5, DY + CH - 0.2, (C.z0 + C.z1) / 2); grupo.add(lamp);
  const brilho = new THREE.PointLight(0xffe0a8, 6, 9, 1.6); brilho.position.copy(lamp.position).y -= 0.3; grupo.add(brilho);
  // a cela: a parede de grades (x = gx), com a porta de grades no meio
  let gx = C.x0 + 5.2, gz0 = C.z0 + E, gz1 = C.z1 - E;
  let celaPortaZ0 = (gz0 + gz1) / 2 - 0.6, celaPortaZ1 = celaPortaZ0 + 1.2;
  let celaY = DY, celaS = 1; // (a altura do chão da cela e para que lado fica a parte de dentro: +x ou -x)
  const barra = new THREE.CylinderGeometry(0.025, 0.025, CH - 0.1, 6);
  let grades = new THREE.Group(); grupo.add(grades);
  for (let z = gz0 + 0.12; z < gz1; z += 0.16) { if (z > celaPortaZ0 && z < celaPortaZ1) continue; const b = new THREE.Mesh(barra, ferro); b.position.set(gx, DY + (CH - 0.1) / 2, z); grades.add(b); }
  for (const y of [DY + 0.1, DY + 1.6, DY + CH - 0.15]) bloco(gx - 0.04, y - 0.04, gz0, gx + 0.04, y + 0.04, gz1, ferro, false);
  let solidosGrade = [{ min: V(gx - 0.08, DY, gz0), max: V(gx + 0.08, DY + CH, celaPortaZ0) }, { min: V(gx - 0.08, DY, celaPortaZ1), max: V(gx + 0.08, DY + CH, gz1) }];
  solidos.push(...solidosGrade);
  // a porta da cela: gira na dobradiça (em celaPortaZ0) quando abre
  let dobra = new THREE.Group(); dobra.position.set(gx, DY, celaPortaZ0); grupo.add(dobra);
  for (let z = 0.08; z < 1.2; z += 0.16) { const b = new THREE.Mesh(barra, ferro); b.position.set(0, (CH - 0.1) / 2, z); dobra.add(b); }
  for (const y of [0.1, 1.6, CH - 0.2]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.2), ferro); t.position.set(0, y, 0.6); dobra.add(t); }
  const fechadura = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.12), ferro); fechadura.position.set(-0.05, 1.1, 1.1); dobra.add(fechadura);
  let portaCela = { min: V(gx - 0.08, DY, celaPortaZ0), max: V(gx + 0.08, DY + CH, celaPortaZ1) };
  solidos.push(portaCela);
  // o banco dentro da cela, encostado na parede do fundo
  let bancoX = C.x1 - E - 0.55;
  let bancoVelho = bloco(bancoX - 0.25, DY, gz0 + 1.2, bancoX + 0.25, DY + 0.45, gz1 - 1.2, madeira);

  for (const c of caixas) { malhasSolidas.push(c); acertaveis.push(c); }

  // ---- a altura de onde se pisa: o cais, a escada, o convés (e o resto, o chão de verdade)
  const dentro = (x, z, a) => x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1;
  const AREAS = {
    cais: { x0: xIni, x1: xFim, z0: zp - 2, z1: zp + 2 },
    escada: { x0: xE0, x1: N0, z0: zp - 1.2, z1: zp + 1.2 },
    navio: { x0: N0, x1: N1, z0: Z0, z1: Z1 },
  };
  function alturaExt(x, z) {
    if (dentro(x, z, AREAS.escada)) return x > xFim ? DY : PY + (DY - PY) * Math.max(0, Math.min(1, (x - xE0) / (nE * 0.5)));
    if (dentro(x, z, AREAS.navio)) return DY;
    if (dentro(x, z, AREAS.cais)) return PY;
    return altura(x, z);
  }
  // em cima do cais ou do navio não é água (para não começar a nadar no convés)
  const sobreEstrutura = (x, z) => dentro(x, z, { x0: xIni - 6, x1: N1, z0: Math.min(zp - 3, Z0), z1: Math.max(zp + 3, Z1) }) && (dentro(x, z, AREAS.cais) || dentro(x, z, AREAS.escada) || dentro(x, z, AREAS.navio));

  // ---- os guardas do navio (roupa azul, os mesmos da praia): no convés e no começo do cais
  const guardas = [
    { x: N0 + 3, z: zp + 5, ang: -Math.PI / 2, acamp: 0 },
    { x: N0 + 6, z: Z0 + 13, ang: -Math.PI / 2, acamp: 0 },
    { x: N1 - 2.5, z: zp - 6, ang: -Math.PI / 2, acamp: 0 },
    { x: N0 + 6, z: Z1 - 11, ang: Math.PI, acamp: 0 },
    { x: xIni + 3, z: zp + 3.5, ang: -Math.PI / 2, acamp: 0 },
  ];

  // ---- a família
  const pai = pessoa(cena, 'pai', 'movimentos-pai'), mae = pessoa(cena, 'mae', 'movimentos-mae'), filho = pessoa(cena, 'filho', 'movimentos-filho');
  // a casa do pai: a cabana escondida nas montanhas. Ele fica no meio dela (um pouco para o lado da porta e longe
  // da mesa), olhando para a porta; atrás dele, um caixote para sentar
  const PORTA = [Math.sin(lar.ang), Math.cos(lar.ang)], LADO = [Math.cos(lar.ang), -Math.sin(lar.ang)];
  const casaPai = { x: lar.x + PORTA[0] * 0.5 + LADO[0] * 0.7, y: lar.y, z: lar.z + PORTA[1] * 0.5 + LADO[1] * 0.7, frente: PORTA, lado: LADO, meio: V(lar.x, lar.y, lar.z) };
  const ang0 = lar.ang;
  const banco = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.5), madeira);
  banco.position.set(casaPai.x - PORTA[0] * 0.75, casaPai.y + 0.225, casaPai.z - PORTA[1] * 0.75); banco.rotation.y = ang0; banco.castShadow = banco.receiveShadow = true; cena.add(banco);
  const posBanco = banco.position.clone();
  const cela = { aberta: false, abre: 0, pos: V(gx - 0.5, DY + 1.1, (celaPortaZ0 + celaPortaZ1) / 2), dentro: V((gx + bancoX) / 2, DY, (gz0 + gz1) / 2) };

  // o chão onde a família pisa: dentro de um navio grande (a parte de dentro), o chão de lá; fora, o de sempre
  let chaoExtra = () => null;
  const chaoDaFamilia = (x, z, y) => { const c = chaoExtra(x, z, y); return c === null ? alturaExt(x, z) : c; };
  // ---- a cela muda para dentro do porta-aviões da praia do leste (30/12/2026, pedido do dono): a cela nova é feita
  // lá (grades, porta, paredes e banco, retas com o mundo), e a cela velha, no navio de carga, some
  function levarCela({ x, y, z, s = 1 }) {
    for (const o of [grades, dobra, bancoVelho]) o.visible = false;
    for (const b of [...solidosGrade, portaCela]) { const i = solidos.indexOf(b); if (i >= 0) solidos.splice(i, 1); }
    const W = 4.6, L = 5.4, H = 3.1;
    celaS = s; celaY = y; gx = x; gz0 = z - L / 2; gz1 = z + L / 2;
    celaPortaZ0 = z - 0.6; celaPortaZ1 = z + 0.6; bancoX = x + s * (W - 0.55);
    const xa = Math.min(x, x + s * W), xb = Math.max(x, x + s * W);
    // paredes (fundo e lados) e teto
    bloco(Math.min(x + s * W, x + s * (W - 0.2)), y, gz0, Math.max(x + s * W, x + s * (W - 0.2)), y + H, gz1, cinza);
    bloco(xa, y, gz0 - 0.2, xb, y + H, gz0, cinza); bloco(xa, y, gz1, xb, y + H, gz1 + 0.2, cinza);
    bloco(xa, y + H, gz0 - 0.2, xb, y + H + 0.15, gz1 + 0.2, cinza);
    for (const c of caixas) if (!malhasSolidas.includes(c)) { malhasSolidas.push(c); acertaveis.push(c); }
    // as grades e a porta
    grades = new THREE.Group(); grupo.add(grades);
    const barra2 = new THREE.CylinderGeometry(0.025, 0.025, H - 0.1, 6);
    for (let zz = gz0 + 0.12; zz < gz1; zz += 0.16) { if (zz > celaPortaZ0 && zz < celaPortaZ1) continue; const b = new THREE.Mesh(barra2, ferro); b.position.set(x, y + (H - 0.1) / 2, zz); grades.add(b); }
    for (const yy of [y + 0.1, y + 1.6, y + H - 0.15]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, L), ferro); t.position.set(x, yy, z); grades.add(t); }
    solidosGrade = [{ min: V(x - 0.08, y, gz0), max: V(x + 0.08, y + H, celaPortaZ0) }, { min: V(x - 0.08, y, celaPortaZ1), max: V(x + 0.08, y + H, gz1) }];
    solidos.push(...solidosGrade);
    dobra = new THREE.Group(); dobra.position.set(x, y, celaPortaZ0); grupo.add(dobra);
    for (let zz = 0.08; zz < 1.2; zz += 0.16) { const b = new THREE.Mesh(barra2, ferro); b.position.set(0, (H - 0.1) / 2, zz); dobra.add(b); }
    for (const yy of [0.1, 1.6, H - 0.2]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.2), ferro); t.position.set(0, yy, 0.6); dobra.add(t); }
    const fech = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.12), ferro); fech.position.set(-0.05 * s, 1.1, 1.1); dobra.add(fech);
    portaCela = { min: V(x - 0.08, y, celaPortaZ0), max: V(x + 0.08, y + H, celaPortaZ1) };
    if (!cela.aberta) solidos.push(portaCela);
    // o banco e uma lâmpada dentro da cela
    bloco(bancoX - 0.25, y, gz0 + 1.2, bancoX + 0.25, y + 0.45, gz1 - 1.2, madeira);
    const lamp2 = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), luz); lamp2.position.set(x + s * W / 2, y + H - 0.25, z); grupo.add(lamp2);
    cela.pos.set(x - s * 0.5, y + 1.1, z); cela.dentro.set(x + s * W / 2, y, z);
    if (mae.modo === 'cela') reiniciarFamiliaNaCela();
  }
  function reiniciarFamiliaNaCela() {
    colocar(mae, bancoX - celaS * 0.15, (gz0 + gz1) / 2 - 0.7, -celaS * Math.PI / 2, celaY); mae.tocar('Sentado', 0);
    colocar(filho, bancoX - celaS * 0.15, (gz0 + gz1) / 2 + 0.7, -celaS * Math.PI / 2, celaY); filho.tocar('Sentado', 0);
  }
  function colocar(P, x, z, ang, y = null) { P.raiz.position.set(x, y ?? alturaExt(x, z), z); P.raiz.rotation.y = ang; P.raiz.visible = true; P.ultimo.copy(P.raiz.position); P.preso = 0; }
  function reiniciar() {
    colocar(pai, casaPai.x, casaPai.z, ang0, casaPai.y); pai.tocar('Idle', 0);
    // a mãe e o filho sentados no banco da cela, olhando para as grades
    colocar(mae, bancoX - celaS * 0.15, (gz0 + gz1) / 2 - 0.7, -celaS * Math.PI / 2, celaY); mae.tocar('Sentado', 0);
    colocar(filho, bancoX - celaS * 0.15, (gz0 + gz1) / 2 + 0.7, -celaS * Math.PI / 2, celaY); filho.tocar('Sentado', 0);
    mae.modo = filho.modo = 'cela'; pai.modo = 'casa';
    cela.aberta = false; cela.abre = 0; dobra.rotation.y = 0;
    for (const b of solidosGrade) if (!solidos.includes(b)) solidos.push(b);
    if (!solidos.includes(portaCela)) solidos.push(portaCela);
  }
  Promise.all([pai.carregado, mae.carregado, filho.carregado]).then(() => reiniciar());
  reiniciar();

  function abrirCela() {
    if (cela.aberta) return;
    cela.aberta = true;
    const i = solidos.indexOf(portaCela); if (i >= 0) solidos.splice(i, 1);
    for (const P of [mae, filho]) { P.modo = 'levanta'; P.tLev = 0; P.tocar('Idle', 0.5); }
  }

  // ---- seguir você: cada um fica a uma distância (a mãe mais perto), andando ou correndo, sem atravessar as coisas
  const R = 0.28;
  function soltar(p, y) {
    for (const b of solidos) {
      if (b.max.x < p.x - 1 || b.min.x > p.x + 1 || b.max.z < p.z - 1 || b.min.z > p.z + 1) continue;
      if (b.max.y <= y + 0.45 || b.min.y >= y + 1.6) continue;
      const cx = Math.max(b.min.x, Math.min(p.x, b.max.x)), cz = Math.max(b.min.z, Math.min(p.z, b.max.z));
      const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d > 1e-6) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); }
      else { const op = [p.x - b.min.x, b.max.x - p.x, p.z - b.min.z, b.max.z - p.z]; const k = op.indexOf(Math.min(...op)); if (k === 0) p.x = b.min.x - R; else if (k === 1) p.x = b.max.x + R; else if (k === 2) p.z = b.min.z - R; else p.z = b.max.z + R; }
    }
  }
  const p0 = V(0, 0, 0);
  function seguir(P, dt, j, dist, escondido) {
    const r = P.raiz.position;
    if (escondido) { P.raiz.visible = false; return; }
    const longe = Math.hypot(j.x - r.x, j.z - r.z);
    // ficou para trás demais (ou estava escondido: no carro, nadando): aparece logo atrás de você
    if (!P.raiz.visible || longe > 24 || P.preso > 3) {
      const a = Math.atan2(r.x - j.x, r.z - j.z) || 0;
      colocar(P, j.x + Math.sin(a) * dist * 0.8, j.z + Math.cos(a) * dist * 0.8, a + Math.PI);
      P.raiz.position.y = Math.max(chaoDaFamilia(P.raiz.position.x, P.raiz.position.z, j.y), j.y - 0.2);
      return;
    }
    const falta = longe - dist;
    const quer = falta > 0.3 ? Math.min(6.2, 1.3 + falta * 1.6) : 0;
    P.vel += (quer - P.vel) * Math.min(1, dt * 4);
    if (P.vel > 0.1) {
      p0.set(r.x + (j.x - r.x) / longe * P.vel * dt, 0, r.z + (j.z - r.z) / longe * P.vel * dt);
      soltar(p0, r.y);
      r.x = p0.x; r.z = p0.z;
      P.olharPara(j.x, j.z);
    }
    r.y += (chaoDaFamilia(r.x, r.z, r.y) - r.y) * Math.min(1, dt * 12);
    if (P.vel < 0.3) P.tocar('Idle'); else if (P.vel < 2.6) P.tocar('Walk', 0.3, Math.max(0.6, P.vel / 1.4)); else P.tocar('Run', 0.3, Math.max(0.8, P.vel / 3.8));
    // preso: queria andar e quase não saiu do lugar
    if (falta > 1.5 && Math.hypot(r.x - P.ultimo.x, r.z - P.ultimo.z) < dt * 0.4) P.preso += dt; else P.preso = Math.max(0, P.preso - dt);
    P.ultimo.copy(r);
  }

  function atualizar(dt, { jogador, escondido, camera }) {
    // a porta da cela abrindo
    if (cela.aberta && cela.abre < 1) { cela.abre = Math.min(1, cela.abre + dt * 1.5); dobra.rotation.y = -cela.abre * 1.7 * celaS; }
    for (const P of [mae, filho]) {
      if (P.modo === 'levanta') {
        P.tLev += dt;
        if (P.tLev > 0.6) { P.raiz.position.x = celaS > 0 ? Math.min(P.raiz.position.x, bancoX - 0.6) : Math.max(P.raiz.position.x, bancoX + 0.6); P.modo = 'segue'; }
      } else if (P.modo === 'segue') seguir(P, dt, jogador, P === mae ? 1.8 : 2.7, escondido);
    }
    // os movimentos só são calculados de perto (como as outras pessoas)
    for (const P of [pai, mae, filho]) {
      if (!P.pronto || !P.raiz.visible) continue;
      const d = camera ? P.raiz.position.distanceTo(camera.position) : 0;
      if (d < 90) P.mixer.update(dt);
    }
    grupo.visible = !camera || Math.hypot(camera.position.x, camera.position.z) > 380;
  }

  return {
    pai, mae, filho, casaPai, ang0, posBanco, cela, abrirCela, alturaExt, sobreEstrutura, guardas, atualizar, reiniciar, colocar,
    navio: V((N0 + N1) / 2, DY, zp), grupo, levarCela, set chaoExtra(f) { chaoExtra = f; },
  };
}
