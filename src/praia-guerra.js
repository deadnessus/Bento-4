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
  function modelo(nome, { x, z, ang, escala }) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ang; g.scale.setScalar(escala); grupo.add(g);
    if (!modelos[nome]) modelos[nome] = new GLTFLoader().loadAsync('modelos/navios/' + nome + '.glb').then((gl) => {
      gl.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; for (const m of [].concat(o.material)) { m.envMapIntensity = 1; if (!/lamp|lit|glass/i.test(m.name)) { m.metalness = Math.max(m.metalness, 0.35); m.roughness = Math.min(Math.max(m.roughness, 0.45), 0.7); } } } });
      return gl.scene;
    });
    modelos[nome].then((cena0) => {
      const m = cena0.clone(true); g.add(m);
      // o tamanho no próprio navio (sem girar), e as caixas ao longo do comprimento dele, levadas para o mundo
      const b = new THREE.Box3().setFromObject(cena0), comp = b.getSize(new THREE.Vector3());
      g.updateMatrixWorld(true);
      const eixoX = comp.x > comp.z, L = eixoX ? comp.x : comp.z, W = (eixoX ? comp.z : comp.x) * escala, n = Math.ceil(L * escala / W);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, lx = eixoX ? b.min.x + t * comp.x : (b.min.x + b.max.x) / 2, lz = eixoX ? (b.min.z + b.max.z) / 2 : b.min.z + t * comp.z;
        const c = g.localToWorld(new THREE.Vector3(lx, 0, lz));
        solidos.push({ min: new THREE.Vector3(c.x - W / 2, b.min.y * escala, c.z - W / 2), max: new THREE.Vector3(c.x + W / 2, b.max.y * escala * 0.4, c.z + W / 2) });
      }
      m.traverse((o) => { if (o.isMesh) acertaveis.push(o); });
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
    navios.push(modelo('porta-avioes', { ...ponto(-60, rAgua - meio + 190), ang: tang + (ia % 2 ? Math.PI : 0), escala: 0.75 }));
    navios.push(modelo('transatlantico', { ...ponto(70, rAgua - meio + 95), ang: tang - Math.PI / 2, escala: 0.8 }));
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
  return { grupo, acampamentos, naPraia, atualizar, guardas: acampamentos.flatMap((a) => a.guardas) };
}
