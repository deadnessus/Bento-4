// Prédio de 5 andares em ruínas, no estilo das cidades destruídas dos jogos de pós-guerra (feito para este jogo).
// - Fachada de tijolo vermelho envelhecido, reboco caindo por dentro, concreto rachado nos pisos e tetos e pilhas
//   de entulho: texturas fotografadas do Poly Haven (CC0), em modelos/predio/.
// - A parte de cima do lado direito desabou: as paredes terminam em degraus quebrados, os andares de cima acabam
//   numa beirada irregular com ferros tortos para fora, e o que caiu virou um monte de entulho do lado de fora.
// - Por dentro: escada de concreto em zigue-zague do térreo até o 4º piso (3º andar), buracos onde a laje caiu
//   (com o entulho embaixo), paredes quebradas, móveis tombados e coisas espalhadas por todo lado (modelos do
//   Poly Haven em modelos/predio/entulho.glb).
// As balas param nas paredes; o jogador e as granadas batem nelas (caixas sólidas, como o resto do jogo).
import * as THREE from 'three';
import { GLTFLoader, mergeGeometries } from '../vendor/three-extras.min.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const PREDIO = { x: 0, z: 46, largura: 18, fundo: 12, andar: 3.2, andares: 5, parede: 0.35, laje: 0.25 };

// números "aleatórios" sempre iguais (o prédio fica igual toda vez que o jogo abre)
function sorteio(semente) { let s = semente; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export function criarPredio(cena, solidos, malhasSolidas) {
  const P = PREDIO, H = P.andar, E = P.parede, L = P.laje, N = P.andares;
  const X0 = P.x - P.largura / 2, X1 = P.x + P.largura / 2, Z0 = P.z - P.fundo / 2, Z1 = P.z + P.fundo / 2;
  const xi0 = X0 + E / 2, xi1 = X1 - E / 2, zi0 = Z0 + E / 2, zi1 = Z1 - E / 2;
  const TOPO = N * H + 0.9;                               // altura da mureta do telhado
  const grupo = new THREE.Group(); grupo.name = 'predio'; cena.add(grupo);
  const malhas = [];
  const rnd = sorteio(4242);

  // ---------------------------------------------------------------- materiais (cor 1024, relevo 512)
  const carregador = new THREE.TextureLoader();
  const tex = (arq, cor) => {
    const t = carregador.load('modelos/predio/' + arq);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  const material = (nome, metros, extra = {}) => {
    const mt = new THREE.MeshStandardMaterial({ map: tex(nome + '-cor.jpg', true), normalMap: tex(nome + '-relevo.jpg'), roughness: 0.93, metalness: 0, ...extra });
    mt.userData.metros = metros; // o tamanho de verdade da foto, para a textura não esticar
    return mt;
  };
  const M = {
    fora: material('parede-fora', 1.5),
    dentro: material('parede-dentro', 1.85),
    chao: material('chao', 5),
    teto: material('teto', 2.7),
    entulho: material('entulho', 2),
  };
  M.entulho.normalScale = new THREE.Vector2(1.2, 1.2); M.entulho.color.setHex(0x9c9284);
  M.fora.color.setHex(0xd9cfc6);
  const LAJE = [M.teto, M.teto, M.chao, M.teto, M.teto, M.teto]; // em cima o piso, nos outros lados o concreto

  // caixa com a textura no tamanho certo: cada face recebe coordenadas pelo mundo (lados: +x, -x, +y, -y, +z, -z).
  // Para o jogo ficar leve, as caixas não viram peças separadas: cada face vai para o "balde" do seu material
  // e, no fim, cada balde vira uma peça só (fechar()).
  const baldes = new Map(); // material -> { p: [], n: [], u: [] }
  const tmp = new THREE.Vector3(), tmpN = new THREE.Vector3(), mN = new THREE.Matrix3();
  function caixa(x0, y0, z0, x1, y1, z1, mat, { solida = true, lados = null, matriz = null } = {}) {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).toNonIndexed();
    const pos = g.attributes.position, nor = g.attributes.normal;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    if (matriz) mN.getNormalMatrix(matriz);
    for (let f = 0; f < 6; f++) {
      const mt = (lados && lados[f]) || mat, m = mt.userData.metros || 2;
      if (!baldes.has(mt)) baldes.set(mt, { p: [], n: [], u: [] });
      const bd = baldes.get(mt);
      for (let k = 0; k < 6; k++) {
        const i = f * 6 + k;
        const x = pos.getX(i) + cx, y = pos.getY(i) + cy, z = pos.getZ(i) + cz;
        if (f < 2) bd.u.push(z / m, y / m); else if (f < 4) bd.u.push(x / m, z / m); else bd.u.push(x / m, y / m);
        tmp.set(x, y, z); tmpN.set(nor.getX(i), nor.getY(i), nor.getZ(i));
        if (matriz) { tmp.applyMatrix4(matriz); tmpN.applyMatrix3(mN).normalize(); }
        bd.p.push(tmp.x, tmp.y, tmp.z); bd.n.push(tmpN.x, tmpN.y, tmpN.z);
      }
    }
    g.dispose();
    if (solida) solidos.push({ min: V(x0, y0, z0), max: V(x1, y1, z1) });
  }
  function fechar() {
    for (const [mt, bd] of baldes) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(bd.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(bd.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(bd.u, 2));
      g.computeBoundingSphere(); g.computeBoundingBox();
      const m = new THREE.Mesh(g, mt); m.castShadow = true; m.receiveShadow = true;
      grupo.add(m); malhas.push(m); malhasSolidas.push(m);
    }
    baldes.clear();
  }

  // ---------------------------------------------------------------- paredes com janelas e topo quebrado
  // eixo 'x': a parede corre em x na linha z = c; eixo 'z': corre em z na linha x = c.
  // buracos: [a, b, y0, y1]; topo(a) = até onde a parede vai naquele ponto (quebrada em degraus no lado que caiu)
  function parede(eixo, c, a0, a1, buracos, topo, foraPositivo, interna = false) {
    const fora = interna ? M.dentro : M.fora;
    const lados = eixo === 'x'
      ? [M.dentro, M.dentro, M.dentro, M.dentro, foraPositivo ? fora : M.dentro, foraPositivo ? M.dentro : fora]
      : [foraPositivo ? fora : M.dentro, foraPositivo ? M.dentro : fora, M.dentro, M.dentro, M.dentro, M.dentro];
    lados[2] = fora; // o topo quebrado mostra o tijolo
    const cortes = new Set([a0, a1]);
    for (const [a, b] of buracos) { if (a > a0 && a < a1) cortes.add(a); if (b > a0 && b < a1) cortes.add(b); }
    for (let a = a0 + 1.1; a < a1 - 0.3; a += 0.9 + rnd() * 0.9) cortes.add(a); // pedaços para o topo quebrar irregular
    const cs = [...cortes].sort((p, q) => p - q);
    for (let i = 0; i < cs.length - 1; i++) {
      const a = cs[i], b = cs[i + 1], meio = (a + b) / 2, alto = topo(meio);
      // os buracos que passam por este pedaço viram vãos na altura
      const vaos = buracos.filter(([ba, bb]) => ba < meio && bb > meio).map(([, , y0, y1]) => [y0, y1]).sort((p, q) => p[0] - q[0]);
      let y = 0;
      for (const [y0, y1] of vaos) { if (y0 > y + 0.02) pedaco(a, b, y, Math.min(y0, alto)); y = Math.max(y, y1); }
      if (alto > y + 0.02) pedaco(a, b, y, alto);
    }
    function pedaco(a, b, ya, yb) {
      if (yb - ya < 0.02) return;
      if (eixo === 'x') caixa(a, ya, c - E / 2, b, yb, c + E / 2, M.dentro, { lados });
      else caixa(c - E / 2, ya, a, c + E / 2, yb, b, M.dentro, { lados });
    }
  }
  // o lado direito desabou: as paredes vão baixando, com degraus quebrados
  const ruina = (x) => {
    const inicio = P.x - 2.5;
    if (x < inicio) return TOPO;
    return Math.max(2 * H + 0.6, TOPO - (x - inicio) * 1.25 - rnd() * 1.6);
  };
  const cheia = () => TOPO;
  // janelas: uma fileira por andar
  const fileira = (centros, larg, k, y0 = 0.9, y1 = 2.4) => centros.map((c) => [c - larg / 2, c + larg / 2, k * H + y0, k * H + y1]);
  const janelasX = [-7, -4.2, -1.4, 1.4, 4.2, 7].map((d) => P.x + d);
  const janelasZ = [-3.4, 0, 3.4].map((d) => P.z + d);
  const andaresDeCima = (centros, larg) => { const r = []; for (let k = 1; k < N; k++) r.push(...fileira(centros, larg, k)); return r; };
  // frente (z = Z0): porta e duas vitrines de loja no térreo; um rombo de explosão no 2º e 3º andar
  parede('x', Z0, X0, X1, [
    [P.x - 1.1, P.x + 1.1, 0, 2.6], [P.x - 6.2, P.x - 2.8, 0.6, 2.7], [P.x + 2.8, P.x + 6.2, 0.6, 2.7],
    ...andaresDeCima(janelasX, 1.4), [P.x + 2.2, P.x + 6.0, H + 1.0, 2 * H + 2.0],
  ], ruina, false);
  // fundo (z = Z1): a parede do térreo caiu num pedaço grande
  parede('x', Z1, X0, X1, [[P.x + 1.0, P.x + 5.5, 0, 2.9], [P.x - 1.5, P.x - 0.3, 0, 2.3], ...andaresDeCima(janelasX, 1.4)], ruina, true);
  // lados: o esquerdo inteiro; o direito quebrado bem mais baixo (foi o lado que caiu)
  parede('z', X0, Z0 + E / 2, Z1 - E / 2, [...fileira(janelasZ, 1.4, 0), ...andaresDeCima(janelasZ, 1.4)], cheia, false);
  parede('z', X1, Z0 + E / 2, Z1 - E / 2, [...fileira(janelasZ, 1.4, 0), ...andaresDeCima(janelasZ, 1.4), [P.z - 1.8, P.z + 2.4, H + 0.4, 2 * H + 1.2]],
    () => 2 * H + 0.4 + rnd() * 2.2, true);

  // ---------------------------------------------------------------- lajes (pisos dos andares e o telhado)
  // escada em zigue-zague no canto de trás, à esquerda: duas faixas lado a lado e um patamar no meio
  const RUN = 0.375, DEG = 8;                                       // 8 degraus de 20 cm em cada lance
  const S = { x0: xi0 + 1.6, x1: xi0 + 1.6 + DEG * RUN + 1.3, zA0: zi1 - 1.25, zB0: zi1 - 2.5 };
  const ULTIMO = 3;                                                  // a escada vai até o 4º piso (k = 3)
  const BUR = [
    null,
    { x0: P.x - 6.5, x1: P.x - 2.6, z0: P.z - 4.4, z1: P.z - 0.6 },   // no 1º andar: caiu na frente, à esquerda
    { x0: P.x + 0.8, x1: P.x + 4.6, z0: P.z - 1.0, z1: P.z + 2.8 },   // no 2º andar: no meio
  ];
  const ponta = {};                                       // por andar: onde a laje acaba (o lado que caiu), por faixa de 1 m
  function existe(k, x, z) {
    if (k <= ULTIMO && k >= 1 && x > S.x0 && x < S.x1 && z > S.zB0) return false;       // o vão da escada
    if (BUR[k] && x > BUR[k].x0 && x < BUR[k].x1 && z > BUR[k].z0 && z < BUR[k].z1) return false;
    if (k >= 3) {
      const faixa = Math.floor(z - zi0);
      const base = k === 3 ? P.x + 4.2 : k === 4 ? P.x + 0.6 : P.x - 2.2;
      const chave = k + ':' + faixa;
      if (!(chave in ponta)) ponta[chave] = base + (rnd() - 0.5) * 2.4;
      if (x > ponta[chave]) return false;
    }
    if (k === N && x > P.x - 6 && x < P.x - 3.5 && z > P.z - 1 && z < P.z + 1.5) return false; // buraco no telhado
    return true;
  }
  caixa(xi0, 0, zi0, xi1, 0.01, zi1, M.chao, { solida: false }); // o chão do térreo
  const PASSO = 0.5;                                         // a laje é montada em tiras de 50 cm
  const pontasLaje = [];                                     // onde ficam as beiradas quebradas (para os ferros)
  for (let k = 1; k <= N; k++) {
    const y1 = k * H, y0 = y1 - L;
    for (let z = zi0; z < zi1 - 0.01; z += PASSO) {
      const z2 = Math.min(zi1, z + PASSO), zm = (z + z2) / 2;
      let ini = null;
      for (let x = xi0; x <= xi1 + 0.001; x += PASSO / 2) {
        const tem = x < xi1 && existe(k, x + PASSO / 4, zm);
        if (tem && ini === null) ini = x;
        if (!tem && ini !== null) { caixa(ini, y0, z, Math.min(x, xi1), y1, z2, M.chao, { lados: LAJE }); if (x < xi1) pontasLaje.push([x, y0, zm, k]); ini = null; }
      }
      if (ini !== null) caixa(ini, y0, z, xi1, y1, z2, M.chao, { lados: LAJE }); // a tira vai até a parede
    }
  }

  // ---------------------------------------------------------------- escada (do térreo até o 4º piso)
  for (let k = 0; k < ULTIMO; k++) {
    const base = k * H;
    // lance A (junto da parede do fundo): sobe para +x
    for (let i = 0; i < DEG; i++) {
      const x0 = S.x0 + i * RUN, topo = base + (i + 1) * 0.2;
      caixa(x0, k === 0 ? 0 : topo - 0.3, S.zA0, x0 + RUN, topo, zi1, M.chao, { lados: LAJE });
    }
    // patamar
    caixa(S.x0 + DEG * RUN, base + 1.6 - 0.3, S.zB0, S.x1, base + 1.6, zi1, M.chao, { lados: LAJE });
    // lance B: volta para -x até o andar de cima
    for (let i = 0; i < DEG; i++) {
      const x1 = S.x0 + DEG * RUN - i * RUN, topo = base + 1.6 + (i + 1) * 0.2;
      caixa(x1 - RUN, topo - 0.3, S.zB0, x1, topo, S.zA0, M.chao, { lados: LAJE });
    }
    // mureta entre os lances
    caixa(S.x0 + RUN, base + 0.2, S.zA0 - 0.06, S.x0 + DEG * RUN, base + 1.6 + 1.0, S.zA0 + 0.06, M.dentro, { solida: false });
  }
  // mureta em volta do vão da escada no último andar (para não cair)
  caixa(S.x0, ULTIMO * H, S.zB0 - 0.12, S.x1 - 1.6, ULTIMO * H + 1.0, S.zB0, M.dentro);

  // ---------------------------------------------------------------- paredes de dentro (quebradas)
  const ate = (h) => () => h;
  parede('x', P.z + 0.9, xi0, P.x - 0.4, [[P.x - 7.6, P.x - 6.4, 0, 2.2], [P.x - 3.2, P.x - 1.6, 0.8, 2.3]], ate(H - L), true, true);
  parede('z', P.x + 2.4, zi0, P.z - 0.8, [[zi0 - 1, P.z, 0, H], [P.z - 4.4, P.z - 3.4, H, H + 2.2], [P.z - 2.4, P.z - 1.4, H + 0.9, H + 3.2]], (a) => (a < P.z - 2 ? 2 * H - L : H + 1.6), true, true);
  parede('x', P.z - 2.0, P.x - 4.5, xi1, [[P.x - 5, xi1 + 1, 0, 2 * H], [P.x - 2.6, P.x - 1.4, 2 * H, 2 * H + 2.2], [P.x + 3.5, P.x + 6.5, 2 * H, 3 * H]], ate(3 * H - L), true, true);

  // ---------------------------------------------------------------- entulho
  function monte(cx, cy, cz, rx, rz, alto, semente, fisica = true) {
    const r2 = sorteio(semente);
    const g = new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ruido = 1 + (r2() - 0.5) * 0.18 * Math.min(1, y * 3 + 0.2);
      p.setXYZ(i, x * rx * ruido, Math.max(0, y * alto * ruido * (0.9 + 0.2 * r2())), z * rz * ruido);
      uv.setXY(i, (cx + x * rx) / 2, (cz + z * rz) / 2);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, M.entulho); m.position.set(cx, cy + 0.02, cz); m.castShadow = m.receiveShadow = true;
    grupo.add(m); malhas.push(m); malhasSolidas.push(m);
    if (fisica) for (let k = 1; k <= 6; k++) { // degraus invisíveis subindo até o topo do monte
      const f = Math.sqrt(1 - Math.pow(k / 6.5, 2));
      solidos.push({ min: V(cx - rx * f, cy, cz - rz * f), max: V(cx + rx * f, cy + alto * k / 6 * 0.88, cz + rz * f) });
    }
  }
  const meio = (b) => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  const [b1x, b1z] = meio(BUR[1]), [b2x, b2z] = meio(BUR[2]);
  monte(b1x, 0, b1z, 2.6, 2.4, 1.4, 11);                       // embaixo do buraco do 1º andar
  monte(b2x, H, b2z, 2.4, 2.4, 1.1, 13);                       // embaixo do buraco do 2º andar
  monte(X1 + 3.2, 0, P.z - 0.5, 4.2, 7.2, 3.0, 17);            // o que caiu do lado direito, do lado de fora
  monte(X1 + 1.5, 0, Z0 - 1.5, 2.4, 2.0, 1.2, 19);
  monte(P.x + 3.3, 0, Z1 + 1.6, 3.0, 1.8, 1.0, 23);            // onde a parede do fundo caiu
  monte(P.x + 1.8, 3 * H, P.z + 1.0, 1.6, 2.6, 0.8, 29, false); // em cima da beirada do 4º piso
  monte(P.x + 5.5, 2 * H, P.z - 2.5, 2.0, 2.4, 0.8, 31, false);
  // pedaços de laje caídos, inclinados (enfeite; a câmera e as balas batem neles)
  function placa(cx, cy, cz, lx, ly, lz, rx, ry, rz) {
    const matriz = new THREE.Matrix4().compose(V(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
    caixa(-lx / 2, -ly / 2, -lz / 2, lx / 2, ly / 2, lz / 2, M.teto, { solida: false, lados: LAJE, matriz });
  }
  placa(b1x + 0.7, 1.2, b1z - 0.2, 2.6, 0.24, 1.7, 0.25, 0.4, 0.75);
  placa(b1x - 1.3, 0.6, b1z + 1.0, 1.7, 0.22, 1.1, -0.35, 1.1, 0.2);
  placa(b2x + 0.4, H + 1.0, b2z, 2.4, 0.24, 1.8, -0.3, 2.0, 0.6);
  placa(X1 + 2.5, 1.6, P.z + 2.5, 3.6, 0.26, 2.4, 0.5, 0.3, -0.55);
  placa(X1 + 4.5, 1.0, P.z - 3.5, 3.0, 0.26, 2.0, -0.2, 1.2, 0.4);
  placa(X1 + 1.2, 3.0, P.z - 0.5, 0.35, 4.8, 3.0, 0.1, 0, -0.45);    // um pedaço de parede tombado, encostado
  // as pedrinhas, ferros, cacos, papéis e tábuas também viram uma peça só por material (leve para o jogo)
  const juntos = new Map();
  function junto(m, sombra = true) {
    m.updateMatrix();
    const chave = m.material.uuid + (sombra ? 's' : '');
    if (!juntos.has(chave)) juntos.set(chave, { mat: m.material, sombra, gs: [] });
    juntos.get(chave).gs.push(m.geometry.clone().applyMatrix4(m.matrix));
  }
  function juntarTudo() {
    for (const { mat, sombra, gs } of juntos.values()) {
      const g = mergeGeometries(gs.map((q) => (q.index ? q.toNonIndexed() : q)));
      const m = new THREE.Mesh(g, mat); m.castShadow = sombra; m.receiveShadow = true; grupo.add(m);
    }
  }
  // blocos e pedras soltas
  const pedra = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 200; i++) {
    const k = i < 150 ? Math.floor(rnd() * 4) : -1, y0 = k < 0 ? 0 : k * H + 0.01;
    let x, z;
    if (k < 0) { x = X1 + 0.5 + rnd() * 7; z = Z0 - 2 + rnd() * (P.fundo + 4); }     // fora, do lado que caiu
    else { x = xi0 + 0.3 + rnd() * (xi1 - xi0 - 0.6); z = zi0 + 0.3 + rnd() * (zi1 - zi0 - 0.6); if (k > 0 && !existe(k, x, z)) continue; }
    if (k >= 0 && x > S.x0 - 0.3 && x < S.x1 + 0.2 && z > S.zB0 - 0.3) continue;      // não na escada
    const s = 0.06 + rnd() * rnd() * (k < 0 ? 0.6 : 0.3);
    const m = new THREE.Mesh(pedra, rnd() < 0.5 ? M.teto : M.entulho);
    m.scale.set(s * (0.8 + rnd() * 0.8), s * (0.5 + rnd() * 0.5), s * (0.8 + rnd() * 0.8));
    m.position.set(x, y0 + s * 0.35, z); m.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6);
    junto(m);
  }
  // ferros tortos saindo das beiradas quebradas das lajes
  const ferro = new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.7, metalness: 0.6 });
  for (const [x, y, z] of pontasLaje) {
    if (rnd() < 0.35) continue;
    for (let j = 0; j < 2; j++) {
      const pts = [], zz = z + (j - 0.5) * 0.22, cai = 0.3 + rnd() * 0.9;
      for (let s = 0; s <= 4; s++) pts.push(V(x - 0.1 + s * 0.12, y + 0.12 - s * s * 0.03 * cai, zz + (rnd() - 0.5) * 0.04));
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.012, 4), ferro);
      junto(tubo);
    }
  }
  for (const b of [BUR[1], BUR[2]]) {
    const k = b === BUR[1] ? 1 : 2;
    for (let i = 0; i < 10; i++) {
      const lado = i % 4, t = rnd();
      const ox = lado === 1 ? b.x1 : lado === 3 ? b.x0 : b.x0 + t * (b.x1 - b.x0), oz = lado === 0 ? b.z0 : lado === 2 ? b.z1 : b.z0 + t * (b.z1 - b.z0);
      const dx = lado === 1 ? -1 : lado === 3 ? 1 : 0, dz = lado === 0 ? 1 : lado === 2 ? -1 : 0;
      const pts = []; for (let s = 0; s <= 4; s++) pts.push(V(ox + dx * s * 0.14, k * H - 0.12 - s * s * 0.05 * (0.5 + rnd()), oz + dz * s * 0.14));
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 8, 0.012, 4), ferro); junto(tubo);
    }
  }
  // vidro quebrado no chão perto das vitrines e papéis espalhados
  const vidro = new THREE.MeshPhysicalMaterial({ color: 0xcfe6e8, roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
  const caco = new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0.12, 0, 0.03), V(0.04, 0, 0.1)]); caco.computeVertexNormals();
  for (const [jx, jz] of [[P.x - 4.5, Z0 + 0.6], [P.x + 4.5, Z0 + 0.6], [P.x - 4.5, Z0 - 0.8], [P.x + 4.5, Z0 - 0.8]]) for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(caco, vidro); m.scale.setScalar(0.5 + rnd() * 1.6);
    m.position.set(jx + (rnd() - 0.5) * 3.2, 0.012 + rnd() * 0.01, jz + (rnd() - 0.5) * 1.2); m.rotation.y = rnd() * 6; junto(m, false);
  }
  const papelM = [0xe8e2d0, 0xd9d2bd, 0xc9c0a8, 0xf0ece0].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, side: THREE.DoubleSide }));
  const papel = new THREE.PlaneGeometry(0.21, 0.29); papel.rotateX(-Math.PI / 2);
  for (let i = 0; i < 140; i++) {
    const k = Math.floor(rnd() * 4), x = xi0 + 0.3 + rnd() * (xi1 - xi0 - 0.6), z = zi0 + 0.3 + rnd() * (zi1 - zi0 - 0.6);
    if (k > 0 && !existe(k, x, z)) continue;
    if (x > S.x0 - 0.2 && x < S.x1 && z > S.zB0 - 0.2) continue;
    const m = new THREE.Mesh(papel, papelM[i % 4]);
    m.position.set(x, k * H + 0.008 + rnd() * 0.01, z); m.rotation.set((rnd() - 0.5) * 0.25, rnd() * 6, (rnd() - 0.5) * 0.25);
    junto(m, false);
  }
  // tábuas pregadas numa vitrine e caídas no chão
  const madeira = new THREE.MeshStandardMaterial({ color: 0x6b5238, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 0.03), madeira);
    t.position.set(P.x + 4.5, 1.0 + i * 0.45, Z0 - E / 2 - 0.03); t.rotation.z = (rnd() - 0.5) * 0.25; junto(t);
  }
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(1.8 + rnd(), 0.025, 0.18), madeira);
    t.position.set(P.x + 1 + rnd() * 5, 0.04 + i * 0.03, P.z - 4.5 + rnd() * 3); t.rotation.y = rnd() * 3; junto(t);
  }

  juntarTudo();
  fechar();

  // ---------------------------------------------------------------- móveis e coisas (modelos do Poly Haven)
  // [nome, x, z, andar (0 = térreo), giro, tombo, sólido?]
  const COISAS = [
    ['Sofa_01', 4.8, -3.8, 0, 2.6, 'costas', true], ['metal_office_desk', -0.2, -3.9, 0, 0.35, 'virado', true],
    ['drawer_cabinet', 7.5, -0.8, 0, 1.4, 'frente', true], ['old_bed_frame', 5.8, 3.6, 0, 1.6, 'deitado', true],
    ['SchoolDesk_01', 2.2, -1.2, 0, 0.9, 'deitado', true], ['SchoolChair_01', 3.2, -0.1, 0, 1.7, 'deitado', false],
    ['SchoolChair_01', -1.7, -2.1, 0, 4.0, 'virado', false], ['WoodenChair_01', 0.9, -5.0, 0, 2.0, 'deitado', false],
    ['metal_trash_can', 7.4, -4.9, 0, 0.8, 'deitado', false], ['old_tyre', -8.0, -5.0, 0, 0, 'em pé', false],
    ['old_tyre', 1.2, 2.3, 0, 1.0, 'deitado', false], ['television_02', 5.6, -2.0, 0, 3.6, 'frente', false],
    ['cardboard_box_01', -1.2, 0.0, 0, 0.4, 'em pé', false], ['cardboard_box_01', -0.7, 0.2, 0, 1.9, 'deitado', false],
    ['cardboard_box_01', 4.0, 2.6, 0, 2.5, 'virado', false], ['wooden_crate_01', -3.0, -5.2, 0, 0.2, 'em pé', false],
    ['plastic_crate_01', 2.6, -4.7, 0, 1.2, 'virado', false], ['trashbag', 0.5, 0.0, 0, 0, 'em pé', false],
    ['trashbag', 0.9, -0.3, 0, 2.0, 'em pé', false], ['trashbag', -8.0, -1.2, 0, 1.0, 'em pé', false],
    ['metal_jerrycan', 7.6, 2.0, 0, 0.7, 'deitado', false], ['WetFloorSign_01', -0.8, -5.3, 0, 0.5, 'deitado', false],
    // 1º andar
    ['metal_office_desk', 5.5, 3.8, 1, 3.3, 'em pé', true], ['SchoolChair_01', 6.2, 2.9, 1, 0.8, 'deitado', false],
    ['drawer_cabinet', -8.1, -1.0, 1, 1.57, 'frente', true], ['Sofa_01', 6.0, -3.6, 1, 0.2, 'em pé', true],
    ['cardboard_box_01', 0.5, -5.0, 1, 0.4, 'deitado', false], ['television_02', 1.5, 4.9, 1, 0.9, 'deitado', false],
    ['trashbag', -1.0, 3.2, 1, 0.3, 'em pé', false], ['SchoolDesk_01', -0.5, 1.2, 1, 2.0, 'virado', true],
    // 2º andar
    ['old_bed_frame', -5.0, -3.2, 2, 1.4, 'em pé', true], ['WoodenChair_01', -2.0, -4.6, 2, 2.7, 'costas', false],
    ['old_tyre', 6.5, -4.5, 2, 0, 'deitado', false], ['plastic_crate_01', -6.6, 1.0, 2, 0.6, 'deitado', false],
    ['cardboard_box_01', -1.2, 3.5, 2, 0.4, 'virado', false],
    // 3º andar (o último que dá para chegar pela escada)
    ['SchoolDesk_01', -3.5, -3.0, 3, 0.5, 'deitado', true], ['SchoolChair_01', -2.6, -4.0, 3, 2.4, 'em pé', false],
    ['trashbag', -6.5, -4.6, 3, 0.2, 'em pé', false], ['metal_trash_can', 0.5, -1.5, 3, 1.8, 'deitado', false],
  ];
  const TOMBO = { 'em pé': [0, 0], deitado: [0, Math.PI / 2], virado: [Math.PI, 0], costas: [-Math.PI / 2, 0], frente: [Math.PI / 2, 0] };
  function carregar() {
    return new GLTFLoader().loadAsync('modelos/predio/entulho.glb').then((gltf) => {
      const modelos = {};
      const raiz = gltf.scene.getObjectByName('entulho') || gltf.scene;
      for (const n of raiz.children) modelos[n.name] = n;
      for (const [nome, dx, dz, k, giro, tombo, solida] of COISAS) {
        const base = modelos[nome]; if (!base) continue;
        const x = P.x + dx, z = P.z + dz;
        if (k > 0 && !existe(k, x, z)) continue;
        const o = base.clone(true);
        const [rx, rz] = TOMBO[tombo];
        o.rotation.set(rx, giro, rz, 'YXZ'); o.position.set(0, 0, 0); o.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(o);
        o.position.set(x - (b.min.x + b.max.x) / 2, k * H + 0.01 - b.min.y, z - (b.min.z + b.max.z) / 2);
        o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
        grupo.add(o);
        if (solida) { o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o); solidos.push({ min: bb.min.clone(), max: bb.max.clone() }); }
      }
    });
  }

  // luz fraca lá dentro (o sol entra pelas janelas e pelos buracos; isto só tira o preto total)
  for (let k = 0; k <= ULTIMO; k++) {
    const l = new THREE.PointLight(0xffd9b0, 5, 12, 2); l.position.set(P.x - 2 + (k % 2) * 4, k * H + 2.5, P.z - 1); grupo.add(l);
  }

  return { malhas, carregar, centro: V(P.x, 0, P.z) };
}
