// Casas destruídas (feitas pelo código, como o prédio): casas de 1 ou 2 andares de uma cidade em guerra.
// Como são as casas destruídas de verdade (fotos de cidades depois de bombardeios e incêndios):
// - as paredes de tijolo ou de reboco ficam de pé em partes, com um pedaço caído até perto do chão e a beirada
//   em "degraus" quebrados; as janelas sem vidro e a porta arrancada;
// - o telhado de telha de barro afunda num buraco onde as vigas de madeira ficam aparecendo, umas quebradas;
//   numa casa queimada o telhado some quase todo e só sobram vigas pretas;
// - o piso de cima cai num canto, inclinado até o chão; o que caiu vira montes de entulho (dentro e fora),
//   com tijolos soltos espalhados; marcas de queimado em volta das janelas e dos buracos;
// - os móveis ficam tombados lá dentro, e as coisas soltas dá para pegar (como no prédio).
// Cada casa tem a sua "semente": o tamanho, os andares, a cor, o lado da porta, a parte que caiu, o buraco no
// telhado, o entulho e os móveis mudam de uma casa para outra.
// Texturas: as do prédio (tijolo, reboco, concreto e entulho, Poly Haven, CC0), a madeira das vigas e o telhado
// "Clay Roof Tiles" (Poly Haven, CC0), em texturas/.
import * as THREE from 'three';
import { desgastar, materialPBR } from './pbr.js';
import { texturaConcreto } from './texturasCanvas.js';
import { mergeGeometries } from '../vendor/three-extras.min.js';
import { sorteio, carregarModelos } from './predio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ANDAR = 2.9, PAREDE = 0.26;
const cacheTex = new Map();
function foto(arq, cor) {
  if (!cacheTex.has(arq)) {
    const t = new THREE.TextureLoader().load(arq);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    cacheTex.set(arq, t);
  }
  return cacheTex.get(arq);
}

// os móveis e as coisas (do arquivo do prédio): sólidos (não dá para pegar) e soltos (dá para pegar)
const MOVEIS = ['Sofa_01', 'metal_office_desk', 'SchoolDesk_01'];
const SOLTAS = ['trashbag', 'cardboard_box_01', 'old_tyre', 'television_02', 'SchoolChair_01']; // as versões leves
const NOMES = {
  trashbag: 'Saco de lixo', cardboard_box_01: 'Caixa de papelão', plastic_crate_01: 'Caixote de plástico', old_tyre: 'Pneu velho',
  television_02: 'Televisão velha', metal_trash_can: 'Lata de lixo', SchoolChair_01: 'Cadeira da escola', WoodenChair_01: 'Cadeira de madeira',
};
const TOMBO = { 'em pé': [0, 0], deitado: [0, Math.PI / 2], virado: [Math.PI, 0], costas: [-Math.PI / 2, 0], frente: [Math.PI / 2, 0] };

/**
 * Uma casa destruída. op: x, z (o meio), semente, largura e fundo (opcionais), andares (1 ou 2), porta ('-x', '+x',
 * '-z' ou '+z': o lado da frente), queimada (true: telhado quase todo caído).
 */
export function criarCasa(cena, solidos, malhasSolidas, op) {
  const rnd = sorteio(op.semente || 1);
  const larg = op.largura ?? 7 + Math.round(rnd() * 3), fundo = op.fundo ?? 6 + Math.round(rnd() * 2);
  const andares = op.andares ?? (rnd() < 0.45 ? 2 : 1);
  // laje: um prédio pequeno de 3 ou 4 andares, de telhado reto (a laje de concreto), com uma mureta em volta
  const laje = op.laje ?? andares >= 3;
  const queimada = op.queimada ?? rnd() < 0.25;
  const X0 = op.x - larg / 2, X1 = op.x + larg / 2, Z0 = op.z - fundo / 2, Z1 = op.z + fundo / 2;
  const ALTO = andares * ANDAR + 0.2; // onde começa o telhado
  const MURETA = laje ? 0.9 : 0; // a mureta em volta da laje de cima
  const grupo = new THREE.Group(); grupo.name = 'casa'; cena.add(grupo);
  const malhas = [], pegaveis = [];

  // ---- materiais: tijolo ou reboco pintado por fora (cada casa com a sua cor), reboco por dentro
  // (01/01/2027, a foto de referência do dono) quase todas de reboco e concreto cor de areia e cinza claro, como
  // as cidades de guerra do Oriente Médio; poucas de tijolo à mostra
  const reboco = rnd() < 0.85;
  const CORES = [0xd6ccba, 0xcfc4b0, 0xc4baa8, 0xd9d0bf, 0xbdb4a4, 0xcbc2b2];
  // (01/01/2027) as paredes com as fotos escaneadas de reboco de verdade (Poly Haven, CC0), em cinza claro como a
  // foto de referência: o reboco gasto e, em parte das casas, o reboco quebrado
  const matConcreto = (tom, deFora) => {
    const sorte = rnd(); // (o sorteio fica igual: a forma das casas não muda e a luz calculada no Blender continua valendo)
    // (02/01/2027, as fotos "Hidden Alley" do Poly Haven) parte das casas com tijolo vermelho escaneado, puro ou com
    // remendos de reboco; escolhido pelo lugar da casa, sem gastar sorteio
    const h = Math.abs(Math.sin(op.x * 12.9898 + op.z * 78.233) * 43758.5453) % 1;
    // (02/01/2027, a foto de referência com o M4: concreto cor de areia com remendos de tijolo à mostra)
    if (deFora && h < 0.1) {
      const mp = materialPBR('tijolo-reboco', { metros: 1.6, cor: new THREE.Color(0xc9c0b6), relevo: 1.2 }); mp.userData.metros = 1.6; return mp;
    }
    const nome = sorte < 0.15 ? 'parede-quebrada' : 'reboco-gasto';
    const cor = new THREE.Color(tom).lerp(new THREE.Color(0xe2d6c0), 0.85); // (02/01/2027: o concreto claro cor de areia da referência)
    const mp = materialPBR(nome, { metros: 2.2, cor, relevo: 1.3 }); mp.userData.metros = 2.2; return mp;
    // (o concreto desenhado pelo jogo, de antes, fica como reserva)
    // eslint-disable-next-line no-unreachable
    const T = texturaConcreto(0xcdc3b0);
    const m = new THREE.MeshStandardMaterial({ map: T.map, bumpMap: T.bumpMap, bumpScale: 2.2, roughnessMap: T.roughnessMap, roughness: 1, metalness: 0, vertexColors: true, color: new THREE.Color(tom).multiplyScalar(1 / 0.8) });
    m.userData.metros = 3; return m;
  };
  const matFoto = (arq, metros, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ map: foto(arq + '-cor.jpg', true), normalMap: foto(arq + '-relevo.jpg', false), roughness: 0.93, metalness: 0, vertexColors: true, ...extra });
    m.userData.metros = metros; return m;
  };
  const M = {
    // (01/01/2027) o concreto de fora e de dentro é desenhado pelo jogo (texturasCanvas.js): manchas, água escorrida,
    // rachaduras, lascas e pedaços do reboco caídos com os tijolos aparecendo; 3 m por repetição, com relevo e aspereza
    fora: matConcreto(CORES[Math.floor(rnd() * CORES.length)], true), // (02/01/2027: todas de concreto, como a foto de referência; o sorteio do reboco ficou, sem uso)
    dentro: matConcreto(0xc9c0b0),
    chao: matFoto('modelos/predio/chao', 5),
    teto: matFoto('modelos/predio/teto', 2.7),
    entulho: matFoto('modelos/predio/entulho', 2, { color: 0x9c9284 }),
    tijolo: matFoto('modelos/predio/parede-fora', 1.5, { color: 0xc8b8ac }),
    telhado: matFoto('texturas/telhado', 4, { roughnessMap: foto('texturas/telhado-arm.jpg', false), roughness: 1 }),
    madeira: matFoto('texturas/madeira', 1.2, { roughnessMap: foto('texturas/madeira-arm.jpg', false), roughness: 1, color: 0x8a7464 }),
  };
  M.entulho.normalScale = new THREE.Vector2(1.2, 1.2);
  // manchas, poeira em cima e partes mais gastas em tudo (o mesmo desgaste das outras coisas)
  for (const k of ['fora', 'dentro', 'entulho', 'tijolo']) if (!M[k].name.startsWith('pbr-')) desgastar(M[k], { metalico: false, escala: 0.6 }); // (as de foto escaneada já têm o desgaste delas)

  // ---- blocos: cada caixa vai para o "balde" do seu material; no fim cada balde vira uma peça só
  const baldes = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  // centro e tamanho de cada lado da caixa (para a foto ficar no tamanho de verdade)
  function bloco(mat, lx, ly, lz, pos, rot = null, { tom = 1, solida = false } = {}) {
    const g = new THREE.BoxGeometry(lx, ly, lz);
    const uv = g.attributes.uv, k = 1 / mat.userData.metros, ox = rnd() * 7, oy = rnd() * 7;
    const DIM = [[lz, ly], [lz, ly], [lx, lz], [lx, lz], [lx, ly], [lx, ly]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * DIM[f][0] * k + ox, uv.getY(i) * DIM[f][1] * k + oy); }
    // um tom diferente em cada caixa (sujeira, sol, fumaça)
    const t = tom * (0.82 + rnd() * 0.22), cor = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) cor.set([t, t * (0.98 + rnd() * 0.02), t * (0.95 + rnd() * 0.04)], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    m4.compose(pos, rot ? q.setFromEuler(e.set(rot[0], rot[1], rot[2], 'YXZ')) : q.identity(), V(1, 1, 1));
    g.applyMatrix4(m4);
    if (!baldes.has(mat)) baldes.set(mat, []);
    baldes.get(mat).push(g);
    if (solida) solidos.push({ min: V(pos.x - lx / 2, pos.y - ly / 2, pos.z - lz / 2), max: V(pos.x + lx / 2, pos.y + ly / 2, pos.z + lz / 2) });
  }

  // ---- as paredes: em tiras de 1 m; cada tira tem a altura dela (mais baixa onde a parede caiu) e os vãos
  // de porta e janela. A porta fica no lado da frente; a parte que caiu, num lado sorteado.
  const PORTAS = ['-x', '+x', '-z', '+z'];
  const frente = op.porta || PORTAS[Math.floor(rnd() * 4)];
  const ladoCaido = rnd() < 0.6 ? frente : PORTAS[Math.floor(rnd() * 4)]; // quase sempre o estrago se vê da rua
  const caidoMeio = 0.25 + rnd() * 0.5, caidoRaio = 1.8 + rnd() * 1.8, caidoFundo = 0.7 + rnd() * 0.25;
  // às vezes uma segunda parte caída, menor, em outro lado
  const ladoCaido2 = rnd() < 0.6 ? PORTAS[Math.floor(rnd() * 4)] : null, caido2Meio = 0.2 + rnd() * 0.6, caido2Raio = 1.0 + rnd() * 1.2;
  const queimas = []; // onde a parede escurece (fumaça das janelas e do buraco)
  // as 4 paredes: eixo ao longo dela, a posição fixa e o lado de fora
  const PAREDES = [
    { nome: '-z', eixo: 'x', fixo: Z0 + PAREDE / 2, a0: X0, a1: X1, fora: -1 },
    { nome: '+z', eixo: 'x', fixo: Z1 - PAREDE / 2, a0: X0, a1: X1, fora: 1 },
    { nome: '-x', eixo: 'z', fixo: X0 + PAREDE / 2, a0: Z0 + PAREDE, a1: Z1 - PAREDE, fora: -1 },
    { nome: '+x', eixo: 'z', fixo: X1 - PAREDE / 2, a0: Z0 + PAREDE, a1: Z1 - PAREDE, fora: 1 },
  ];
  const cumeEmX = larg >= fundo; // a cumeeira (o alto do telhado) vai ao longo do lado maior
  const caida = 0.6; // o telhado inclinado sobe 0,6 m por metro (uns 31 graus)
  const janelas = [], portas = [];
  for (const W of PAREDES) {
    const comp = W.a1 - W.a0, n = Math.max(1, Math.round(comp));
    const passo = comp / n;
    const empena = !laje && (W.eixo === 'x') !== cumeEmX; // as paredes das pontas sobem em triângulo até a cumeeira
    // os vãos: janelas a cada 2 tiras (menos nas pontas), a porta no meio da frente
    const vaos = new Map(); // índice da tira -> lista de [y0, y1]
    for (let i = 1; i < n - 1; i += 2) for (let k = 0; k < andares; k++) {
      if (W.nome === frente && k === 0 && i === Math.floor(n / 2)) continue;
      if (rnd() < 0.8) {
        (vaos.get(i) || vaos.set(i, []).get(i)).push([k * ANDAR + 0.95, k * ANDAR + 2.1]); queimas.push({ W, i, y: k * ANDAR + 2.1 });
        // (01/01/2027) cada janela fica anotada (onde é e para onde dá), para os detalhes da fachada: tábuas
        // pregadas, aparelhos de ar-condicionado e varandas (src/fachadas.js)
        const a = W.a0 + (i + 0.5) * (comp / n);
        janelas.push({ x: W.eixo === 'x' ? a : W.fixo, z: W.eixo === 'x' ? W.fixo : a, y: k * ANDAR + 1.52, nx: W.eixo === 'x' ? 0 : W.fora, nz: W.eixo === 'x' ? W.fora : 0, larg: comp / n, andar: k, frente: W.nome === frente });
      }
    }
    if (W.nome === frente) { const i = Math.floor(n / 2); vaos.set(i, [[0, 2.15]]); }
    // (01/01/2027) a porta também fica anotada: o estrago (marcas de tiro, buracos) não pode cair em cima de um vão
    if (W.nome === frente) { const i = Math.floor(n / 2), ap = W.a0 + (i + 0.5) * (comp / n); portas.push({ x: W.eixo === 'x' ? ap : W.fixo, z: W.eixo === 'x' ? W.fixo : ap, y0: 0, y1: 2.15, nx: W.eixo === 'x' ? 0 : W.fora, nz: W.eixo === 'x' ? W.fora : 0, larg: comp / n }); }
    let anterior = null;
    W.topos = []; W.passo = passo; W.n = n;
    for (let i = 0; i < n; i++) {
      const a = W.a0 + (i + 0.5) * passo, u = (a - W.a0) / comp;
      let topo = ALTO + MURETA;
      if (empena) { const meio = cumeEmX ? fundo / 2 : larg / 2; topo += Math.max(0, (meio - Math.abs(a - (W.eixo === 'x' ? op.x : op.z))) * caida); }
      // a parte que caiu: a beirada desce até perto do chão, em degraus
      if (W.nome === ladoCaido) {
        const d = Math.abs(u - caidoMeio) * comp;
        if (d < caidoRaio) topo = Math.min(topo, ALTO * (1 - caidoFundo * (1 - d / caidoRaio)) - rnd() * 0.5);
      }
      if (W.nome === ladoCaido2 && W.nome !== ladoCaido) {
        const d = Math.abs(u - caido2Meio) * comp;
        if (d < caido2Raio) topo = Math.min(topo, ALTO * (0.45 + 0.4 * d / caido2Raio) - rnd() * 0.4);
      }
      if (queimada) topo -= rnd() * 0.9;
      topo -= rnd() < 0.3 ? rnd() * 0.35 : 0;
      // os pedaços de pé da tira (do chão ao topo, menos os vãos)
      const partes = []; let y = 0;
      for (const [v0, v1] of (vaos.get(i) || []).sort((p, r) => p[0] - r[0])) { if (v0 > y + 0.05 && v0 < topo) partes.push([y, Math.min(v0, topo)]); y = Math.max(y, v1); }
      if (topo > y + 0.05) partes.push([y, topo]);
      W.topos.push(topo);
      const chave = JSON.stringify(partes.map((p) => p.map((v) => v.toFixed(2))));
      for (const [y0, y1] of partes) {
        const h = y1 - y0, c = y0 + h / 2;
        // por fora a foto da parede de fora, por dentro o reboco (duas metades da grossura)
        for (const [mat, des] of [[M.fora, W.fora * PAREDE / 4], [M.dentro, -W.fora * PAREDE / 4]]) {
          const pos = W.eixo === 'x' ? V(a, c, W.fixo + des) : V(W.fixo + des, c, a);
          const queimado = queimada || queimas.some((Q) => Q.W === W && Math.abs(Q.i - i) <= 1 && y1 > Q.y - 0.4);
          if (W.eixo === 'x') bloco(mat, passo + 0.002, h, PAREDE / 2, pos, null, { tom: queimado && mat === M.fora ? 0.55 : 1 });
          else bloco(mat, PAREDE / 2, h, passo + 0.002, pos, null, { tom: queimado && mat === M.fora ? 0.55 : 1 });
        }
      }
      // a parte sólida: tiras vizinhas iguais viram uma caixa só (menos caixas para a física)
      if (anterior && anterior.chave === chave) {
        for (const s of anterior.caixas) { if (W.eixo === 'x') s.max.x = a + passo / 2; else s.max.z = a + passo / 2; }
      } else {
        const caixas = partes.map(([y0, y1]) => (W.eixo === 'x'
          ? { min: V(a - passo / 2, y0, W.fixo - PAREDE / 2), max: V(a + passo / 2, y1, W.fixo + PAREDE / 2) }
          : { min: V(W.fixo - PAREDE / 2, y0, a - passo / 2), max: V(W.fixo + PAREDE / 2, y1, a + passo / 2) }));
        for (const s of caixas) solidos.push(s);
        anterior = { chave, caixas };
      }
    }
  }

  // ---- (02/01/2027, a foto de referência) a faixa da laje que sai da parede em cada andar e em cima, como nos
  // prédios de concreto; só onde a parede ainda está de pé. E antenas em cima de parte dos prédios.
  if (laje) {
    for (const W of PAREDES) {
      for (let k = 1; k <= andares; k++) {
        const yb = k * ANDAR + (k === andares ? 0.1 : 0), alto = k === andares ? 0.3 : 0.24, sai = 0.14;
        let ini = -1;
        for (let i = 0; i <= W.n; i++) {
          const dePe = i < W.n && W.topos[i] > yb + alto * 0.5;
          if (dePe && ini < 0) ini = i;
          if (!dePe && ini >= 0) {
            const a0 = W.a0 + ini * W.passo - (ini === 0 ? 0.14 : 0), a1 = W.a0 + i * W.passo + (i === W.n ? 0.14 : 0);
            const c = (a0 + a1) / 2, L = a1 - a0, f = W.fixo + W.fora * (PAREDE / 2 + sai / 2 - 0.02);
            if (W.eixo === 'x') bloco(M.dentro, L, alto, sai + PAREDE * 0.2, V(c, yb, f), null, { tom: 0.95 });
            else bloco(M.dentro, sai + PAREDE * 0.2, alto, L, V(f, yb, c), null, { tom: 0.95 });
            ini = -1;
          }
        }
      }
    }
    const nAnt = rnd() < 0.5 ? 1 + Math.floor(rnd() * 2) : 0;
    for (let k = 0; k < nAnt; k++) {
      const ax = X0 + 1 + rnd() * (larg - 2), az = Z0 + 1 + rnd() * (fundo - 2), ha = 2 + rnd() * 1.5;
      bloco(M.madeira, 0.05, ha, 0.05, V(ax, ALTO + ha / 2, az), null, { tom: 0.35 });
      for (let b = 0; b < 3; b++) bloco(M.madeira, 0.9 - b * 0.2, 0.03, 0.03, V(ax, ALTO + ha - 0.25 - b * 0.3, az), [0, rnd() * 3, 0], { tom: 0.35 });
    }
  }

  // ---- o chão de dentro e o piso de cima (com o canto que caiu, inclinado até o chão)
  bloco(M.chao, larg - PAREDE * 2, 0.06, fundo - PAREDE * 2, V(op.x, 0.03, op.z));
  // os pisos de cima: num deles um canto caiu, inclinado até o piso de baixo; a laje do alto tem um buraco
  const xi0 = X0 + PAREDE, xi1 = X1 - PAREDE, zi0 = Z0 + PAREDE, zi1 = Z1 - PAREDE;
  const andarCaido = 1 + Math.floor(rnd() * Math.max(1, andares - 1));
  function piso(y, caiu, ehTeto) {
    const bx = rnd() < 0.5 ? -1 : 1, bz = rnd() < 0.5 ? -1 : 1;           // o canto que caiu
    const hx = 2.2 + rnd() * 1.5, hz = 2.0 + rnd() * 1.4;               // o tamanho do buraco
    const xb = bx < 0 ? xi0 + hx : xi1 - hx, zb = bz < 0 ? zi0 + hz : zi1 - hz; // onde o buraco termina
    const L = 0.22, tom = ehTeto ? 0.8 : 1;
    const placa = (x0, x1, z0, z1) => { if (x1 - x0 < 0.1 || z1 - z0 < 0.1) return; bloco(M.teto, x1 - x0, L, z1 - z0, V((x0 + x1) / 2, y - L / 2, (z0 + z1) / 2), null, { solida: true, tom }); };
    if (!caiu) { placa(xi0, xi1, zi0, zi1); return; }
    // a laje em 2 pedaços, em volta do canto que caiu
    if (bx < 0) { placa(xb, xi1, zi0, zi1); placa(xi0, xb, bz < 0 ? zb : zi0, bz < 0 ? zi1 : zb); }
    else { placa(xi0, xb, zi0, zi1); placa(xb, xi1, bz < 0 ? zb : zi0, bz < 0 ? zi1 : zb); }
    // o pedaço que caiu, inclinado do buraco até o piso de baixo
    const cx = bx < 0 ? xi0 + hx / 2 : xi1 - hx / 2, cz = bz < 0 ? zi0 + hz / 2 : zi1 - hz / 2;
    bloco(M.teto, hx * 0.95, L, Math.hypot(hz, ANDAR) * 0.9, V(cx, y - ANDAR / 2, cz), [Math.atan2(ANDAR, hz) * -bz, rnd() * 0.2 - 0.1, 0]);
    // é sólido: uma rampa de degraus baixos (dá para subir por ele até o andar de cima, e não dá para atravessar)
    const nD = Math.ceil(ANDAR / 0.3);
    for (let k = 0; k < nD; k++) {
      const t0 = k / nD, t1 = (k + 1) / nD, z0 = cz - bz * hz * 0.45 + bz * t0 * hz * 0.9, z1 = cz - bz * hz * 0.45 + bz * t1 * hz * 0.9;
      solidos.push({ min: V(cx - hx * 0.47, y - ANDAR, Math.min(z0, z1)), max: V(cx + hx * 0.47, y - ANDAR + ANDAR * t1, Math.max(z0, z1)) });
    }
    if (y - ANDAR < 0.5) monte(cx, cz, hx * 0.5, hz * 0.5, 0.9);
  }
  for (let k = 1; k < andares; k++) piso(k * ANDAR, k === andarCaido, false);
  if (laje) piso(ALTO, true, true);

  // ---- o telhado: duas águas de telha de barro, com um buraco onde as vigas aparecem (ou quase nada, queimada)
  // Cada peça é medida ao longo da água do telhado: s = 0 na cumeeira (o alto), s = S no beiral (a ponta de baixo).
  const meio = cumeEmX ? fundo / 2 : larg / 2, comp = cumeEmX ? larg : fundo;
  const subida = meio * caida, ang = Math.atan(caida), S = (meio + 0.35) / Math.cos(ang); // o beiral passa 35 cm da parede
  const cume = ALTO + subida;
  // uma peça da água "lado" (-1 ou 1), na posição "a" ao longo da cumeeira, de s0 a s1, com a grossura "g"
  function naAgua(mat, lado, a, largura, s0, s1, g, tom = 1) {
    const sc = (s0 + s1) / 2, h = lado * sc * Math.cos(ang), y = cume - sc * Math.sin(ang) - g / 2;
    const pos = cumeEmX ? V(op.x + a, y, op.z + h) : V(op.x + h, y, op.z + a);
    if (cumeEmX) bloco(mat, largura, g, s1 - s0, pos, [lado * ang, 0, 0], { tom });
    else bloco(mat, s1 - s0, g, largura, pos, [0, 0, -lado * ang], { tom });
  }
  // o buraco no telhado fica, quase sempre, na água virada para a frente da casa
  const aguaDaFrente = (cumeEmX && frente[1] === 'z') || (!cumeEmX && frente[1] === 'x') ? (frente[0] === '+' ? 1 : -1) : 0;
  const buracoMeio = (rnd() * 0.6 - 0.3) * comp, buracoRaio = 1.8 + rnd() * 1.6, buracoLado = aguaDaFrente && rnd() < 0.75 ? aguaDaFrente : (rnd() < 0.5 ? -1 : 1);
  const noBuraco = (lado, a, folga = 0) => queimada || (lado === buracoLado && Math.abs(a - buracoMeio) < buracoRaio + folga);
  for (const lado of (laje ? [] : [-1, 1])) {
    const nTiras = Math.max(2, Math.round(comp + 0.6)), t = (comp + 0.6) / nTiras;
    for (let i = 0; i < nTiras; i++) {
      const a = -comp / 2 - 0.3 + (i + 0.5) * t;
      if (queimada ? rnd() < 0.85 : noBuraco(lado, a)) continue;
      // na beirada do buraco as telhas quebram: fica só a parte de baixo
      const s0 = noBuraco(lado, a, 1) ? S * (0.3 + rnd() * 0.4) : 0;
      naAgua(M.telhado, lado, a, t + 0.01, s0, S, 0.09);
    }
    // as vigas (caibros) de madeira a cada 60 cm: aparecem no buraco (e na casa queimada); umas quebradas
    for (let a = -comp / 2 + 0.2; a <= comp / 2 - 0.2; a += 0.6) {
      if (!noBuraco(lado, a, 0.3) || rnd() < 0.2) continue;
      const s1 = rnd() < 0.3 ? S * (0.35 + rnd() * 0.4) : S - 0.3; // quebrada: fica presa só na cumeeira
      naAgua(M.madeira, lado, a, 0.09, 0, s1, 0.16, queimada ? 0.3 : 0.9);
    }
  }
  // a cumeeira (a viga do alto) e um pedaço do telhado caído dentro da casa
  if (!laje && (!queimada || rnd() < 0.5)) {
    const pos = V(op.x, cume - 0.12, op.z), cc = comp * (queimada ? 0.6 : 1);
    if (cumeEmX) bloco(M.madeira, cc, 0.2, 0.14, pos, null, { tom: queimada ? 0.3 : 0.8 });
    else bloco(M.madeira, 0.14, 0.2, cc, pos, null, { tom: queimada ? 0.3 : 0.8 });
  }
  {
    const dl = buracoLado * meio * 0.45;
    const pos = cumeEmX ? V(op.x + buracoMeio, 0.9, op.z + dl) : V(op.x + dl, 0.9, op.z + buracoMeio);
    bloco(laje ? M.teto : M.telhado, 2.2, laje ? 0.22 : 0.09, 2.6, pos, [0.55 * (rnd() < 0.5 ? 1 : -1), rnd() * 3, 0.3]);
    solidos.push({ min: V(pos.x - 1.1, 0, pos.z - 1.1), max: V(pos.x + 1.1, 1.6, pos.z + 1.1) }); // o pedaço caído do telhado é sólido
  }

  // ---- montes de entulho (em camadas de 35 cm: dá para subir andando) e tijolos soltos
  function monte(cx, cz, rx, rz, alto) {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = 0.85 + rnd() * 0.3; x *= rx * r; z *= rz * r; y = Math.max(0, y) * alto * r - 0.05;
      p.setXYZ(i, x + cx, y, z + cz); uv[i * 2] = (x + cx) / 2; uv[i * 2 + 1] = (z + cz + y) / 2;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const cor = new Float32Array(p.count * 3).fill(0.85); g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    g.computeVertexNormals();
    if (!baldes.has(M.entulho)) baldes.set(M.entulho, []);
    baldes.get(M.entulho).push(g.index ? g.toNonIndexed() : g);
    for (let k = 0; k < Math.floor(alto / 0.35); k++) {
      const f = 1 - (k + 1) / (alto / 0.35 + 1);
      solidos.push({ min: V(cx - rx * f, 0, cz - rz * f), max: V(cx + rx * f, (k + 1) * 0.35 * 0.9, cz + rz * f) });
    }
    for (let i = 0; i < 18; i++) {
      const a = rnd() * Math.PI * 2, r = 0.3 + rnd() * 1.4;
      bloco(M.tijolo, 0.22, 0.07, 0.11, V(cx + Math.cos(a) * rx * r, 0.035 + rnd() * 0.05, cz + Math.sin(a) * rz * r), [rnd() * 0.3, rnd() * 3, rnd() * 0.3]);
    }
  }
  // fora, do lado da parede que caiu; e dentro, embaixo do buraco do telhado
  {
    const W = PAREDES.find((P) => P.nome === ladoCaido), comp2 = W.a1 - W.a0, a = W.a0 + caidoMeio * comp2;
    const fora = W.fixo + W.fora * (1.2 + rnd() * 0.6), dentro = W.fixo - W.fora * 1.3;
    if (W.eixo === 'x') { monte(a, fora, caidoRaio * 0.9, 1.4, 0.8 + rnd() * 0.5); monte(a, dentro, caidoRaio * 0.6, 0.9, 0.5); }
    else { monte(fora, a, 1.4, caidoRaio * 0.9, 0.8 + rnd() * 0.5); monte(dentro, a, 0.9, caidoRaio * 0.6, 0.5); }
  }

  // ---- uma peça para cada material (leve para o jogo)
  for (const [mat, lista] of baldes) {
    const g = mergeGeometries(lista.map((x) => (x.index ? x.toNonIndexed() : x)));
    const m = new THREE.Mesh(g, mat);
    m.castShadow = true; m.receiveShadow = true;
    grupo.add(m); malhas.push(m);
    if (mat !== M.telhado && mat !== M.madeira) malhasSolidas.push(m);
  }

  // ---- móveis e coisas soltas, cada casa com os seus
  // os móveis ficam num grupo só deles, para o jogo esconder de longe (src/main.js, esconderCasasLonge)
  const detalhes = new THREE.Group(); detalhes.name = 'moveis'; grupo.add(detalhes);
  function carregar() {
    return carregarModelos().then(({ modelos, leves }) => {
      const JEITOS = Object.keys(TOMBO);
      const lista = [];
      const nMoveis = (op.poucas ? 0 : 1) + Math.floor(rnd() * (op.poucas ? 2 : 3)), nSoltas = op.poucas ? 1 + Math.floor(rnd() * 2) : 3 + Math.floor(rnd() * 5); // longe do meio, menos coisas (pesa menos)
      for (let i = 0; i < nMoveis; i++) lista.push([MOVEIS[Math.floor(rnd() * MOVEIS.length)], true]);
      for (let i = 0; i < nSoltas; i++) lista.push([SOLTAS[Math.floor(rnd() * SOLTAS.length)], false]);
      for (const [nome, solida] of lista) {
        const base = leves[nome] || modelos[nome]; if (!base) continue;
        const o = base.clone(true);
        const [rx, rz] = TOMBO[solida ? (rnd() < 0.5 ? 'em pé' : 'deitado') : JEITOS[Math.floor(rnd() * JEITOS.length)]];
        o.rotation.set(rx, rnd() * Math.PI * 2, rz, 'YXZ'); o.position.set(0, 0, 0); o.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(o);
        const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z;
        // dentro da casa, longe das paredes (e às vezes do lado de fora, perto da porta)
        const fora = !solida && rnd() < 0.2;
        const x = fora ? op.x + (rnd() - 0.5) * (larg + 4) : X0 + PAREDE + sx / 2 + 0.2 + rnd() * Math.max(0, larg - 2 * PAREDE - sx - 0.4);
        const z = fora ? (rnd() < 0.5 ? Z0 - 1.5 : Z1 + 1.5) : Z0 + PAREDE + sz / 2 + 0.2 + rnd() * Math.max(0, fundo - 2 * PAREDE - sz - 0.4);
        o.position.set(x - (b.min.x + b.max.x) / 2, 0.07 - b.min.y, z - (b.min.z + b.max.z) / 2);
        o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        (solida ? detalhes : grupo).add(o);
        if (solida) { o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o); solidos.push({ min: bb.min.clone(), max: bb.max.clone() }); }
        else pegaveis.push({ nome: NOMES[nome], obj: o, onde: 'mundo', inicio: { pos: o.position.clone(), rot: o.rotation.clone() } });
      }
    });
  }

  // o retângulo que a casa ocupa (para o capim não nascer dentro dela)
  return { grupo, detalhes, malhas, pegaveis, carregar, janelas, portas, andares, laje, retangulo: { x0: X0 - 3, x1: X1 + 3, z0: Z0 - 3, z1: Z1 + 3 } };
}
