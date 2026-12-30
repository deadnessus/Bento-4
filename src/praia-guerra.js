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
  const guardasNavio = [];       // { x, z, ang, acamp, navio }: um por guarda
  let aoNavioPronto = () => {};
  let nNavios = 0;
  const prontos = [];
  const cascoFundo = new THREE.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.65, metalness: 0.5 });
  const metalEscada = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.4, metalness: 0.8 });
  // a parte de dentro dos navios: paredes de metal pintado, chão de chapa, luzes do teto, caixotes e tambores
  const salaParede = new THREE.MeshStandardMaterial({ color: 0x7d8a86, roughness: 0.7, metalness: 0.3, side: THREE.BackSide });
  const salaChao = new THREE.MeshStandardMaterial({ color: 0x4a4f52, roughness: 0.55, metalness: 0.6 });
  const salaLuz = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xfff0d0, emissiveIntensity: 2.5 });
  const caixote = new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.85 });
  const tambor = new THREE.MeshStandardMaterial({ color: 0x3f5f3a, roughness: 0.5, metalness: 0.5 });
  const navios = [];             // { x, z, r, altura(x, z) }: cada navio grande, para achar a altura em cima dele
  const salas = [];              // a parte de dentro de cada navio (o jogo liga a escotilha: aoTerSala)
  const setasEscotilha = [];     // as setas acesas em cima das escotilhas (sobem e descem)
  let aoTerSala = () => {};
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
    const grade = fetch('modelos/navios/' + nome + '-conves.json').then((r) => r.json());
    Promise.all([modelos[nome], grade]).then(([cena0, G]) => {
      const m = cena0.clone(true); g.add(m);
      const b = new THREE.Box3().setFromObject(cena0), comp = b.getSize(new THREE.Vector3());
      g.updateMatrixWorld(true);
      const eixoX = comp.x > comp.z, larg = eixoX ? comp.z : comp.x;
      // a parte de baixo do casco: um bloco escuro e fechado do fundo do navio até 2 m embaixo da água (antes, por
      // baixo, dava para ver o vazio dentro do casco)
      const fundo = new THREE.Mesh(new THREE.BoxGeometry(eixoX ? comp.x * 0.96 : larg * 0.8, 1, eixoX ? larg * 0.8 : comp.z * 0.96), cascoFundo);
      const yFundo = -2 / escala, yTopo = Math.max(b.min.y + comp.y * 0.08, yFundo + 0.5);
      fundo.scale.y = yTopo - yFundo; fundo.position.set((b.min.x + b.max.x) / 2, (yTopo + yFundo) / 2, (b.min.z + b.max.z) / 2);
      fundo.castShadow = false; fundo.receiveShadow = true; g.add(fundo);
      m.traverse((o) => { if (o.isMesh) acertaveis.push(o); });

      // ---- a batida do navio (30/12/2026, "não quero que você atravesse nada nele"): uma grade de 2,5 m com a altura
      // do navio em cada ponto (medida antes, por cima, no próprio modelo: modelos/navios/<nome>-conves.json). Cada
      // ponto vira uma coluna do fundo até a altura dele: o convés, a ilha, as chaminés e as cabines seguram o corpo
      const P = G.passo, NX = G.nx, NZ = G.nz;
      const alt = (ix, iz) => (ix < 0 || iz < 0 || ix >= NX || iz >= NZ ? null : G.h[iz * NX + ix]);
      const meioCel = (ix, iz) => g.localToWorld(new THREE.Vector3(G.x0 + (ix + 0.5) * P, 0, G.z0 + (iz + 0.5) * P));
      const giro = Math.abs(Math.cos(ang)) + Math.abs(Math.sin(ang)), meia = P * escala / 2 * giro; // (a caixa reta cobre a célula girada)
      const fundoY = Math.min(b.min.y * escala, -3);
      const ao = g.localToWorld(new THREE.Vector3(eixoX ? 1 : 0, 0, eixoX ? 0 : 1)).sub(g.position).normalize();
      const lado = g.localToWorld(new THREE.Vector3(eixoX ? 0 : 1, 0, eixoX ? 1 : 0)).sub(g.position).normalize();
      if (lado.x * -g.position.x + lado.z * -g.position.z < 0) lado.negate(); // o lado que olha para a praia (o centro do mundo)
      // o lugar da parte de dentro: 7 células ao longo do navio e 3 de largura, no convés baixo e reto, perto do meio
      const iAo = (ix, iz) => (eixoX ? ix : iz), iLa = (ix, iz) => (eixoX ? iz : ix), NA = eixoX ? NX : NZ, NL = eixoX ? NZ : NX;
      const cel = (a, l) => (eixoX ? alt(a, l) : alt(l, a));
      let sala = null;
      for (let k = 0; k < NA && !sala; k++) {
        const a = Math.round(NA / 2) + (k % 2 ? 1 : -1) * Math.ceil(k / 2), l = Math.round(NL / 2);
        const h0 = cel(a, l); if (h0 === null) continue;
        let ok = true;
        for (let da = -4; da <= 4 && ok; da++) for (let dl = -2; dl <= 2 && ok; dl++) { const h = cel(a + da, l + dl); if (h === null || Math.abs(h - h0) > 0.6) ok = false; }
        if (ok && h0 * escala > 7) sala = { a, l, topo: h0 * escala };
      }
      // (o navio de aço tem o convés em degraus: aí vale qualquer lugar com casco em volta, embaixo do convés mais baixo)
      for (let k = 0; k < NA && !sala; k++) {
        const a = Math.round(NA / 2) + (k % 2 ? 1 : -1) * Math.ceil(k / 2), l = Math.round(NL / 2);
        let ok = true, menor = Infinity;
        for (let da = -4; da <= 4 && ok; da++) for (let dl = -2; dl <= 2 && ok; dl++) { const h = cel(a + da, l + dl); if (h === null) ok = false; else menor = Math.min(menor, h); }
        if (ok && menor * escala > 6.3) sala = { a, l, topo: menor * escala };
      }
      const inv0 = new THREE.Matrix4().copy(g.matrixWorld).invert(), q0 = new THREE.Vector3();
      const alturaEm = (x, z) => { q0.set(x, 0, z).applyMatrix4(inv0); const h = alt(Math.floor((q0.x - G.x0) / P), Math.floor((q0.z - G.z0) / P)); return h === null ? null : Math.max(1, h * escala); };
      const naSala = (ix, iz) => sala && Math.abs(iAo(ix, iz) - sala.a) <= 3 && Math.abs(iLa(ix, iz) - sala.l) <= 1;
      for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
        const h = alt(ix, iz); if (h === null) continue;
        const c = meioCel(ix, iz), topo = Math.max(1, h * escala);
        if (naSala(ix, iz)) { // em cima da sala: só o convés (meio metro); embaixo, o chão da sala
          solidos.push({ min: new THREE.Vector3(c.x - meia, topo - 0.5, c.z - meia), max: new THREE.Vector3(c.x + meia, topo, c.z + meia), conves: true });
          solidos.push({ min: new THREE.Vector3(c.x - meia, fundoY, c.z - meia), max: new THREE.Vector3(c.x + meia, sala.topo - 5, c.z + meia) });
        } else solidos.push({ min: new THREE.Vector3(c.x - meia, fundoY, c.z - meia), max: new THREE.Vector3(c.x + meia, topo, c.z + meia) });
      }
      // a altura em cima do navio (para os guardas): pela grade, sem passar por todas as caixas
      const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), q = new THREE.Vector3();
      navios.push({ x: g.position.x, z: g.position.z, r: Math.max(comp.x, comp.z) * escala * 0.75, altura: (x, z) => {
        q.set(x, 0, z).applyMatrix4(inv);
        const h = alt(Math.floor((q.x - G.x0) / P), Math.floor((q.z - G.z0) / P));
        return h === null ? null : Math.max(1, h * escala);
      } });

      // ---- a escada de subir: no lado virado para a praia, na altura da sala (ou no meio do navio)
      const aEsc = sala ? sala.a : Math.round(NA / 2);
      let lBorda = Math.round(NL / 2), passoL = (eixoX ? lado.dot(g.localToWorld(new THREE.Vector3(0, 0, 1)).sub(g.position)) : lado.dot(g.localToWorld(new THREE.Vector3(1, 0, 0)).sub(g.position))) > 0 ? 1 : -1;
      while (cel(aEsc, lBorda + passoL) !== null) lBorda += passoL;
      const hEsc = cel(aEsc, lBorda), cBorda = eixoX ? meioCel(aEsc, lBorda) : meioCel(lBorda, aEsc);
      // (a beirada às vezes é mais baixa que o convés: a escada vai até a altura do convés logo atrás dela, e um degrau
      // de metal cobre a beirada até lá, para sair da escada direto no convés)
      const hDentro = Math.max(hEsc, cel(aEsc, lBorda - passoL) ?? hEsc, cel(aEsc, lBorda - 2 * passoL) ?? hEsc);
      const ex = cBorda.x + lado.x * (meia + 0.05), ez = cBorda.z + lado.z * (meia + 0.05), y0 = -1.35, y1 = Math.max(1, hDentro * escala);
      if (hDentro > hEsc + 0.05) {
        solidos.push({ min: new THREE.Vector3(cBorda.x - meia, fundoY, cBorda.z - meia), max: new THREE.Vector3(cBorda.x + meia, y1, cBorda.z + meia) });
        const deg = new THREE.Mesh(new THREE.BoxGeometry(P * escala, y1 - hEsc * escala, P * escala), metalEscuro);
        deg.position.set(cBorda.x, (y1 + hEsc * escala) / 2, cBorda.z); deg.rotation.y = Math.atan2(lado.x, lado.z); deg.receiveShadow = true; grupo.add(deg);
      }
      const esc = new THREE.Group(); esc.position.set(ex + lado.x * 0.12, 0, ez + lado.z * 0.12); esc.rotation.y = Math.atan2(lado.x, lado.z); grupo.add(esc);
      const alto = y1 - y0 + 1.1;
      for (const sx of [-0.3, 0.3]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.06, alto, 0.06), metalEscada); tr.position.set(sx, y0 + alto / 2, 0); esc.add(tr); }
      for (let yy = y0 + 0.3; yy < y1 + 0.05; yy += 0.32) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), metalEscada); d.rotation.z = Math.PI / 2; d.position.set(0, yy, 0); esc.add(d); }
      // uma boia laranja acesa no pé da escada, para achar a subida de longe, nadando
      const boia = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.16, 10, 24), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 1.6 }));
      boia.rotation.x = Math.PI / 2; boia.position.set(ex + lado.x * 1.1, 0.08, ez + lado.z * 1.1); grupo.add(boia);
      const e = { x: ex, z: ez, nx: lado.x, nz: lado.z, y0, y1, navio: true };
      escadasNavio.push(e); aoTerEscada(e);

      // ---- a parte de dentro (30/12/2026): uma sala de carga embaixo do convés, com a escotilha no convés
      if (sala) {
        const cS = eixoX ? meioCel(sala.a, sala.l) : meioCel(sala.l, sala.a);
        const A = 7 * P * escala, B = 3 * P * escala, chao = sala.topo - 5, teto = sala.topo - 0.5, H = teto - chao;
        const S = new THREE.Group(); S.position.set(cS.x, chao, cS.z); S.rotation.y = Math.atan2(-ao.z, ao.x); grupo.add(S); // x da sala = ao longo do navio
        const peca = (lx, ly, lz, px, py, pz, mat) => { const p = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), mat); p.position.set(px, py, pz); p.castShadow = p.receiveShadow = true; S.add(p); return p; };
        // a caixa da sala (paredes, chão e teto por dentro)
        const caixa = new THREE.Mesh(new THREE.BoxGeometry(A, H, B), salaParede); caixa.position.y = H / 2; caixa.receiveShadow = true; S.add(caixa);
        peca(A - 0.1, 0.04, B - 0.1, 0, 0.02, 0, salaChao);
        for (let k = -2; k <= 2; k++) peca(1.6, 0.06, 0.3, k * A / 5.5, H - 0.04, 0, salaLuz); // as luzes do teto
        for (const sx of [-1, 1]) peca(A - 0.4, 0.12, 0.12, 0, H - 0.3, sx * (B / 2 - 0.25), metalEscuro); // canos
        // caixotes e tambores (de verdade: não dá para atravessar)
        const solidoNaSala = (lx, lz, rx, rz, alto) => {
          const w = S.localToWorld(new THREE.Vector3(lx, 0, lz)), r = Math.max(rx, rz) * giro;
          solidos.push({ min: new THREE.Vector3(w.x - r, chao, w.z - r), max: new THREE.Vector3(w.x + r, chao + alto, w.z + r) });
        };
        for (const [lx, lz, t] of [[-A / 2 + 1.1, -B / 2 + 0.9, 1.2], [-A / 2 + 2.5, -B / 2 + 0.9, 1.2], [-A / 2 + 1.1, -B / 2 + 0.9, 1.2], [A / 2 - 1.2, B / 2 - 0.9, 1.4], [A / 2 - 2.8, B / 2 - 0.9, 1.0]]) {
          const c = peca(t, t, t, lx, t / 2, lz, caixote); solidoNaSala(lx, lz, t / 2, t / 2, t);
          c.rotation.y = (lx * 7) % 0.3;
        }
        for (const lz of [-0.6, 0.6]) { const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 12), tambor); tb.position.set(A / 2 - 1.0, 0.5, lz - B / 2 + 1.6); S.add(tb); solidoNaSala(A / 2 - 1.0, lz - B / 2 + 1.6, 0.35, 0.35, 1); }
        // a escada de dentro (até a escotilha) e a escotilha no convés, com a tampa aberta
        const xEsc = -A / 2 + 0.35, esc2 = new THREE.Group(); esc2.position.set(xEsc, 0, 0); S.add(esc2);
        for (const sz of [-0.3, 0.3]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.06, H + 1.2, 0.06), metalEscada); tr.position.set(0, (H + 1.2) / 2, sz); esc2.add(tr); }
        for (let yy = 0.3; yy < H + 0.8; yy += 0.32) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), metalEscada); d.rotation.x = Math.PI / 2; d.position.set(0, yy, 0); esc2.add(d); }
        // a escotilha (a entrada): no convés, logo ao lado do alto da escada de subir, com a tampa aberta, uma luz verde e
        // uma seta acesa em cima, para achar fácil (pedido do dono, 30/12/2026: "faça uma forma de entrar no navio")
        const hx = cBorda.x - lado.x * 2.2, hz = cBorda.z - lado.z * 2.2, hy = alturaEm(hx, hz) ?? y1;
        const esco = new THREE.Group(); esco.position.set(hx, hy, hz); esco.rotation.y = Math.atan2(lado.x, lado.z); grupo.add(esco);
        const borda = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 1.4), metalEscuro); borda.position.y = 0.17; esco.add(borda);
        const buraco = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 1.1), new THREE.MeshBasicMaterial({ color: 0x050505 })); buraco.position.y = 0.36; esco.add(buraco);
        const tampa = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.3), metalEscada); tampa.position.set(0, 0.95, -0.75); tampa.rotation.x = -Math.PI / 2 + 0.25; esco.add(tampa);
        const luz = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0x40ff60, emissive: 0x30ff50, emissiveIntensity: 3 })); luz.position.set(0.6, 0.45, 0.6); esco.add(luz);
        const seta = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 16), new THREE.MeshStandardMaterial({ color: 0x40ff60, emissive: 0x30ff50, emissiveIntensity: 2 })); seta.rotation.x = Math.PI; seta.position.y = 2.6; esco.add(seta);
        setasEscotilha.push({ seta, y: 2.6 });
        const dentro = S.localToWorld(new THREE.Vector3(xEsc + 1.2, 0, 0)), fora = new THREE.Vector3(hx + lado.x * 1.3, hy, hz + lado.z * 1.3);
        salas.push({ navio: id, escotilha: new THREE.Vector3(hx, hy + 0.6, hz), pe: S.localToWorld(new THREE.Vector3(xEsc + 0.3, 0, 0)),
          dentro: { x: dentro.x, y: chao + 0.02, z: dentro.z }, fora: { x: fora.x, y: hy + 0.02, z: fora.z }, ang: Math.atan2(ao.x, ao.z) });
        aoTerSala(salas[salas.length - 1]);
      }

      // ---- os lugares dos guardas: no convés, perto da escada, olhando para a praia
      const lugares = [];
      for (const [da, dl] of [[-2, -2], [2, -2], [0, -4]]) {
        const a = aEsc + da, l = lBorda - passoL * Math.abs(dl);
        const hc = cel(a, l); if (hc === null) continue;
        const c = eixoX ? meioCel(a, l) : meioCel(l, a);
        lugares.push({ x: c.x, z: c.z, y: Math.max(1, hc * escala), ang: Math.atan2(lado.x, lado.z) + da * 0.2,
          ronda: { x: ao.x * (da < 0 ? -1 : 1), z: ao.z * (da < 0 ? -1 : 1) }, rondaDist: P * escala * 1.5 });
      }
      if (!lugares.length) lugares.push({ x: cBorda.x - lado.x * 3, z: cBorda.z - lado.z * 3, y: y1, ang: Math.atan2(lado.x, lado.z), ronda: { x: ao.x, z: ao.z }, rondaDist: 3 });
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
  let tSeta = 0;
  function atualizar(cam) {
    const r = Math.hypot(cam.x, cam.z);
    grupo.visible = r > 380;
    tSeta += 1 / 60;
    for (const A of setasEscotilha) { A.seta.position.y = A.y + Math.sin(tSeta * 3) * 0.25; A.seta.rotation.y += 0.03; }
  }
  /** A altura do convés de um navio grande em (x, z), ou null fora dos navios. */
  function alturaNavio(x, z) {
    for (const N of navios) if (Math.abs(x - N.x) < N.r && Math.abs(z - N.z) < N.r) { const h = N.altura(x, z); if (h !== null) return h; }
    return null;
  }
  return { grupo, acampamentos, naPraia, atualizar, guardas: acampamentos.flatMap((a) => a.guardas).concat(guardasNavio), guardasNavio, alturaNavio, escadasNavio,
    salas, set aoTerSala(f) { aoTerSala = f; for (const S of salas) f(S); },
    set aoNavioPronto(f) { aoNavioPronto = f; for (const p of prontos) f(p.id, p.lugares); }, set aoTerEscada(f) { aoTerEscada = f; for (const e of escadasNavio) f(e); } };
}
