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
  const metalEscada = new THREE.MeshStandardMaterial({ color: 0x5c6267, roughness: 0.55, metalness: 0.7 });
  // a parte de dentro dos navios: paredes de metal pintado, chão de chapa, luzes do teto, caixotes e tambores
  // (um brilho fraco próprio nas paredes, no teto e no chão do porão: a luz das lâmpadas rebatendo, para nada ficar preto)
  // o porão (30/12/2026, "o mais realista possível"): chapas de aço fotografadas de verdade (Poly Haven, CC0), com
  // relevo, aspereza e brilho de metal: o piso de chapa, as paredes de aço enferrujado e o teto de chapa rebitada.
  // Um brilho fraco próprio (a luz das lâmpadas rebatendo) para nada ficar preto
  const salaParede2 = materialPBR('chapa-parede', { metros: 2.5, cor: 0xc8cfc8, metal: true, emissive: 0x3a403c, emissiveIntensity: 0.55 });
  const salaTeto = materialPBR('chapa-teto', { metros: 2, cor: 0xb8bcbc, metal: true, emissive: 0x222624, emissiveIntensity: 0.5 });
  const salaChao = materialPBR('chapa-piso', { metros: 1.5, metal: true, emissive: 0x1c2022, emissiveIntensity: 0.5 });
  const viga = materialPBR('chapa-parede', { metros: 1.5, cor: 0x9aa39c, metal: true, emissive: 0x222624, emissiveIntensity: 0.4 });
  const cano = materialPBR('metal', { metros: 1, cor: 0x8a8f94, metal: true });
  const canoQuente = materialPBR('metal-pintado', { metros: 1, cor: 0xb04a2a, metal: true });
  const gaiola = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.5, metalness: 0.8 });
  // os modelos do porão (Poly Haven, CC0): o barril de óleo e a caixa de munição
  const leitorPorao = new GLTFLoader();
  const modeloPorao = (n) => new Promise((ok) => leitorPorao.load('modelos/porao/' + n + '.glb', (g) => { g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); ok(g.scene); }, undefined, () => ok(null)));
  const PORAO = { barril: modeloPorao('barril'), municao: modeloPorao('caixa-municao'), militar: modeloPorao('caixote-militar'), madeira: modeloPorao('caixote-madeira') };
  const salaLuz = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xfff0d0, emissiveIntensity: 2.5 });
  const caixote = new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.85 });
  const navios = [];             // { x, z, r, altura(x, z) }: cada navio grande, para achar a altura em cima dele
  const salas = [];              // a parte de dentro de cada navio (o jogo liga a escotilha: aoTerSala)
  const setasEscotilha = [];     // as setas acesas em cima das escotilhas (sobem e descem)
  let aoTerSala = () => {};
  function modelo(nome, { x, z, ang, escala, acamp }) {
    const id = nNavios++;
    for (let k = 0; k < 20; k++) guardasNavio.push({ x, z, ang: ang + k * 2, acamp, navio: id, dentro: k >= 4 }); // 4 no convés e 16 no porão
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
      const iAo = (ix, iz) => (eixoX ? ix : iz), iLa = (ix, iz) => (eixoX ? iz : ix), NA = eixoX ? NX : NZ, NL = eixoX ? NZ : NX;
      const cel = (a, l) => (eixoX ? alt(a, l) : alt(l, a));
      void iAo; void iLa;
      // ---- a parte de dentro (30/12/2026, pedido do dono: "toda a parte de baixo do navio"): embaixo do convés mais
      // baixo, o navio inteiro é um porão por onde se anda. As células da beirada continuam colunas (o casco); as de
      // dentro têm o chão do porão embaixo e o convés em cima
      const dentroCel = (ix, iz) => alt(ix, iz) !== null && alt(ix - 1, iz) !== null && alt(ix + 1, iz) !== null && alt(ix, iz - 1) !== null && alt(ix, iz + 1) !== null;
      const hs = []; for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) if (dentroCel(ix, iz)) hs.push(alt(ix, iz));
      hs.sort((x0, x1) => x0 - x1);
      const convesBaixo = hs.length ? hs[Math.floor(hs.length * 0.1)] * escala : 0;
      const teto = convesBaixo - 0.5, chao = Math.max(0.8, teto - 4.6);
      const temPorao = hs.length > 20 && teto - chao > 2.8;
      const noPorao = (ix, iz) => temPorao && dentroCel(ix, iz) && alt(ix, iz) * escala >= teto + 0.3;
      // o porão é desenhado num grupo reto com o navio (sem a escala do modelo): x e z em metros, como na grade
      const D = new THREE.Group(); D.position.copy(g.position); D.rotation.y = ang; D.visible = false; grupo.add(D);
      const loc = (ix, iz) => new THREE.Vector3((G.x0 + (ix + 0.5) * P) * escala, 0, (G.z0 + (iz + 0.5) * P) * escala);
      const C = P * escala;
      for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
        const h = alt(ix, iz); if (h === null) continue;
        const c = meioCel(ix, iz), topo = Math.max(1, h * escala);
        if (noPorao(ix, iz)) {
          solidos.push({ min: new THREE.Vector3(c.x - meia, fundoY, c.z - meia), max: new THREE.Vector3(c.x + meia, chao, c.z + meia) });
          solidos.push({ min: new THREE.Vector3(c.x - meia, teto, c.z - meia), max: new THREE.Vector3(c.x + meia, topo, c.z + meia), teto: true });
        } else solidos.push({ min: new THREE.Vector3(c.x - meia, fundoY, c.z - meia), max: new THREE.Vector3(c.x + meia, topo, c.z + meia) });
      }
      // a altura em cima do navio (para os guardas do convés) e o chão do porão (para quem está dentro)
      const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), q = new THREE.Vector3();
      const celDe = (x, z) => { q.set(x, 0, z).applyMatrix4(inv); return [Math.floor((q.x - G.x0) / P), Math.floor((q.z - G.z0) / P)]; };
      const N = { id, x: g.position.x, z: g.position.z, r: Math.max(comp.x, comp.z) * escala * 0.75, D, teto, chao, casco: [m, fundo],
        altura: (x, z) => { const [ix, iz] = celDe(x, z); const h = alt(ix, iz); return h === null ? null : Math.max(1, h * escala); },
        porao: (x, z) => { const [ix, iz] = celDe(x, z); return noPorao(ix, iz); } };
      navios.push(N);
      const alturaEm = N.altura;

      // ---- a escada de subir: no lado virado para a praia, na altura da sala (ou no meio do navio)
      const aEsc = Math.round(NA / 2);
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

      // ---- o porão: chão, teto, paredes, colunas, caixotes, luzes, a escada de dentro e a escotilha no convés
      if (temPorao) {
        const H = teto - chao;
        const livres = [];       // as células do porão onde não há nada (para os guardas, a cela e a entrada)
        const cels = []; for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) if (noPorao(ix, iz)) cels.push([ix, iz]);
        // a entrada: a célula do porão mais perto da escotilha (no convés, ao lado do alto da escada)
        const hx = cBorda.x - lado.x * 2.2, hz = cBorda.z - lado.z * 2.2, hy = alturaEm(hx, hz) ?? y1;
        // (só uma célula com o porão em volta toda, para não nascer encostado no casco)
        const folgada = ([ix, iz]) => [-2, -1, 0, 1, 2].every((dx) => [-2, -1, 0, 1, 2].every((dz) => noPorao(ix + dx, iz + dz)));
        const boas = cels.filter(folgada), lista = boas.length ? boas : cels;
        const pe = lista.reduce((m0, c) => { const w = meioCel(c[0], c[1]); const d = Math.hypot(w.x - hx, w.z - hz); return d < m0.d ? { c, d } : m0; }, { c: lista[0], d: Infinity }).c;
        const wPe = meioCel(pe[0], pe[1]);
        // a cela da missão (só no 1º porta-aviões, o da praia do leste): uma área livre de 8 m, a uns 15 m da entrada
        let cela = null;
        if (id === 0) {
          const livre8 = (w) => cels.filter((c) => { const v = meioCel(c[0], c[1]); return Math.abs(v.x - w.x) < 4.2 && Math.abs(v.z - w.z) < 4.2; }).length;
          let melhor = null;
          for (const c of cels) { const w = meioCel(c[0], c[1]); const d = Math.hypot(w.x - wPe.x, w.z - wPe.z); if (d < 11 || d > 30) continue; const n = livre8(w); if (!melhor || n > melhor.n || (n === melhor.n && d < melhor.d)) melhor = { w, n, d }; }
          if (melhor) cela = melhor.w;
        }
        const longeDe = (w, p, r) => !p || Math.hypot(w.x - p.x, w.z - p.z) > r;
        // as peças desenhadas (uma de cada tipo para o navio todo)
        const nChao = cels.length;
        const iChao = new THREE.InstancedMesh(new THREE.BoxGeometry(C, 0.12, C), salaChao, nChao), iTeto = new THREE.InstancedMesh(new THREE.BoxGeometry(C, 0.12, C), salaTeto, nChao);
        const paredes = [];
        const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), um = new THREE.Vector3(1, 1, 1), pp = new THREE.Vector3();
        cels.forEach(([ix, iz], k) => {
          const l = loc(ix, iz);
          iChao.setMatrixAt(k, m4.compose(pp.set(l.x, chao - 0.06, l.z), qq.identity(), um));
          iTeto.setMatrixAt(k, m4.compose(pp.set(l.x, teto + 0.06, l.z), qq.identity(), um));
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!noPorao(ix + dx, iz + dz)) paredes.push([l.x + dx * C / 2, l.z + dz * C / 2, dx !== 0]);
        });
        const iPar = new THREE.InstancedMesh(new THREE.BoxGeometry(C, H, 0.2), salaParede2, paredes.length);
        paredes.forEach(([x0, z0, gira], k) => { qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), gira ? Math.PI / 2 : 0); iPar.setMatrixAt(k, m4.compose(pp.set(x0, chao + H / 2, z0), qq, um)); });
        // colunas a cada 4 células e caixotes aqui e ali (não perto da entrada nem da cela)
        const colunas = [], caixotes = [];
        cels.forEach(([ix, iz]) => {
          const w = meioCel(ix, iz);
          if (!longeDe(w, wPe, 5) || !longeDe(w, cela, 6.5)) return;
          if (ix % 4 === 0 && iz % 4 === 0) colunas.push([ix, iz]);
          else if (((ix * 73 + iz * 151 + id * 37) % 23) === 0) caixotes.push([ix, iz]);
          else livres.push(w);
        });
        // as colunas: vigas em I de aço (duas abas e a alma), do chão ao teto
        const vigaI = mergeGeometries([new THREE.BoxGeometry(0.5, H, 0.06).translate(0, 0, 0.22), new THREE.BoxGeometry(0.5, H, 0.06).translate(0, 0, -0.22), new THREE.BoxGeometry(0.06, H, 0.44)]);
        const iCol = new THREE.InstancedMesh(vigaI, viga, colunas.length);
        colunas.forEach(([ix, iz], k) => { const l = loc(ix, iz); iCol.setMatrixAt(k, m4.compose(pp.set(l.x, chao + H / 2, l.z), qq.identity(), um));
          const w = meioCel(ix, iz), r = 0.3 * giro; solidos.push({ min: new THREE.Vector3(w.x - r, chao, w.z - r), max: new THREE.Vector3(w.x + r, teto, w.z + r) }); });
        // a carga: pilhas de caixotes, barris de óleo em grupos e caixas de munição (os barris e as caixas são modelos de verdade)
        const pilhas = [], barris = [], municoes = [];
        caixotes.forEach((c, k) => (k % 3 === 0 ? barris : k % 3 === 1 ? pilhas : municoes).push(c));
        // as pilhas: caixotes de verdade (Poly Haven, CC0), o militar e o de madeira de navio, dois um em cima do outro
        const pilhaDe = (lista, prom, tam) => prom.then((m0) => { if (!m0) return;
          const b0 = new THREE.Box3().setFromObject(m0), sz = b0.getSize(new THREE.Vector3()), k0 = tam / Math.max(sz.x, sz.z), cx = (b0.min.x + b0.max.x) / 2, cz = (b0.min.z + b0.max.z) / 2;
          const alto = sz.y * k0;
          lista.forEach(([ix, iz]) => { const l = loc(ix, iz);
            for (let n = 0; n < 2; n++) { const g0 = new THREE.Group(), c = m0.clone(); c.scale.setScalar(k0); c.position.set(-cx * k0, -b0.min.y * k0, -cz * k0); g0.add(c);
              g0.position.set(l.x + (n ? 0.06 : 0), chao + n * alto, l.z - (n ? 0.05 : 0)); g0.rotation.y = (ix * 13 % 5) * 0.06 + n * (0.3 + (iz % 3) * 0.1); D.add(g0); }
            const w = meioCel(ix, iz), r = tam * 0.55 * giro; solidos.push({ min: new THREE.Vector3(w.x - r, chao, w.z - r), max: new THREE.Vector3(w.x + r, chao + alto * 2, w.z + r) }); }); });
        pilhaDe(pilhas.filter((_, k) => k % 2 === 0), PORAO.militar, 1.3);
        pilhaDe(pilhas.filter((_, k) => k % 2 === 1), PORAO.madeira, 1.3);
        const pegaModelo = (onde, lista, quantos, prom) => prom.then((m0) => { if (!m0) return; const b0 = new THREE.Box3().setFromObject(m0), alto = b0.max.y - b0.min.y;
          lista.forEach(([ix, iz]) => { const l = loc(ix, iz);
            for (let n = 0; n < quantos; n++) { const c = m0.clone(); const a0 = n * 2.4 + ix; c.position.set(l.x + Math.cos(a0) * (quantos > 1 ? 0.45 : 0), chao - b0.min.y, l.z + Math.sin(a0) * (quantos > 1 ? 0.45 : 0)); c.rotation.y = ix * 1.7 + n; onde.add(c); }
            const w = meioCel(ix, iz), r = (quantos > 1 ? 0.8 : 0.45) * giro; solidos.push({ min: new THREE.Vector3(w.x - r, chao, w.z - r), max: new THREE.Vector3(w.x + r, chao + alto, w.z + r) }); }); });
        pegaModelo(D, barris, 3, PORAO.barril);
        pegaModelo(D, municoes, 1, PORAO.municao.then((m0) => { if (m0) m0.scale.setScalar(1.6); return m0; }));
        // os canos no teto, ao longo do navio (frios e quentes), e as caixas de luz com grade
        const canos = new THREE.Group(); D.add(canos);
        const ladoMin = Math.min(...cels.map(([ix, iz]) => (eixoX ? iz : ix))), ladoMax = Math.max(...cels.map(([ix, iz]) => (eixoX ? iz : ix)));
        const aoMin = Math.min(...cels.map(([ix, iz]) => (eixoX ? ix : iz))), aoMax = Math.max(...cels.map(([ix, iz]) => (eixoX ? ix : iz)));
        [[0.25, 0.12, cano], [0.5, 0.08, canoQuente], [0.75, 0.12, cano]].forEach(([f, r, mat]) => {
          const li = Math.round(ladoMin + (ladoMax - ladoMin) * f);
          const p0 = eixoX ? loc(aoMin, li) : loc(li, aoMin), p1 = eixoX ? loc(aoMax, li) : loc(li, aoMax);
          const comp0 = p0.distanceTo(p1) + C; const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, comp0, 10), mat);
          t.position.set((p0.x + p1.x) / 2, teto - 0.35 - r, (p0.z + p1.z) / 2); if (eixoX) t.rotation.z = Math.PI / 2; else t.rotation.x = Math.PI / 2; canos.add(t);
        });
        // as luzes do teto: uma faixa acesa a cada 2 células
        const luzes = cels.filter(([ix, iz]) => ix % 2 === 0 && iz % 2 === 0);
        // cada luz: um tubo aceso dentro de uma grade de proteção (como as luzes de navio)
        const iLuz = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 1.2, 8).rotateZ(Math.PI / 2).rotateY(eixoX ? 0 : Math.PI / 2), salaLuz, luzes.length);
        const grade0 = mergeGeometries([0.25, 0, -0.25].flatMap((dz) => [new THREE.BoxGeometry(1.4, 0.02, 0.02).translate(0, -0.12, dz)]).concat([new THREE.BoxGeometry(1.4, 0.04, 0.34).translate(0, 0.08, 0)]));
        const iGrade = new THREE.InstancedMesh(grade0.rotateY(eixoX ? 0 : Math.PI / 2), gaiola, luzes.length);
        luzes.forEach(([ix, iz], k) => { const l = loc(ix, iz); iLuz.setMatrixAt(k, m4.compose(pp.set(l.x, teto - 0.2, l.z), qq.identity(), um)); iGrade.setMatrixAt(k, m4.compose(pp.set(l.x, teto - 0.2, l.z), qq.identity(), um)); });
        iGrade.frustumCulled = false; D.add(iGrade);
        // (o teto faz sombra: com você no porão o casco não é desenhado, e sem ela o sol entrava e clareava as paredes)
        for (const im of [iChao, iTeto, iPar, iCol, iLuz]) { im.receiveShadow = true; im.castShadow = im !== iLuz && im !== iChao; im.frustumCulled = false; D.add(im); }
        for (const im of [iTeto, iPar]) im.layers.enable(3); // (a sombra de longe do sol só desenha a camada 3)
        for (const im of [iPar, iCol]) acertaveis.push(im);
        // a escada de dentro, no pé da entrada (até o teto)
        const lp = loc(pe[0], pe[1]), escD = new THREE.Group(); escD.position.set(lp.x, chao, lp.z); D.add(escD);
        for (const sx of [-0.3, 0.3]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.06, H, 0.06), metalEscada); tr.position.set(sx, H / 2, 0); escD.add(tr); }
        for (let yy = 0.3; yy < H; yy += 0.32) { const dd = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), metalEscada); dd.rotation.z = Math.PI / 2; dd.position.set(0, yy, 0); escD.add(dd); }
        // a escotilha no convés: tampa aberta, luz verde e uma seta verde acesa em cima
        const esco = new THREE.Group(); esco.position.set(hx, hy, hz); esco.rotation.y = Math.atan2(lado.x, lado.z); grupo.add(esco);
        const borda = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, 1.4), metalEscuro); borda.position.y = 0.17; esco.add(borda);
        const buraco = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 1.1), new THREE.MeshBasicMaterial({ color: 0x050505 })); buraco.position.y = 0.36; esco.add(buraco);
        const tampa = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.3), metalEscada); tampa.position.set(0, 0.95, -0.75); tampa.rotation.x = -Math.PI / 2 + 0.25; esco.add(tampa);
        const verde = new THREE.MeshStandardMaterial({ color: 0x40ff60, emissive: 0x30ff50, emissiveIntensity: 2.5 });
        const bolinha = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), verde); bolinha.position.set(0.6, 0.45, 0.6); esco.add(bolinha);
        const seta = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 16), verde); seta.rotation.x = Math.PI; seta.position.y = 2.6; esco.add(seta);
        setasEscotilha.push({ seta, y: 2.6 });
        const dentro = new THREE.Vector3(wPe.x + ao.x * 1.0, chao + 0.02, wPe.z + ao.z * 1.0), fora = new THREE.Vector3(hx + lado.x * 1.3, hy + 0.02, hz + lado.z * 1.3);
        const S = { navio: id, escotilha: new THREE.Vector3(hx, hy + 0.6, hz), pe: new THREE.Vector3(wPe.x, chao, wPe.z), dentro, fora, ang: Math.atan2(ao.x, ao.z), chao, teto };
        if (cela) { const s0 = wPe.x < cela.x ? 1 : -1; S.cela = { x: cela.x - s0 * 2.3, y: chao, z: cela.z, s: s0 }; } // (as grades viradas para a entrada)
        salas.push(S); aoTerSala(S);
        N.livres = livres;
      }

      // ---- os lugares dos guardas: 3 no convés, perto da escada, e 4 no porão, espalhados
      const lugares = [];
      for (const [da, dl] of [[-2, -2], [2, -2], [0, -4], [-5, -3]]) {
        const a0 = aEsc + da, l0 = lBorda - passoL * Math.abs(dl);
        const hc = cel(a0, l0); if (hc === null) continue;
        const c = eixoX ? meioCel(a0, l0) : meioCel(l0, a0);
        lugares.push({ x: c.x, z: c.z, y: Math.max(1, hc * escala), ang: Math.atan2(lado.x, lado.z) + da * 0.2,
          ronda: { x: ao.x * (da < 0 ? -1 : 1), z: ao.z * (da < 0 ? -1 : 1) }, rondaDist: P * escala * 1.5 });
      }
      if (!lugares.length) lugares.push({ x: cBorda.x - lado.x * 3, z: cBorda.z - lado.z * 3, y: y1, ang: Math.atan2(lado.x, lado.z), ronda: { x: ao.x, z: ao.z }, rondaDist: 3 });
      const lugaresDentro = [];
      if (N.livres && N.livres.length) {
        const L0 = N.livres;
        for (let k = 0; k < 16; k++) { const w = L0[Math.floor((k + 0.5) / 16 * L0.length)];
          lugaresDentro.push({ x: w.x, z: w.z, y: chao, chaoY: chao, ang: Math.atan2(ao.x, ao.z) + k * 1.6, ronda: { x: ao.x * (k % 2 ? 1 : -1), z: ao.z * (k % 2 ? 1 : -1) }, rondaDist: 6 }); }
      }
      prontos.push({ id, lugares, lugaresDentro }); aoNavioPronto(id, lugares, lugaresDentro);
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
  // a luz do porão: uma lâmpada que acompanha a câmera dentro do navio (fica sempre na cena, apagada lá fora, para
  // não mudar o número de luzes, o que faria a placa de vídeo refazer os materiais)
  const luzPorao = new THREE.PointLight(0xfff0d8, 0, 22, 1.6); cena.add(luzPorao);
  /** Em que navio (id) o ponto está, dentro do porão? null se não está em nenhum. */
  function dentroDe(x, y, z) {
    for (const N of navios) if (N.D && Math.abs(x - N.x) < N.r && Math.abs(z - N.z) < N.r && y < N.teto + 0.3 && y > N.chao - 1.5 && N.porao(x, z)) return N.id;
    return null;
  }
  /** O chão do porão em (x, z) para quem está na altura y, ou null. */
  function chaoDentro(x, z, y) {
    for (const N of navios) if (N.D && Math.abs(x - N.x) < N.r && Math.abs(z - N.z) < N.r && y < N.teto + 0.3 && y > N.chao - 1.5 && N.porao(x, z)) return N.chao;
    return null;
  }
  let tSeta = 0;
  function atualizar(cam, jog = null) {
    const r = Math.hypot(cam.x, cam.z);
    grupo.visible = r > 380;
    // o porão só é desenhado com a câmera dentro dele (de fora, o casco esconde)
    let dentro = null;
    // o porão aparece com você dentro dele (pelo jogador, não só pela câmera: se a câmera encosta no casco, o porão
    // não pode sumir e mostrar o lado de fora)
    const em = (N, p, y0) => Math.abs(p.x - N.x) < N.r && Math.abs(p.z - N.z) < N.r && y0 < N.teto + 0.4 && y0 > N.chao - 1.5 && N.porao(p.x, p.z);
    for (const N of navios) {
      if (!N.D) continue; const v = em(N, cam, cam.y) || (jog && em(N, jog, jog.y + 0.5)); N.D.visible = v; if (v) dentro = N;
      // (30/12/2026, fotos do dono) o casco do modelo é mais estreito embaixo e cortava o porão por dentro (as
      // paredes lisas e cinzas no meio do porão): com você no porão, o navio de fora não é desenhado (as paredes
      // do porão fecham tudo)
      for (const o of N.casco) o.visible = !v;
    }
    if (dentro) { luzPorao.position.set(cam.x, dentro.teto - 0.6, cam.z); luzPorao.intensity = 11; } else luzPorao.intensity = 0;
    tSeta += 1 / 60;
    for (const A of setasEscotilha) { A.seta.position.y = A.y + Math.sin(tSeta * 3) * 0.25; A.seta.rotation.y += 0.03; }
  }
  /** A altura do convés de um navio grande em (x, z), ou null fora dos navios. */
  function alturaNavio(x, z) {
    for (const N of navios) if (Math.abs(x - N.x) < N.r && Math.abs(z - N.z) < N.r) { const h = N.altura(x, z); if (h !== null) return h; }
    return null;
  }
  return { grupo, acampamentos, naPraia, atualizar, guardas: acampamentos.flatMap((a) => a.guardas).concat(guardasNavio), guardasNavio, alturaNavio, escadasNavio,
    salas, dentroDe, chaoDentro, set aoTerSala(f) { aoTerSala = f; for (const S of salas) f(S); },
    set aoNavioPronto(f) { aoNavioPronto = f; for (const p of prontos) f(p.id, p.lugares, p.lugaresDentro); }, set aoTerEscada(f) { aoTerEscada = f; for (const e of escadasNavio) f(e); } };
}
