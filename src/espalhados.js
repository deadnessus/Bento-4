// O mundo cheio de coisas: pedras, pedregulhos, arbustos secos, capim, tábuas, pedaços de concreto,
// barris e pneus espalhados pelo deserto, aos milhares.
// Tudo usa instanciamento (InstancedMesh): cada tipo de coisa é desenhado de uma vez só, com a mesma
// forma repetida em lugares, tamanhos, giros e cores diferentes. Assim milhares de coisas pesam quase
// o mesmo que uma.
// O mundo é dividido em quadrados de 256 m; cada tipo tem um InstancedMesh por quadrado, e só os
// quadrados perto da câmera são desenhados (os longe ficam escondidos na névoa de qualquer jeito).
// Sem texturas: as cores vêm de cada cópia (instanceColor).
import * as THREE from 'three';

const QUADRADO = 256;   // tamanho de cada pedaço do mundo, em metros
const ALCANCE = 640;    // espalha de -640 a 640 m nos dois sentidos (a névoa esconde o resto)
const VE_ATE = 230;     // os pedaços mais longe que isso da câmera não são desenhados (a névoa já apagou)

// sorteio sempre igual (o mundo sai igual toda vez que o jogo abre)
function sorteio(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// ruído pela posição: o mesmo ponto sempre mexe igual (as faces que dividem um canto continuam juntas)
const ruido = (x, y, z, s) => Math.sin(x * 4.1 + s) * Math.cos(y * 3.7 - s * 1.3) * Math.sin(z * 4.7 + s * 0.7);

// junta várias formas numa só (todas sem índice)
function juntar(geos) {
  const pos = [], nor = [];
  for (let g of geos) {
    if (g.index) g = g.toNonIndexed();
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return r;
}
// pedra: uma bola de faces, amassada e achatada
function formaPedra(semente, detalhe = 1, achata = 0.62) {
  const g = new THREE.IcosahedronGeometry(1, detalhe), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.28 * ruido(x, y, z, semente) + 0.12 * ruido(x * 2.3, y * 2.1, z * 1.9, semente + 3);
    p.setXYZ(i, x * k, Math.max(-0.35, y * k * achata), z * k * (0.85 + 0.15 * Math.sin(semente)));
  }
  g.computeVertexNormals();
  g.translate(0, 0.3, 0); // a base fica um pouco enterrada
  return g;
}
// pedaço de concreto quebrado: uma caixa torta
function formaConcreto(semente) {
  const g = new THREE.BoxGeometry(1, 0.55, 0.8, 1, 1, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x + 0.18 * ruido(x, y, z, semente), y + 0.12 * ruido(z, x, y, semente + 1), z + 0.16 * ruido(y, z, x, semente + 2));
  }
  g.computeVertexNormals(); g.translate(0, 0.22, 0);
  return g;
}
// arbusto seco: umas bolinhas de folhas juntas
function formaArbusto() {
  const partes = [];
  const lugares = [[0, 0.35, 0, 0.42], [0.3, 0.25, 0.1, 0.3], [-0.25, 0.28, -0.15, 0.32], [0.05, 0.22, 0.3, 0.27], [-0.1, 0.5, 0.05, 0.28]];
  lugares.forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const a = p.getX(j), b = p.getY(j), c = p.getZ(j), k = 1 + 0.3 * ruido(a * 3, b * 3, c * 3, i); p.setXYZ(j, a * k, b * k * 0.8, c * k); }
    g.computeVertexNormals(); g.translate(x, y, z); partes.push(g);
  });
  return juntar(partes);
}
// tufo de capim seco: umas folhas finas saindo do mesmo ponto, abertas para os lados
function formaCapim() {
  const pos = [], nor = [];
  const N = 7;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + i * 0.7, dx = Math.cos(a), dz = Math.sin(a);
    const alto = 0.35 + (i % 3) * 0.12, abre = 0.12 + (i % 2) * 0.08, larg = 0.025;
    const px = -dz * larg, pz = dx * larg; // para o lado da folha
    pos.push(px, 0, pz, -px, 0, -pz, dx * abre, alto, dz * abre);
    for (let k = 0; k < 3; k++) nor.push(dx * 0.3, 0.95, dz * 0.3); // a luz bate como se fosse de cima (fica mais natural)
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

// os tipos de coisa: forma, material, quantas por 10.000 m² (perto do meio do mundo), tamanho e cores
function tipos() {
  const fosco = (r = 0.95, dupla = false) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: r, metalness: 0, side: dupla ? THREE.DoubleSide : THREE.FrontSide });
  const pedras = [formaPedra(1.3, 0), formaPedra(4.1, 0), formaPedra(7.7, 0, 0.5)]; // pequenas: menos faces
  return [
    // pedrinhas soltas no chão
    ...pedras.map((g, i) => ({ nome: 'pedrinha' + i, geo: g, mat: fosco(), densidade: 5, tam: [0.3, 0.7], cores: [0x9c8268, 0x857160, 0xb09577, 0x6f6257], grupos: 0.35 })),
    // pedregulhos grandes: são sólidos (não dá para atravessar, e a bala para neles)
    { nome: 'pedregulho', geo: formaPedra(9.2, 1, 0.7), mat: fosco(), densidade: 3, tam: [0.8, 2.8], cores: [0x8e7763, 0x7c6a5a, 0xa08669], solido: true, sombra: true, grupos: 0.5 },
    { nome: 'arbusto', geo: formaArbusto(), mat: fosco(1), densidade: 16, tam: [0.6, 1.6], cores: [0x6d6a3e, 0x7a6b45, 0x5e5a37, 0x857650], grupos: 0.7 },
    { nome: 'capim', geo: formaCapim(), mat: fosco(1, true), densidade: 45, tam: [0.8, 1.6], cores: [0xb59f6a, 0xa38f5c, 0xc2ad78, 0x8f8455, 0x8c8a4c, 0x9a9150], grupos: 0.85, semSombra: true },
    // restos de coisas: mais perto do prédio em ruínas
    { nome: 'tabua', geo: new THREE.BoxGeometry(1.7, 0.045, 0.2).translate(0, 0.025, 0), mat: fosco(0.9), densidade: 3, tam: [0.7, 1.3], cores: [0x7a5c3e, 0x6a5038, 0x8c6c4a], deitado: true, perto: 70 },
    { nome: 'concreto', geo: formaConcreto(2.2), mat: fosco(0.98), densidade: 3, tam: [0.4, 1.5], cores: [0x8d8a84, 0x7b7872, 0x9a958c], perto: 90 },
    { nome: 'barril', geo: new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14).translate(0, 0.45, 0), mat: fosco(0.7), densidade: 0.4, tam: [1, 1], cores: [0x7d3b22, 0x6b4a2a, 0x4d5a3a, 0x7a6640], solido: true, sombra: true, emPe: true, perto: 14 },
    { nome: 'pneu', geo: new THREE.TorusGeometry(0.32, 0.12, 7, 14).rotateX(Math.PI / 2).translate(0, 0.1, 0), mat: fosco(0.92), densidade: 1.2, tam: [0.9, 1.15], cores: [0x26241f, 0x302d28, 0x1d1b18], emPe: true, perto: 30 },
  ];
}

// cena, livre(x, z) diz se pode pôr coisa ali; solidos recebe os pedregulhos e os barris;
// malhasSolidas e acertaveis recebem as malhas deles (a câmera não entra e a bala para)
export function criarEspalhados(cena, { livre, altura, solidos, malhasSolidas, acertaveis, predio, densidade = 1 }) {
  const grupo = new THREE.Group(); grupo.name = 'espalhados'; cena.add(grupo);
  const pedacos = []; // { cx, cz, malhas: [] }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), cor = new THREE.Color();
  const lista = tipos();
  let total = 0;
  const contagem = {};
  const n = Math.round(ALCANCE * 2 / QUADRADO);
  for (let ix = 0; ix < n; ix++) for (let iz = 0; iz < n; iz++) {
    const x0 = -ALCANCE + ix * QUADRADO, z0 = -ALCANCE + iz * QUADRADO, cx = x0 + QUADRADO / 2, cz = z0 + QUADRADO / 2;
    const pedaco = { cx, cz, malhas: [] };
    // mais coisas perto do meio do mundo, menos lá longe
    const dMeio = Math.hypot(cx, cz), cai = dMeio < 250 ? 1 : Math.max(0.35, 1 - (dMeio - 250) / 700);
    lista.forEach((T, ti) => {
      const rnd = sorteio(ix * 7919 + iz * 104729 + ti * 15485863 + 17);
      let quer = Math.round(T.densidade * (QUADRADO * QUADRADO / 10000) * cai * densidade);
      // perto do prédio em ruínas, muito mais restos (tábuas, concreto, barris e pneus)
      const temPredio = !!predio && predio.x >= x0 && predio.x < x0 + QUADRADO && predio.z >= z0 && predio.z < z0 + QUADRADO;
      const anel = T.perto && temPredio ? Math.round(T.perto * densidade) : 0;
      quer += anel;
      if (quer <= 0) return;
      // as coisas aparecem em grupinhos (manchas de capim, montes de pedra), e não espalhadas por igual
      const centros = [];
      for (let k = 0; k < 6 + Math.floor(rnd() * 6); k++) centros.push([x0 + rnd() * QUADRADO, z0 + rnd() * QUADRADO, 4 + rnd() * 14]);
      const pontos = [];
      for (let k = 0, tent = 0; k < quer && tent < quer * 4; tent++) {
        let x, z;
        if (k < anel) {
          const a = rnd() * Math.PI * 2, r = 14 + Math.pow(rnd(), 0.7) * 40; x = predio.x + Math.cos(a) * r; z = predio.z + Math.sin(a) * r; // em volta do prédio
        } else if (rnd() < (T.grupos || 0)) {
          const c = centros[Math.floor(rnd() * centros.length)], a = rnd() * Math.PI * 2, r = c[2] * Math.sqrt(-2 * Math.log(rnd() + 1e-6)) * 0.5;
          x = c[0] + Math.cos(a) * r; z = c[1] + Math.sin(a) * r;
        } else { x = x0 + rnd() * QUADRADO; z = z0 + rnd() * QUADRADO; }
        const tam = T.tam[0] + (T.tam[1] - T.tam[0]) * Math.pow(rnd(), 1.6);
        const folga = T.solido ? tam * 0.9 + 0.6 : 0.2;
        if (!livre(x, z, folga)) continue;
        pontos.push([x, z, tam, rnd(), rnd(), rnd(), rnd()]); k++;
      }
      if (!pontos.length) return;
      const malha = new THREE.InstancedMesh(T.geo, T.mat, pontos.length);
      malha.name = T.nome; malha.castShadow = !!T.sombra; malha.receiveShadow = !T.semSombra;
      pontos.forEach(([x, z, tam, r1, r2, r3, r4], i) => {
        const y = altura(x, z);
        if (T.deitado) e.set((r2 - 0.5) * 0.15, r1 * Math.PI * 2, (r3 - 0.5) * 0.15);
        else if (T.emPe) e.set((r2 - 0.5) * 0.12, r1 * Math.PI * 2, (r3 - 0.5) * 0.12);
        else e.set((r2 - 0.5) * 0.5, r1 * Math.PI * 2, (r3 - 0.5) * 0.5);
        q.setFromEuler(e);
        if (T.nome === 'capim' || T.nome === 'arbusto') s.set(tam * (0.8 + r2 * 0.4), tam * (0.7 + r3 * 0.6), tam * (0.8 + r4 * 0.4));
        else if (T.emPe || T.deitado) s.set(tam, tam, tam);
        else s.set(tam * (0.8 + r2 * 0.5), tam * (0.7 + r3 * 0.5), tam * (0.8 + r4 * 0.5));
        p.set(x, y - (T.emPe || T.deitado ? 0 : 0.05 * tam), z);
        m4.compose(p, q, s); malha.setMatrixAt(i, m4);
        cor.setHex(T.cores[Math.floor(r4 * T.cores.length)]).multiplyScalar(0.85 + r3 * 0.3); malha.setColorAt(i, cor);
        if (T.solido) {
          // a caixa de batida: um pouco menor que a pedra (para não bater no ar)
          const rx = T.nome === 'barril' ? 0.3 : s.x * 0.8, rz = T.nome === 'barril' ? 0.3 : s.z * 0.8, alto = T.nome === 'barril' ? 0.9 : s.y * 0.95;
          solidos.push({ min: new THREE.Vector3(x - rx, y - 0.1, z - rz), max: new THREE.Vector3(x + rx, y + alto, z + rz) });
        }
      });
      malha.instanceMatrix.needsUpdate = true; if (malha.instanceColor) malha.instanceColor.needsUpdate = true;
      malha.computeBoundingSphere(); malha.computeBoundingBox();
      grupo.add(malha); pedaco.malhas.push(malha);
      if (T.solido) { malhasSolidas.push(malha); acertaveis.push(malha); }
      total += pontos.length; contagem[T.nome.replace(/\d$/, '')] = (contagem[T.nome.replace(/\d$/, '')] || 0) + pontos.length;
    });
    pedacos.push(pedaco);
  }
  // ---- camada cheia em volta do jogador: muito capim e pedrinhas num raio de 90 m.
  // O chão é dividido em quadradinhos de 8 m, e cada quadradinho sempre sorteia as mesmas coisas
  // (nada "nada" no chão quando você anda). Quando você passa para outro quadradinho, as cópias que
  // ficaram para trás vão para os quadradinhos novos da frente.
  const CEL = 8, RAIO_CEL = 11, POR_CEL = { capim: 9, pedrinha: 4, arbusto: 0.35 };
  const camadas = [
    { nome: 'capim', T: lista.find((t) => t.nome === 'capim') },
    { nome: 'pedrinha', T: { ...lista.find((t) => t.nome === 'pedrinha0'), tam: [0.08, 0.4] } },
    { nome: 'arbusto', T: lista.find((t) => t.nome === 'arbusto') },
  ].map((c) => {
    const max = Math.ceil((2 * RAIO_CEL + 1) ** 2 * POR_CEL[c.nome] * densidade * 1.3) + 4;
    const malha = new THREE.InstancedMesh(c.T.geo, c.T.mat, max);
    malha.name = 'perto-' + c.nome; malha.receiveShadow = !c.T.semSombra; malha.frustumCulled = false; malha.count = 0;
    malha.setColorAt(0, cor.set(0xffffff));
    grupo.add(malha);
    return { ...c, malha, max };
  });
  let celAtual = '';
  function encherPerto(cx, cz) {
    for (const c of camadas) {
      const T = c.T, m = c.malha; let n = 0;
      for (let i = -RAIO_CEL; i <= RAIO_CEL; i++) for (let j = -RAIO_CEL; j <= RAIO_CEL; j++) {
        const d = Math.hypot(i, j) / RAIO_CEL; if (d > 1) continue;
        const gx = cx + i, gz = cz + j, rnd = sorteio(gx * 73856093 ^ gz * 19349663 ^ c.nome.length * 83492791);
        // menos coisas na borda, para não aparecer uma linha onde a camada acaba
        const quer = POR_CEL[c.nome] * densidade * (d < 0.6 ? 1 : 1 - (d - 0.6) / 0.4);
        const k = Math.floor(quer) + (rnd() < quer % 1 ? 1 : 0);
        for (let a = 0; a < k && n < c.max; a++) {
          const x = (gx + rnd()) * CEL, z = (gz + rnd()) * CEL, r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
          if (!livre(x, z, 0.2)) continue;
          const tam = T.tam[0] + (T.tam[1] - T.tam[0]) * Math.pow(r1, 1.6);
          e.set((r2 - 0.5) * 0.4, r3 * Math.PI * 2, (r4 - 0.5) * 0.4); q.setFromEuler(e);
          s.set(tam * (0.8 + r2 * 0.4), tam * (0.7 + r3 * 0.6), tam * (0.8 + r4 * 0.4));
          p.set(x, altura(x, z) - (c.nome === 'pedrinha' ? 0.05 * tam : 0), z);
          m4.compose(p, q, s); m.setMatrixAt(n, m4);
          cor.setHex(T.cores[Math.floor(r4 * T.cores.length)]).multiplyScalar(0.85 + r3 * 0.3); m.setColorAt(n, cor);
          n++;
        }
      }
      m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // a cada quadro: só desenha os pedaços perto da câmera, e a camada cheia segue o jogador
  const meiaDiag = QUADRADO * 0.71;
  function atualizar(cam, jogador = cam) {
    for (const pd of pedacos) {
      const v = Math.hypot(pd.cx - cam.x, pd.cz - cam.z) < VE_ATE + meiaDiag;
      for (const m of pd.malhas) m.visible = v;
    }
    const cx = Math.floor(jogador.x / CEL), cz = Math.floor(jogador.z / CEL), k = cx + ',' + cz;
    if (k !== celAtual) { celAtual = k; encherPerto(cx, cz); }
  }
  return { atualizar, total, contagem, grupo, perto: () => Object.fromEntries(camadas.map((c) => [c.nome, c.malha.count])) };
}
