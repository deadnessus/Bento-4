// A praia em guerra (28/12/2026): em alguns trechos da praia, depois das montanhas, ficam os acampamentos dos
// soldados de roupa azul. Cada um tem navios grandes de metal na água (navios de guerra e de carga ancorados e uma
// barcaça de desembarque com a rampa na areia, como nas praias de desembarque de verdade)
// Os navios grandes (pedido do dono: "pesquise uns barcos melhores") são modelos prontos do pacote de Micky
// (github.com/lsk12345/free-glb-3d-destruction-models, licença MIT): o porta-aviões ("Naval Aircraft Carrier Hull")
// e o navio de passageiros de aço ("Sovereign Dreadnought Liner"), em modelos/navios/ (as peças foram juntadas
// por material para pesar menos). A barcaça de desembarque é feita aqui no código., destroços na areia
// (ouriços tchecos, sacos de areia, blocos de concreto, tábuas e chapas de metal) e os guardas no meio da praia.
// As dunas (colinas pequenas de areia) vêm do relevo do chão (src/mundo.js).
import * as THREE from 'three';
import { mergeGeometries, GLTFLoader } from '../vendor/three-extras.min.js';
import { materialPBR } from './pbr.js';

const ANGULOS = [0.04, 1.08, 2.15, 3.2, 4.25, 5.3]; // onde ficam os acampamentos (o primeiro, perto da passagem do leste)

function sorteio(semente) { let s = semente >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** A faixa de areia num ângulo: onde a areia começa (saindo das montanhas) e onde a água começa. */
function faixa(altura, ang) {
  let rAreia = -1, rAgua = -1;
  for (let r = 560; r < 1100; r += 2) {
    const h = altura(Math.cos(ang) * r, Math.sin(ang) * r);
    if (rAreia < 0 && h < 5.5) rAreia = r;
    if (rAreia > 0 && h < 0) { rAgua = r; break; }
  }
  return { rAreia, rAgua };
}

export function criarPraiaGuerra(cena, { altura, solidos, malhasSolidas, acertaveis }) {
  const grupo = new THREE.Group(); grupo.name = 'praia-guerra'; cena.add(grupo);
  const metal = materialPBR('metal-pintado', { metros: 3, cor: 0x7f8c96, metal: true });
  const metalEscuro = materialPBR('metal-pintado', { metros: 3, cor: 0x4f5a63, metal: true });
  const casco = materialPBR('ferrugem', { metros: 4, cor: 0x8a4a3a, metal: true });
  const ferrugem = materialPBR('ferrugem', { metros: 1.5, cor: 0xb09080, metal: true });
  const concreto = materialPBR('concreto', { metros: 1.5, cor: 0xc8c2b8 });
  const lona = materialPBR('tecido', { metros: 0.6, cor: 0xb8a578 });
  const madeira = materialPBR('madeira', { metros: 1, cor: 0x7a6650 });
  const caixas = [];   // as peças que param o jogador e as balas
  const solida = (m) => { m.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m); solidos.push({ min: b.min.clone(), max: b.max.clone() }); };

  // ---- os navios prontos: carregados uma vez, uma cópia em cada acampamento; a caixa de batida é uma fileira de
  // caixas ao longo do casco (uma caixa só, girada, viraria uma parede invisível enorme)
  const modelos = {};
  const escadasNavio = [];       // as escadas de subir no navio (o jogo as liga quando o navio carrega: aoTerEscada)
  let aoTerEscada = () => {};
  // os guardas dos navios (pedido do dono, 29/12/2026): 3 em cada navio grande, de pé no convés. Eles nascem no
  // meio do navio (o tamanho só se sabe quando o modelo carrega) e, quando o navio carrega, vão para o lugar deles
  const caixasNavio = [];        // { min, max }: o convés de cada parte do navio (a altura em cima dele)
  const guardasNavio = [];       // { x, z, ang, acamp, navio }: um por guarda
  let aoNavioPronto = () => {};
  let nNavios = 0;
  const prontos = [];
  const cascoFundo = new THREE.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.65, metalness: 0.5 });
  const metalEscada = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.8 });
  function modelo(nome, { x, z, ang, escala, acamp }) {
    const id = nNavios++;
    for (let k = 0; k < 3; k++) guardasNavio.push({ x, z, ang: ang + k * 2, acamp, navio: id });
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ang; g.scale.setScalar(escala); grupo.add(g);
    if (!modelos[nome]) modelos[nome] = new GLTFLoader().loadAsync('modelos/navios/' + nome + '.glb').then((gl) => {
      gl.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; for (const m of [].concat(o.material)) {
        m.envMapIntensity = 1; m.side = THREE.DoubleSide; // (os dois lados: de dentro ou de baixo não fica um buraco vazio)
        if (!/lamp|lit|glass/i.test(m.name)) { m.metalness = Math.max(m.metalness, 0.35); m.roughness = Math.min(Math.max(m.roughness, 0.45), 0.7); } } } });
      return gl.scene;
    });
    modelos[nome].then((cena0) => {
      const m = cena0.clone(true); g.add(m);
      const b = new THREE.Box3().setFromObject(cena0), comp = b.getSize(new THREE.Vector3());
      g.updateMatrixWorld(true);
      const eixoX = comp.x > comp.z, L = eixoX ? comp.x : comp.z, larg = eixoX ? comp.z : comp.x, W = larg * escala, n = Math.ceil(L * escala / W);
      // a parte de baixo do casco: um bloco escuro e fechado do fundo do navio até 2 m embaixo da água (antes, por
      // baixo, dava para ver o vazio dentro do casco)
      const fundo = new THREE.Mesh(new THREE.BoxGeometry(eixoX ? comp.x * 0.96 : larg * 0.8, 1, eixoX ? larg * 0.8 : comp.z * 0.96), cascoFundo);
      const yFundo = -2 / escala, yTopo = Math.max(b.min.y + comp.y * 0.08, yFundo + 0.5);
      fundo.scale.y = yTopo - yFundo; fundo.position.set((b.min.x + b.max.x) / 2, (yTopo + yFundo) / 2, (b.min.z + b.max.z) / 2);
      fundo.castShadow = false; fundo.receiveShadow = true; g.add(fundo);
      // a altura do convés em cada parte do navio: um raio de cima para baixo no meio do casco
      const ray = new THREE.Raycaster(), baixo = new THREE.Vector3(0, -1, 0);
      m.updateMatrixWorld(true);
      const partes = [];
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, lx = eixoX ? b.min.x + t * comp.x : (b.min.x + b.max.x) / 2, lz = eixoX ? (b.min.z + b.max.z) / 2 : b.min.z + t * comp.z;
        const c = g.localToWorld(new THREE.Vector3(lx, 0, lz));
        ray.set(new THREE.Vector3(c.x, b.max.y * escala + 5, c.z), baixo);
        const hit = ray.intersectObject(m, true)[0];
        const topo = hit ? Math.max(1, hit.point.y) : b.max.y * escala * 0.4;
        const cx = { min: new THREE.Vector3(c.x - W / 2, Math.min(b.min.y * escala, -3), c.z - W / 2), max: new THREE.Vector3(c.x + W / 2, topo, c.z + W / 2) };
        solidos.push(cx); caixasNavio.push(cx);
        partes.push({ c, topo, t });
      }
      m.traverse((o) => { if (o.isMesh) acertaveis.push(o); });
      // a escada de subir: no lado do navio virado para a praia, na parte mais baixa do convés (longe das pontas)
      const meio = partes.filter((pp) => pp.t > 0.15 && pp.t < 0.85), alvo = (meio.length ? meio : partes).reduce((a, c) => (c.topo < a.topo ? c : a));
      const lado = g.localToWorld(new THREE.Vector3(eixoX ? 0 : 1, 0, eixoX ? 1 : 0)).sub(g.position).normalize();
      if (lado.x * -alvo.c.x + lado.z * -alvo.c.z < 0) lado.negate(); // o lado que olha para a praia (o centro do mundo)
      const ex = alvo.c.x + lado.x * W / 2, ez = alvo.c.z + lado.z * W / 2, y0 = -1.35, y1 = alvo.topo;
      const esc = new THREE.Group(); esc.position.set(ex + lado.x * 0.12, 0, ez + lado.z * 0.12); esc.rotation.y = Math.atan2(lado.x, lado.z); grupo.add(esc);
      const alto = y1 - y0 + 1.1;
      for (const sx of [-0.3, 0.3]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.06, alto, 0.06), metalEscada); tr.position.set(sx, y0 + alto / 2, 0); esc.add(tr); }
      for (let yy = y0 + 0.3; yy < y1 + 0.05; yy += 0.32) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), metalEscada); d.rotation.z = Math.PI / 2; d.position.set(0, yy, 0); esc.add(d); }
      const e = { x: ex, z: ez, nx: lado.x, nz: lado.z, y0, y1, navio: true };
      escadasNavio.push(e); aoTerEscada(e);
      // os lugares dos guardas: no convés, em volta da escada (dentro da mesma parte do navio, para ficarem na mesma
      // altura), olhando para a praia
      const ao = g.localToWorld(new THREE.Vector3(eixoX ? 1 : 0, 0, eixoX ? 0 : 1)).sub(g.position).normalize();
      const lugares = [[-0.33, 0.12], [0.33, 0.12], [0, 0.3]].map(([fa, fl], k) => ({
        x: alvo.c.x + ao.x * W * fa - lado.x * W * fl, z: alvo.c.z + ao.z * W * fa - lado.z * W * fl, y: alvo.topo,
        ang: Math.atan2(lado.x, lado.z) + (k - 1) * 0.5 }));
      prontos.push({ id, lugares }); aoNavioPronto(id, lugares);
    }).catch(() => {});
    return g;
  }
  // ---- a barcaça de desembarque: casco quadrado, paredes, a rampa da frente baixada na areia
  function barcaca({ x, z, ang }) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ang; grupo.add(g);
    const C = 18, W = 6.4;
    const peca = (lx, ly, lz, px, py, pz, m = metal, rx = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), m); b.position.set(px, py, pz); b.rotation.x = rx; b.castShadow = b.receiveShadow = true; g.add(b); caixas.push(b); return b; };
    peca(W, 1.6, C, 0, -0.3, 0, casco);                  // o fundo
    peca(0.3, 2.6, C, -W / 2, 1.6, 0); peca(0.3, 2.6, C, W / 2, 1.6, 0); // as paredes
    peca(W, 2.6, 0.3, 0, 1.6, -C / 2);                   // a popa
    peca(W - 0.8, 3.2, 2.4, 0, 3.1, -C / 2 + 1.4, metalEscuro); // a cabine do piloto
    const rampa = peca(W - 0.3, 0.25, 4.2, 0, 0.2, C / 2 + 1.7, metal, 0.42); // a rampa, deitada na areia
    rampa.rotation.x = 0.32;
    g.updateMatrixWorld(true);
    for (const m of g.children) solida(m);
    return g;
  }
  // ---- os destroços da praia (cópias instanciadas: uma malha por tipo)
  const geoOurico = (() => {
    const viga = () => new THREE.BoxGeometry(2.6, 0.2, 0.2);
    const a = viga(); a.rotateZ(0.62); const b = viga(); b.rotateZ(-0.62); b.rotateY(Math.PI / 2); const c = viga(); c.rotateY(Math.PI / 4); c.rotateX(0.9);
    const m = mergeGeometries([a, b, c]); m.translate(0, 0.78, 0); return m;
  })();
  const geoSacos = (() => {
    const l = [];
    for (let fil = 0; fil < 3; fil++) for (let i = 0; i < 5 - fil; i++) { const s = new THREE.BoxGeometry(0.62, 0.22, 0.38, 2, 1, 1); s.translate((i - (4 - fil) / 2) * 0.62, 0.11 + fil * 0.21, 0); l.push(s); }
    return mergeGeometries(l);
  })();
  const TIPOS = [
    { nome: 'ourico', geo: geoOurico, mat: ferrugem, n: 34, caixa: [2.2, 1.6, 2.2] },
    { nome: 'sacos', geo: geoSacos, mat: lona, n: 16, caixa: [3.1, 0.66, 0.4] },
    { nome: 'bloco', geo: new THREE.BoxGeometry(1.3, 1.1, 1.3).translate(0, 0.45, 0), mat: concreto, n: 18, caixa: [1.3, 1.0, 1.3], tomba: 0.35 },
    { nome: 'tabua', geo: new THREE.BoxGeometry(2.6, 0.08, 0.3).translate(0, 0.05, 0), mat: madeira, n: 22, caixa: null, tomba: 0.15 },
    { nome: 'chapa', geo: new THREE.BoxGeometry(3.2, 0.08, 1.6).translate(0, 0.35, 0), mat: ferrugem, n: 10, caixa: [3, 0.7, 1.4], tomba: 0.45 },
  ];
  const copias = TIPOS.map(() => []);
  const acampamentos = [];
  const naAreia = (x, z) => { const h = altura(x, z); return h > 0.25 && h < 6.5; };
  ANGULOS.forEach((ang, ia) => {
    const { rAreia, rAgua } = faixa(altura, ang);
    if (rAreia < 0 || rAgua < 0) return;
    const rnd = sorteio(4401 + ia * 977);
    const meio = (rAreia + rAgua) / 2, larguraPraia = rAgua - rAreia;
    const ponto = (dt, dr) => { const r = meio + dr, a = ang + dt / meio; return { x: Math.cos(a) * r, z: Math.sin(a) * r }; };
    // os guardas: espalhados no meio da praia, olhando para as montanhas
    const guardas = [];
    for (let k = 0; k < 7; k++) {
      for (let t = 0; t < 20; t++) {
        const p = ponto((rnd() - 0.5) * 70, (rnd() - 0.5) * Math.min(24, larguraPraia * 0.4));
        if (!naAreia(p.x, p.z)) continue;
        guardas.push({ x: p.x, z: p.z, ang: Math.atan2(-Math.cos(ang), -Math.sin(ang)) + (rnd() - 0.5) * 1.2, acamp: ia }); break;
      }
    }
    // os navios ancorados (paralelos à praia) e a barcaça com a rampa na areia
    const tang = Math.atan2(-Math.sin(ang), Math.cos(ang)); // ângulo de rotação.y que deixa a proa ao longo da praia
    const navios = [];
    // o porta-aviões (o comprimento dele é ao longo de z) e o navio de aço (ao longo de x), paralelos à praia
    navios.push(modelo('porta-avioes', { ...ponto(-60, rAgua - meio + 190), ang: tang + (ia % 2 ? Math.PI : 0), escala: 0.75, acamp: ia }));
    navios.push(modelo('transatlantico', { ...ponto(70, rAgua - meio + 95), ang: tang - Math.PI / 2, escala: 0.8, acamp: ia }));
    const pb = ponto(8, rAgua - meio + 8); navios.push(barcaca({ ...pb, ang: Math.atan2(-Math.cos(ang), -Math.sin(ang)) }));
    // os destroços em volta (só na areia, longe dos guardas)
    TIPOS.forEach((T, ti) => {
      for (let k = 0, tent = 0; k < T.n && tent < T.n * 8; tent++) {
        const p = ponto((rnd() - 0.5) * 150, (rnd() - 0.5) * larguraPraia * 0.8);
        if (!naAreia(p.x, p.z) || guardas.some((g) => Math.hypot(g.x - p.x, g.z - p.z) < 2.5)) continue;
        copias[ti].push({ x: p.x, z: p.z, y: altura(p.x, p.z), giro: rnd() * Math.PI * 2, tomba: (rnd() - 0.5) * (T.tomba || 0) }); k++;
      }
    });
    acampamentos.push({ ang, meio, rAreia, rAgua, centro: new THREE.Vector3(Math.cos(ang) * meio, 0, Math.sin(ang) * meio), guardas, navios });
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v1 = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  TIPOS.forEach((T, ti) => {
    const l = copias[ti]; if (!l.length) return;
    const inst = new THREE.InstancedMesh(T.geo, T.mat, l.length); inst.castShadow = inst.receiveShadow = true; inst.name = 'praia-' + T.nome;
    l.forEach((c, i) => {
      e.set(c.tomba, c.giro, c.tomba * 0.6, 'YXZ'); q.setFromEuler(e); p.set(c.x, c.y - 0.08, c.z);
      inst.setMatrixAt(i, m4.compose(p, q, v1));
      if (T.caixa) { // a caixa de batida (de pé, sem girar: um pouco menor que a coisa)
        const r = Math.max(T.caixa[0], T.caixa[2]) * 0.42;
        solidos.push({ min: new THREE.Vector3(c.x - r, c.y - 0.1, c.z - r), max: new THREE.Vector3(c.x + r, c.y + T.caixa[1], c.z + r) });
      }
    });
    inst.computeBoundingSphere(); grupo.add(inst); acertaveis.push(inst);
  });
  for (const c of caixas) { malhasSolidas.push(c); acertaveis.push(c); }
  /** O jogador está na areia da praia (depois das montanhas)? */
  const naPraia = (x, z) => Math.hypot(x, z) > 590 && altura(x, z) < 7.5;
  // de longe (atrás das montanhas), a praia não é desenhada
  function atualizar(cam) {
    const r = Math.hypot(cam.x, cam.z);
    grupo.visible = r > 380;
  }
  /** A altura do convés de um navio grande em (x, z), ou null fora dos navios. */
  function alturaNavio(x, z) {
    let h = null;
    for (const b of caixasNavio) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && (h === null || b.max.y > h)) h = b.max.y;
    return h;
  }
  return { grupo, acampamentos, naPraia, atualizar, guardas: acampamentos.flatMap((a) => a.guardas).concat(guardasNavio), guardasNavio, alturaNavio, escadasNavio,
    set aoNavioPronto(f) { aoNavioPronto = f; for (const p of prontos) f(p.id, p.lugares); }, set aoTerEscada(f) { aoTerEscada = f; for (const e of escadasNavio) f(e); } };
}
