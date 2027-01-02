// ERMO: mundo de teste de um RPG em 3D (terceira e primeira pessoa).
// Controles: teclado + mouse, controle de PS4/PS5/Xbox (Gamepad API) e toque.
// Three.js fica guardado em vendor/ (nada de fora). Gráficos em graficos.js, mundo em mundo.js, personagem em personagem.js, texturas em texturas.js.
import * as THREE from 'three';
import { ligarLuzAssada, ligarLuzChao, LUZ as LUZ_ASSADA, ajustarLuz } from './luz-assada.js';
import { VENTO } from './vento.js';
import { criarImpactos } from './impactos.js';
import { criarBarricadas } from './barricadas.js';
import { criarFachadas } from './fachadas.js';
import { criarAtmosfera } from './atmosfera.js';
import { criarEstrago } from './estrago.js';
import { criarObjetosCidade } from './objetos-cidade.js';
import { criarBeco, RET_BECO, BECO } from './beco.js';
import { MODO } from './modo.js'; // (02/01/2027: o dono pediu para tirar o botão da versão da foto; o beco só abre com ?beco no endereço)

// (02/01/2027) a tela preta de carregamento: mostra quanto já carregou e some quando o jogo está pronto
const telaCarregando = (() => {
  const el = document.getElementById('carregando'), pct = document.getElementById('carregando-pct'), barra = document.getElementById('carregando-barra');
  let maior = 0, fim = false, ultimo = performance.now();
  const mostrar = (f) => { maior = Math.max(maior, Math.min(0.99, f)); if (pct) pct.textContent = Math.round(maior * 100) + '%'; if (barra) barra.style.width = (maior * 100) + '%'; };
  THREE.DefaultLoadingManager.onProgress = (url, feitos, total) => { ultimo = performance.now(); if (total) mostrar(feitos / total * 0.95); };
  const inicio = performance.now();
  const sumir = () => { if (fim || !el) return; fim = true; if (pct) pct.textContent = '100%'; if (barra) barra.style.width = '100%'; setTimeout(() => el.classList.add('some'), 250); setTimeout(() => el.remove(), 1200); };
  const conferir = () => {
    if (fim) return;
    const E = window.__ermo, m = THREE.DefaultLoadingManager;
    const pronto = E && E.modelo && E.gfx && E.gfx.estado.luzImagem && performance.now() - ultimo > 1500;
    if (!pronto) mostrar(Math.max(maior, Math.min(0.9, (performance.now() - inicio) / 40000)));
    if (pronto || performance.now() - inicio > 90000) sumir(); else setTimeout(conferir, 300);
  };
  setTimeout(conferir, 500);
  return { sumir };
})();
import { materialPBR } from './pbr.js';
import { criarGraficos, NIVEIS, CICLO, DIR_SOL } from './graficos.js';
import { criarMundo, solidos, malhasSolidas, lugaresCaixas, LUZ_CHAO } from './mundo.js';
import { criarPersonagem } from './personagem.js';
import { carregarModelo } from './modelo.js';
import { criarArma, PENTE, criarModeloGranada, MODELO_DA_ARMA } from './arma.js';
import { criarParaquedas, desenharParaquedas } from './paraquedas.js';
import { criarParticulas } from './particulas.js';
import { criarAmbiente } from './ambiente.js';
import { criarEspalhados } from './espalhados.js';
import { criarPredio } from './predio.js';
import { criarCasa } from './casas.js';
import { planejarCidade, desenharCidade, PRACA } from './cidade.js';
import { criarAcampamento } from './acampamento.js';
import { criarGente } from './gente.js';
import { criarCarro } from './carro.js';
import { criarPraia } from './praia.js';
import { criarBau } from './bau.js';
import { criarCabana, criarCabanaReal } from './cabana.js';
import { criarGuia } from './guia.js';
import { criarResgate } from './resgate.js';
import { criarPraiaGuerra } from './praia-guerra.js';
import { CASAS_SECRETAS, MAR } from './mundo.js';
import { criarPostes } from './postes.js';
import { criarFratura } from './fratura.js';
import { mergeGeometries } from '../vendor/three-extras.min.js';
import { reflexoPlanar } from './reflexo.js';
import { criarPocas } from './ssr.js';
import { criarModeloChoque, CHOQUE } from './choque.js';
import { carregarModelos } from './predio.js';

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
  acelChao: 9,       // quão rápido chega na velocidade (no chão); menor = mais suave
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
  // escadas de mão
  subirEscada: 1.3,     // m/s
  subirEscadaRapido: 2.0, // segurando correr
  // vida e dano (quando a vida acaba, o personagem cai e o jogo recomeça do começo)
  vidaMax: 100,
  quedaSemDano: 3,      // cair até esta altura (m) não machuca
  danoPorMetro: 7,      // vida por metro a mais (4 m: 7; 8 m: 35; 12 m: 63)
  pancadaVel: 9,        // bater numa parede mais rápido que isto (m/s) machuca
  esperaCura: 4,        // segundos sem tomar dano até a vida voltar
  cura: 5,              // vida por segundo
  descidaParaquedas: -2.6, // m/s descendo com o paraquedas aberto
  // deslizar de joelhos (correndo + agachar)
  deslizeVel: 9.5,      // m/s no começo do deslize (no mínimo)
  deslizeAtrito: 5.5,   // m/s perdidos por segundo
  deslizeFim: 3.2,      // abaixo desta velocidade, levanta
  deslizeMax: 1.8,      // segundos, no máximo
  alturaDeslize: 1.0,   // altura do corpo deslizando
  gravidadeLadeira: 16, // quanto a ladeira empurra quem desliza (m/s² numa ladeira em pé)
  deslizeMaxVel: 22,    // m/s, no máximo
  // mortal para trás
  mortalVel: 8.5,       // m/s para cima (sobe uns 1,6 m)
  mortalTras: 2.6,      // m/s para trás
  gastoMortal: 14,      // fôlego
  ventoParaquedas: 4.5,    // m/s para os lados com o paraquedas aberto
  // nadar (no lago)
  nadar: 2.0,           // m/s
  nadarRapido: 3.2,     // m/s, segurando correr
  ombrosNaAgua: 1.35,   // o corpo fica com os ombros na linha da água (os pés esta distância abaixo dela)
};

// ---------------------------------------------------------------- Cena e gráficos
const canvas = $('campo');
const cena = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 1500);
const gfx = criarGraficos(canvas, cena, camera);
const mundo = criarMundo(cena);
// ---- O mundo limpo (27/12/2026, a pedido do dono): sobraram o personagem, as coisas dele (pistola, granadas,
// paraquedas e as roupas de guerreiro) e todos os efeitos de luz e de câmera. O chão é plano no meio, com
// colinas em volta e montanhas no fundo (src/mundo.js). A torre, a arena, o inimigo, o soldado, os carros,
// o barco, o lago, a colina torta, o escorregador, o prédio, as casinhas, as poças, os alvos, o canhão, os
// postes, as caixas e as coisas espalhadas saíram do jogo: estão guardados na branch, no commit bd4bcad
// (a versão completa). Os "vazios" abaixo ficam no lugar deles, para o resto do jogo continuar igual.
const vazioQueAcerta = { acertaveis: [], acertar: () => null, atualizar() {} };
const alvos = vazioQueAcerta, canhao = vazioQueAcerta;
const arena = { ANDAR: 4, torres: [], escadas: [], malhas: [], dentro: () => false };
const colina = { escadas: [], malhas: [], altura: mundo.altura, inclinacao: mundo.inclinacao };
// a água: o mar além das montanhas (o nado é o mesmo do lago de antes). É água onde o fundo fica mais de 1 m abaixo
// da superfície; na beira, o fundo sobe aos poucos e a pessoa sai andando da água.
let foraDaAgua = () => false; // o cais e o navio-prisão (src/resgate.js): em cima deles não é água
const lago = {
  agua: null, superficie: 0, altura: () => 0,
  naAgua: (x, z) => x * x + z * z > 500 * 500 && mundo.altura(x, z) < -1.0 && !foraDaAgua(x, z),
  paraFora: (x, z) => { const r = Math.hypot(x, z) || 1; return { x: -x / r, z: -z / r }; },
};
const portas = { portas: [], malhas: [], mexer() {}, atualizar() {}, reiniciar() {} };
const ninguem = () => ({ acertaveis: [], acertar: () => null, atualizar() {}, carregar: () => Promise.resolve(), reiniciar() {}, explosao: () => false, batalha: false, carregado: false, vida: 0 });
// partículas na placa de vídeo: poeira levada pelo vento e faíscas da granada (src/particulas.js)
const impactos = criarImpactos(cena); // (faíscas, estilhaços, fumaça, clarões e marcas de tiro)
const particulas = criarParticulas(cena, { quantidade: matchMedia('(pointer: coarse)').matches ? 2000 : 4000 });
// a altura do chão: o plano, as colinas e as montanhas
const terreno = mundo.altura;
// a praia além das montanhas, com os coqueiros (o mar é feito em src/mundo.js)
const praia = criarPraia(cena, { altura: mundo.altura, solidos, quantidade: matchMedia('(pointer: coarse)').matches ? 180 : 320 });
const escadas = [];
// ---- A cidade destruída no meio do mapa (28/12/2026): 4 prédios (o prédio do Bento, cada um com outra altura,
// outra cor e outros móveis, coisas soltas e destroços) e 9 casas destruídas (src/casas.js), cada uma diferente.
// Em volta do começo fica uma praça vazia.
// os 4 prédios grandes (o do Bento e 3 cópias diferentes) ficam entre as ruas que saem da praça
const PREDIOS = [
  { x: 15.5, z: -58, andares: 5, semente: 4242 },                    // o prédio do Bento, igual ao de antes
  { x: -58, z: 15.5, andares: 4, semente: 101, tom: 0xc4b2a2 },
  { x: 42.4, z: 42.4, andares: 6, semente: 202, tom: 0xe2d8cc },
  { x: -42.4, z: -42.4, andares: 4, semente: 303, tom: 0xb8a696 },
];
const retPredio = (op) => ({ x0: op.x - 19, x1: op.x + 19, z0: op.z - 9, z1: op.z + 12 });
// a planta da cidade: as ruas tortas e os lotes das casas e dos prédios pequenos (src/cidade.js)
const planta = planejarCidade(PREDIOS.map(retPredio).concat(MODO.beco ? [RET_BECO] : []), 600); // (na versão da foto, a área do beco fica livre)
const CASAS = planta.lotes;
const chaoCidade = desenharCidade(cena, planta, mundo.altura);
const predio = { pegaveis: [], malhas: [], retangulos: MODO.beco ? [RET_BECO] : [] }; // tudo da cidade junto: as coisas para pegar e as paredes
let materiaisCidade = {};
const cargas = [];
// as casas de longe não são desenhadas (nem na sombra): a névoa já esconde quase tudo lá (desde 28/12/2026: travava)
const casasLonge = [];
let proximaCasas = 0;
function esconderCasasLonge(cx, cz, agora) {
  if (agora < proximaCasas) return;
  proximaCasas = agora + 0.3;
  const lim = LONGE_CASAS[gfx.nivel] || 230;
  const limMoveis = (LONGE_COISAS[gfx.nivel] || 70) * 1.5;
  for (const c of casasLonge) { const d = Math.hypot(c.x - cx, c.z - cz); c.g.visible = d < lim; c.moveis.visible = d < limMoveis; }
  for (const b of blocosCasas) b.g.visible = Math.hypot(b.x - cx, b.z - cz) < lim + 40;
  // as armas no chão são pequenas: só de perto
  for (const a of armasNoChao) if (!a.pega) a.g.visible = Math.hypot(a.pos.x - cx, a.pos.z - cz) < 55;
  // os coqueiros ficam atrás das montanhas: só quando você está perto da praia
  praia.grupo.visible = Math.hypot(cx, cz) > 330;
  // os carros: de longe ficam escondidos (o que você está dirigindo, nunca)
  const limCarros = LONGE_CARROS[gfx.nivel] || 160;
  for (const c of carros) c.grupo.visible = c === carro || Math.hypot(c.grupo.position.x - cx, c.grupo.position.z - cz) < limCarros;
  // as coisas soltas (lixo, caixas, cadeiras...) só de perto: são pequenas e são muitas
  const limCoisas = LONGE_COISAS[gfx.nivel] || 70;
  for (const g of predio.pegaveis) if (g.onde === 'mundo' && g.centro) g.obj.visible = Math.hypot(g.centro.x - cx, g.centro.z - cz) < limCoisas;
}
const LONGE_CASAS = { alto: 380, medio: 330, baixo: 270, celular: 300 };
const LONGE_CARROS = { alto: 320, medio: 240, baixo: 170, celular: 200 };
const LONGE_COISAS = { alto: 110, medio: 85, baixo: 65, celular: 75 };
for (const op of PREDIOS) {
  // uma luz fraca lá dentro em cada prédio (luz demais pesa no celular)
  const p = criarPredio(cena, solidos, malhasSolidas, { ...op, luzes: 1 });
  if (!materiaisCidade.entulho) materiaisCidade = p.materiais;
  predio.malhas.push(...p.malhas);
  predio.retangulos.push(retPredio(op));
  cargas.push(p.carregar().then(() => predio.pegaveis.push(...p.pegaveis)).catch(() => {}));
}
const casasFeitas = [];
for (const op of CASAS) {
  const c = criarCasa(cena, solidos, malhasSolidas, { ...op, poucas: op.longe });
  casasFeitas.push(c);
  casasLonge.push({ g: c.grupo, moveis: c.detalhes, x: op.x, z: op.z, malhas: c.malhas });
  predio.retangulos.push(c.retangulo);
  cargas.push(c.carregar().then(() => predio.pegaveis.push(...c.pegaveis)).catch(() => {}));
}
// ---- juntar as paredes das casas vizinhas (desde 28/12/2026: travava). Cada casa já era uma peça por material;
// agora as casas de cada quadrado de 64 m viram uma peça só por material (o jogo desenha bem menos coisas por quadro).
const blocosCasas = [];
{
  const celulas = new Map();
  for (const c of casasLonge) {
    const k = Math.floor(c.x / 64) + ',' + Math.floor(c.z / 64);
    if (!celulas.has(k)) celulas.set(k, { x: 0, z: 0, n: 0, mats: new Map() });
    const cel = celulas.get(k); cel.x += c.x; cel.z += c.z; cel.n++;
    c.g.updateMatrixWorld(true);
    for (const m of c.malhas) {
      // casas diferentes têm materiais diferentes só na cor: a cor vai para os vértices e o material fica um só
      const mt = m.material, k = [mt.map?.uuid, mt.normalMap?.uuid, mt.roughnessMap?.uuid, mt.normalScale?.x, mt.roughness].join('|');
      if (!cel.mats.has(k)) cel.mats.set(k, []);
      cel.mats.get(k).push(m);
      m.parent.remove(m);
    }
  }
  const solidasAntes = new Set(malhasSolidas);
  const unicos = new Map(); // um material (de cor branca) para cada tipo
  const materialUnico = (k, mt) => { if (!unicos.has(k)) { const u = mt.clone(); u.color.set(0xffffff); unicos.set(k, u); } return unicos.get(k); };
  for (const cel of celulas.values()) {
    const bloco = new THREE.Group(); bloco.name = 'bloco-casas'; cena.add(bloco);
    for (const [k, lista] of cel.mats) {
      const mat = materialUnico(k, lista[0].material);
      const geo = mergeGeometries(lista.map((m) => {
        const g = m.geometry.clone().applyMatrix4(m.matrixWorld), c = g.getAttribute('color'), cor = m.material.color;
        if (c) for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * cor.r, c.getY(i) * cor.g, c.getZ(i) * cor.b);
        return g;
      }));
      if (!geo) continue;
      const junto = new THREE.Mesh(geo, mat); junto.castShadow = true; junto.receiveShadow = true; junto.userData.bloco = true;
      bloco.add(junto); predio.malhas.push(junto);
      if (lista.some((m) => solidasAntes.has(m))) malhasSolidas.push(junto);
    }
    blocosCasas.push({ g: bloco, x: cel.x / cel.n, z: cel.z / cel.n });
  }
  // tira as peças antigas da lista das paredes (a câmera não bate mais nelas)
  const velhas = new Set(casasLonge.flatMap((c) => c.malhas));
  for (let i = malhasSolidas.length - 1; i >= 0; i--) if (velhas.has(malhasSolidas[i])) malhasSolidas.splice(i, 1);
}
// a luz calculada no Blender nas casas da cidade (02/01/2027; src/luz-assada.js)
ligarLuzAssada(blocosCasas);
ligarLuzChao(LUZ_CHAO);
// o baú com o aparelho de choque, numa casa sorteada (depois de aberto, aparece outro em outra casa)
// Desde a cidade maior: 6 baús ao mesmo tempo, cada um numa casa diferente (mais os das casas secretas)
// Desde 28/12/2026 (pedido do dono): os baús ficam só nas casas e prédios normais da cidade, um em cada 4, na
// mesma casa da arma do chão; não mudam de lugar (aberto, o baú some, e volta quando o jogo recomeça).
// As cabanas secretas não têm baú.
const baus = [];
CASAS.forEach((c, i) => { if (i % 4 === 1 && (!c.andares || c.largura)) { const b = criarBau(cena, solidos); b.casaFixa = c; baus.push(b); } });
const bau = baus[0];
function sortearCasaDoBau() { for (const b of baus) b.colocar(b.casaFixa); }
sortearCasaDoBau();
// ---- armas nas casas: em 1 de cada 4 construções da cidade tem uma arma no chão (o revólver, o sniper ou a Re Gun)
// As armas que se acham pela cidade: cada uma com um jeito diferente (os números ficam em src/arma.js, ARMAS).
// Em 1 de cada 4 construções tem uma; elas vão em rodízio, então cada grupo de 4 tem uma arma diferente do anterior.
const ARMAS_DA_CIDADE = ['Revólver', 'Escopeta', 'Sniper', 'Submetralhadora', 'Rifle Laser', 'Re Gun', 'Lança-granadas'];
const ARMA_DE = { 'Fuzil Relâmpago': 'relampago', 'Canhão de Plasma': 'plasma', Pistola: 'pistola', 'Re Gun': 'regun', 'Revólver': 'revolver', Sniper: 'sniper', Submetralhadora: 'smg', Escopeta: 'escopeta', 'Rifle Laser': 'laser', 'Lança-granadas': 'lanca', Metralhadora: 'metralhadora' };
const SOBRE_A_ARMA = {
  'Fuzil Relâmpago': 'o Fuzil Relâmpago: atira seguido e o raio atravessa até 3 pessoas',
  'Canhão de Plasma': 'o Canhão de Plasma: a bola verde explode onde bate, até 6 m',
  'Revólver': 'o revólver: 6 balas, cada tiro vale por dois',
  Sniper: 'o sniper: 5 balas, tiro 4 vezes mais forte e bem certeiro',
  'Re Gun': 'a Re Gun: atira seguido, 30 balas',
  Submetralhadora: 'a submetralhadora: 40 balas bem rápidas e mais fracas',
  Escopeta: 'a escopeta: 8 chumbos de uma vez, forte de perto (até 30 m)',
  'Rifle Laser': 'o rifle laser: o raio atravessa até 3 pessoas',
  'Lança-granadas': 'o lança-granadas: a granada explode onde bate (cuidado de perto!)',
};
const modeloDaArma = (nome) => MODELO_DA_ARMA[ARMA_DE[nome]]();
const armasNoChao = [];
{
  let s = 77; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  let k = 0;
  CASAS.forEach((c, i) => {
    if (i % 4 !== 1) return;
    const nome = ARMAS_DA_CIDADE[k++ % ARMAS_DA_CIDADE.length];
    const m = modeloDaArma(nome); m.g.userData.semSombra = true;
    // deitada no chão, no meio da casa (um pouco para o lado, longe do entulho do canto)
    const x = c.x + (rnd() - 0.5) * 1.6, z = c.z + (rnd() - 0.5) * 1.6;
    m.g.position.set(x, 0.12, z); m.g.rotation.set(0, rnd() * Math.PI * 2, Math.PI / 2, 'YXZ');
    if (nome === 'Revólver') m.g.scale.setScalar(1.35);
    cena.add(m.g);
    armasNoChao.push({ nome, g: m.g, pos: new THREE.Vector3(x, 0.3, z), pega: false });
  });
}
// ---- as casas secretas na montanha: uma cabana em cada platô escondido, com um baú (que não muda de lugar) e uma arma
const cabanas = CASAS_SECRETAS.map((c, i) => {
  const cab = (i >= 4 ? criarCabanaReal : criarCabana)(cena, solidos, malhasSolidas, { x: c.x, y: c.y, z: c.z, ang: Math.atan2(-c.x, -c.z) });
  // as duas primeiras guardam as armas muito boas (duas pessoas da praça contam onde elas estão)
  const nome = ['Fuzil Relâmpago', 'Canhão de Plasma', 'Rifle Laser', 'Sniper', 'Lança-granadas', 'Revólver'][i % 6];
  const m = modeloDaArma(nome); m.g.userData.semSombra = true;
  m.g.position.copy(cab.arma); m.g.rotation.set(0, cab.ang + 0.4, Math.PI / 2, 'YXZ'); if (nome === 'Revólver') m.g.scale.setScalar(1.35);
  cena.add(m.g);
  armasNoChao.push({ nome, g: m.g, pos: cab.arma.clone().setY(cab.arma.y + 0.2), pega: false });
  return { ...cab, arma: nome, centro: new THREE.Vector3(c.x, c.y, c.z), revelada: false };
});
const modelosPredio = Promise.all(cargas);
modelosPredio.then(() => registrarPegaveis());
const chaoCarros = terreno;
// muitos carros para dirigir, estacionados na beira das ruas (a mesma física dos carros de antes), e o carro velho,
// o mais rápido de todos, perto do começo
function naBeira(rua, frac, lado = 1) {
  const pts = planta.ruas[rua].pts, i = Math.max(0, Math.min(pts.length - 2, Math.floor(frac * (pts.length - 1)))), a = pts[i], b = pts[i + 1];
  const L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
  return { x: a.x + nx * lado * 1.7, z: a.z + nz * lado * 1.7, ang: Math.atan2(b.x - a.x, b.z - a.z) };
}
const CARROS = [
  [0, 0.27, 'velho'], [0, 0.2, 'hatch', 0xb08a50], [0, 0.34, 'cupe'], [0, 0.58, 'super'], [0, 0.85, 'hatch', 0xb8b4ac],
  [0, 0.05, 'real'], [1, 0.1, 'gt'], [1, 0.3, 'asa'], [1, 0.52, 'hatch', 0x2f5a3a], [1, 0.75, 'real'],
  [3, 0.3, 'gt', 0x50546a], [5, 0.45, 'hatch'], [7, 0.25, 'cupe', 0x6a3a5a], [2, 0.4, 'super', 0x2a5ad0],
];
const carros = CARROS.map(([rua, f, tipo, cor]) => { const p = naBeira(rua, f); return criarCarro(cena, solidos, chaoCarros, { ...p, cor }, tipo); });
let carro = null;   // o carro que está sendo dirigido
const pocas = [];
// quanto o lugar é aberto para o céu (a luz e o olho mudam dentro de uma sala fechada)
const ambiente = criarAmbiente(solidos);
let aberturaMedida = 1, proximaMedida = 0;
const cabeca = new THREE.Vector3();
const inimigo = ninguem();
const soldado = ninguem();
const placar = { voce: 0, inimigo: 0 };
// a bala para no chão (nas colinas e nas montanhas) e nas paredes da cidade
const acertaveis = [mundo.chao, ...predio.malhas];
for (const c of cabanas) acertaveis.push(...c.malhas); // as cabanas das montanhas param as balas
// ---- os efeitos visuais nas coisas novas (28/12/2026)
// o mar reflete o mundo (reflexo planar), perto da praia
reflexoPlanar(mundo.mar, { resolucao: matchMedia('(pointer: coarse)').matches ? 256 : 512, forca: 0.75, seguirCamera: true, ligado: (c) => gfx.nivel !== 'leve' && Math.hypot(c.x, c.z) > MAR.descida - 260 });
// poças d'água nas ruas (reflexos em espaço de tela)
{
  let sp = 99; const r = () => { sp = (sp * 1664525 + 1013904223) >>> 0; return sp / 4294967296; };
  const lugares = [];
  for (let i = 0; i < 400 && lugares.length < 34; i++) {
    const p = planta.pontoNaRua(r);
    if (Math.hypot(p.x, p.z) < 20 || lugares.some((l) => Math.hypot(l[0] - p.x, l[1] - p.z) < 14)) continue;
    lugares.push([p.x, p.z, 1.6 + r() * 2]);
  }
  pocas.push(...criarPocas(cena, gfx.ssr, mundo.altura, lugares));
}
// os postes de luz das ruas (acendem de noite)
const postes = criarPostes(cena, solidos, planta);
// as coisas grandes e paradas entram na sombra de longe (camada 3; ver src/graficos.js)
for (const o of [...acertaveis.filter((m) => !m.userData.pegavel), ...blocosCasas.map((b) => b.g), ...cabanas.map((c) => c.grupo), postes.grupo]) o.traverse((m) => { if (m.isMesh) m.layers.enable(3); });
for (const c of carros) c.registrarAcertaveis(acertaveis); // a bala também acerta os carros (menos o que você dirige)
// o acampamento de guerra na praça do meio (as barracas, a enfermaria, os sacos de areia) e as pessoas
const acamp = criarAcampamento(cena, { solidos, malhasSolidas, acertaveis });
predio.retangulos.push(...acamp.retangulos);
// ---- o chão da cidade não é plano (28/12/2026): areia que o vento juntou (dunas baixas e ondinhas) e montes de
// entulho espalhados. As ruas, a praça, as casas, os prédios e as barracas continuam no chão (a altura vai a zero
// perto deles, devagar).
const montes = [];
const relevoCidade = (() => {
  const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const rn = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const fbm = (x, z) => rn(x, z) * 0.5 + rn(x * 2.03 + 5, z * 2.03) * 0.25 + rn(x * 4.1, z * 4.1 + 3) * 0.125;
  const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // os montes de entulho: um em cada quadrado de 11 m, em 40% deles
  const Q = 11;
  for (let i = -26; i <= 26; i++) for (let j = -26; j <= 26; j++) {
    if (hash(i + 99, j - 7) > 0.4) continue;
    montes.push({ x: (i + hash(i, j + 3)) * Q, z: (j + hash(i + 5, j)) * Q, R: 2 + hash(i - 3, j + 9) * 3.2, h: 0.6 + hash(i + 8, j - 2) * 1.4 });
  }
  const distRet = (x, z) => {
    let d = 99;
    for (const r of predio.retangulos) d = Math.min(d, Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)));
    return d;
  };
  return (x, z) => {
    const r = Math.hypot(x, z);
    const k = suave(0.4, 4, planta.folgaDaRua(x, z)) * suave(0.5, 4, distRet(x, z)) * suave(PRACA + 2, PRACA + 9, r) * (1 - suave(270, 289, r));
    if (k <= 0) return 0;
    // areia: dunas baixas e ondinhas que o vento faz (cristas de uns 60 cm de uma para outra)
    const dunas = Math.max(0, fbm(x / 13, z / 13) - 0.3) * 2.6 + fbm(x / 40 + 9, z / 40) * 0.5;
    const ondas = (Math.sin(x * 0.8 + z * 0.55 + fbm(x / 4, z / 4) * 5) * 0.5 + 0.5) * 0.07;
    // entulho: o monte com a superfície cheia de calombos (pedaços de concreto e tijolo embaixo da areia)
    let entulho = 0;
    for (const m of montes) {
      const d2 = ((x - m.x) ** 2 + (z - m.z) ** 2) / (m.R * m.R);
      if (d2 < 1) entulho = Math.max(entulho, m.h * (1 - d2) * (1 - d2) * (0.75 + fbm(x * 1.7, z * 1.7) * 0.5));
    }
    return k * (dunas + ondas + entulho);
  };
})();
acertaveis.push(mundo.definirRelevo(relevoCidade, 292));
// pedaços de concreto, tijolos e lixo também em cima dos montes de entulho (o mesmo espalhado das ruas)
const pontoNaRuaOuMonte = (rnd) => {
  if (rnd() < 0.3) {
    const m = montes[Math.floor(rnd() * montes.length)], a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * m.R * 0.8;
    return { x: m.x + Math.cos(a) * d, z: m.z + Math.sin(a) * d };
  }
  return planta.pontoNaRua(rnd);
};
const CAMINHOS = [];
{
  const roda = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; roda.push({ x: Math.cos(a) * 8, z: Math.sin(a) * 8 }); }
  for (const inicio of [0, 0.34, 0.67]) CAMINHOS.push({ pts: roda, fechado: true, inicio });
  const anel = planta.ruas[0].pts.slice(0, -1);
  for (const inicio of [0.1, 0.45, 0.8]) CAMINHOS.push({ pts: anel, fechado: true, inicio });
  CAMINHOS.push({ pts: [{ x: -10, z: 13.5 }, { x: 10, z: 13.5 }], fechado: false, inicio: 0.3 });
  for (const r of [3, 6]) CAMINHOS.push({ pts: planta.ruas[r].pts.slice(0, 18), fechado: false, inicio: 0.2 });
}
// ---- as duas pessoas que contam onde ficam as casas secretas com as armas muito boas: ficam paradas na rua
// em volta da praça. Depois da conversa, o baú daquela casa aparece na bússola (dourado).
const RUMOS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
const CONTADORES = [
  { nome: 'Sargento Brasa', ang0: 1.9, cabana: 0, falando: 0 },
  { nome: 'Batedora Lia', ang0: 5.0, cabana: 1, falando: 0 },
].filter((c) => cabanas[c.cabana]).map((c) => {
  const R = planta.ruas[0].pts, i = Math.round(c.ang0 / (Math.PI * 2) * (R.length - 1));
  const q = R[i], k = 1 + 2.5 / Math.hypot(q.x, q.z);
  const x = q.x * k, z = q.z * k, cab = cabanas[c.cabana];
  const dx = cab.centro.x - x, dz = cab.centro.z - z;
  const rumo = RUMOS[Math.round(((Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360) / 45) % 8];
  const metros = Math.round(Math.hypot(dx, dz) / 50) * 50, alto = Math.round(cab.centro.y);
  const texto = c.cabana === 0
    ? 'Psiu... chega mais perto. Antes da guerra eu escondi o Fuzil Relâmpago numa cabana nas montanhas. Ele atira seguido e o raio atravessa três de uma vez! Vá para o ' + rumo + ', uns ' + metros + ' metros daqui, e suba o vale até uns ' + alto + ' metros de altura. Não conte pra ninguém.'
    : 'Você parece de confiança. Eu vi uma cabana escondida nas montanhas, com um Canhão de Plasma dentro: a bola verde explode tudo em volta! Fica para o ' + rumo + ', uns ' + metros + ' metros daqui, num cantinho plano lá no alto, a uns ' + alto + ' metros. Boa sorte, guerreiro.';
  return { ...c, x, z, ang: Math.atan2(-x, -z), texto, fala: { falando: 0 } };
});
// a praia em guerra: navios de metal, destroços e os guardas de roupa azul (src/praia-guerra.js)
const praiaGuerra = criarPraiaGuerra(cena, { altura: mundo.altura, solidos, malhasSolidas, acertaveis });
// a missão do resgate (src/resgate.js): o pai mora na 1ª casa secreta das montanhas (a do leste, a do Fuzil
// Relâmpago, a mais perto do navio); a família está presa no navio-prisão, num cais da praia do leste (o navio tem
// mais 5 guardas de azul)
const resgate = criarResgate(cena, { altura: mundo.altura, solidos, malhasSolidas, acertaveis, acamp: praiaGuerra.acampamentos[0],
  lar: { x: cabanas[0].centro.x, y: cabanas[0].centro.y, z: cabanas[0].centro.z, ang: cabanas[0].ang } });
// o guia até a missão secreta: um pin gigante em cima da cabana do pai e uma trilha de setas do começo até a porta
// (somem quando você chega lá)
const guia = (() => {
  const c = cabanas[0], F = [Math.sin(c.ang), Math.cos(c.ang)];
  return criarGuia(cena, { altura: mundo.altura, de: MODO.beco ? { x: BECO.x + 0.6, z: BECO.z1 - 1 } : { x: 0, z: 10 }, ate: { x: c.centro.x + F[0] * 4.5, z: c.centro.z + F[1] * 4.5 }, alvoY: c.centro.y, solidos });
})();
for (const g of resgate.guardas) praiaGuerra.guardas.push(g);
foraDaAgua = resgate.sobreEstrutura;
const missao = { etapa: 'nada', luto: 0 };
const DIA_DO_JOGO = 11 * 60;
const NOME_DO_JOGADOR = 'Soldado Real 1324';
const marcaMissao = {
  get aberta() { return missao.etapa !== 'aceitou' && missao.etapa !== 'volta'; },
  get pos() { return missao.etapa === 'aceitou' ? (salaDaMissao ? (resgate.cela.aberta ? salaDaMissao.escotilha : (praiaGuerra.dentroDe(jog.pos.x, jog.pos.y + 0.5, jog.pos.z) === 0 ? resgate.cela.pos : salaDaMissao.escotilha)) : resgate.navio) : resgate.pai.raiz.position; },
};

const gente = criarGente(cena, {
  camas: acamp.camas, caminhos: CAMINHOS, medico: acamp.medico, contadores: CONTADORES,
  // (no convés dos navios grandes, a altura dele)
  altura: (x, z) => { const n = praiaGuerra.alturaNavio(x, z); return n === null ? resgate.alturaExt(x, z) : n; }, acertaveis, paredes: malhasSolidas, noNavio: (x, z) => praiaGuerra.alturaNavio(x, z) !== null,
  guardas: praiaGuerra.guardas, solidos, aoAlertar: () => { mensagem('Os guardas da praia viram você!', 2500); som('clique'); },
  // as pessoas em combate atiram em você (40% mais fraco que o tiro normal)
  atirarNoJogador: (dano, boca) => { som('tiro'); if (dano > 0) { tomarDano(dano, 'tiro'); if (boca) mostrarDirecaoDoDano(boca); } },
  // esbarrou numa pessoa: ela cai e você toma um pouco de dano
  aoEmpurrar: (P, v) => tomarDano(Math.min(10, 3 + v * 0.8), 'pancada', 'Esbarrou numa pessoa'),
});
// só o capim continua espalhado pelo chão (com instanciamento); as pedras, as plantas e o lixo saíram.
// Nada de capim no alto nem nas encostas íngremes.
const espalhados = (() => {
  // os retângulos das casas numa grade de 32 m (são centenas: conferir todos para cada tufo de capim travava)
  let gradeRet = null, nRet = -1;
  const retangulosEm = (x, z) => {
    if (nRet !== predio.retangulos.length) {
      nRet = predio.retangulos.length; gradeRet = new Map();
      for (const r of predio.retangulos) for (let i = Math.floor(r.x0 / 32); i <= Math.floor(r.x1 / 32); i++) for (let j = Math.floor(r.z0 / 32); j <= Math.floor(r.z1 / 32); j++) {
        const k = i * 100003 + j; if (!gradeRet.has(k)) gradeRet.set(k, []); gradeRet.get(k).push(r);
      }
    }
    return gradeRet.get(Math.floor(x / 32) * 100003 + Math.floor(z / 32)) || [];
  };
  const livre = (x, z, folga, naRua = false) => {
    if (Math.hypot(x, z - 10) < 3) return false; // o começo
    for (const r of retangulosEm(x, z)) if (x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1) return false; // nada dentro das casas, dos prédios e das barracas
    if (naRua) return Math.hypot(x, z) > 9.5 || Math.hypot(x, z) < 6.5; // o lixo da rua (não no caminho da roda dos soldados)
    if (planta.naRua(x, z)) return false; // capim não nasce no asfalto
    const h = terreno(x, z), { gx, gz } = mundo.inclinacao(x, z);
    return h < 30 && Math.hypot(gx, gz) < 0.45;
  };
  const celular = matchMedia('(pointer: coarse)').matches;
  return criarEspalhados(cena, { so: ['capim', 'rua'], ruas: pontoNaRuaOuMonte, livre, altura: terreno, solidos, malhasSolidas, acertaveis, predio: null, modelosPredio: carregarModelos().then((m) => m.modelos), materiaisPredio: materiaisCidade, densidade: celular ? 0.6 : 1 });
})();
// as fachadas (tábuas, ar-condicionado, varandas), os blocos de concreto e os jipes abandonados (src/fachadas.js)
// (01/01/2027) o estrago de guerra nas casas da cidade: buracos com tijolos, marcas de tiro e montes de entulho (src/estrago.js)
const estrago = criarEstrago(cena, casasFeitas, { altura: terreno });
// (01/01/2027) a versão "o mais perto da foto" (src/modo.js): o beco do começo
const beco = MODO.beco ? criarBeco(cena, { solidos, malhasSolidas, acertaveis, altura: terreno }) : null;
if (beco) predio.retangulos.push(...beco.retangulos);
const atmosfera = criarAtmosfera(cena, { ruas: planta.ruas, altura: terreno, dirSol: DIR_SOL });
const fachadas = criarFachadas(cena, casasFeitas, { solidos, malhasSolidas, acertaveis, ruas: planta.ruas, altura: terreno });
// (01/01/2027) os objetos escaneados de verdade espalhados pelas ruas (src/objetos-cidade.js): só onde não tem parede
const objetosCidade = (() => {
  const grade = new Map(), C = 4, chave = (i, j) => i * 100000 + j;
  for (const b of solidos) {
    if (b.piso || b.max.x - b.min.x > 80 || b.max.z - b.min.z > 80) continue;
    for (let i = Math.floor(b.min.x / C); i <= Math.floor(b.max.x / C); i++) for (let j = Math.floor(b.min.z / C); j <= Math.floor(b.max.z / C); j++) {
      const k = chave(i, j); if (!grade.has(k)) grade.set(k, []); grade.get(k).push(b);
    }
  }
  const livre = (x, z, comp) => {
    const r = comp / 2 + 0.4;
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((z - r) / C); j <= Math.floor((z + r) / C); j++) {
      for (const b of grade.get(chave(i, j)) || []) if (x + r > b.min.x && x - r < b.max.x && z + r > b.min.z && z - r < b.max.z) return false;
    }
    return true;
  };
  return criarObjetosCidade(cena, { ruas: planta.ruas, altura: terreno, solidos, acertaveis, livre });
})();
// as barricadas das ruas (01/01/2027, a foto de referência): sacos de areia, grades e os fios entre postes velhos
const barricadas = criarBarricadas(cena, { ruas: planta.ruas, altura: terreno, solidos, malhasSolidas, acertaveis,
  livre: (x, z, r) => Math.hypot(x, z - 10) > 8 && !predio.retangulos.some((R) => x > R.x0 - r && x < R.x1 + r && z > R.z0 - r && z < R.z1 + r) });
// física de fratura: as coisas soltas quebram em pedaços com tiros e explosões; a bala arranca lascas das paredes
const fratura = criarFratura(cena, { altura: mundo.altura });
function quebrarPegavel(g, ponto, forca) {
  if (g.onde !== 'mundo') return false;
  fratura.quebrar(g.obj, ponto, forca); g.onde = 'quebrado';
  return true;
}
// (28/12/2026, pedido do dono: as coisas só quebram com a explosão de uma bomba; o tiro nelas só levanta umas lascas)
function lascasNaParede(h) {
  if (!h.face || !h.object.material || Array.isArray(h.object.material)) return null;
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
  fratura.lascas(h.point, n, h.object.material, 4);
  return null;
}
const arma = criarArma(cena, camera, { acertaveis, acertar: (h, d, f) => gente.acertar(h, f) || inimigo.acertar(h) || soldado.acertar(h) || canhao.acertar(h) || carros.reduce((r, c) => r || c.acertar(h), null) || alvos.acertar(h, d) || lascasNaParede(h), som: (...a) => som(...a), aoAcertar: (r) => mostrarAcerto(r), aoExplodir: (p, A) => explodir(p, { raio: A.raioExplosao || 4.5, dano: A.danoExplosao ?? 45, nome: A.nomeExplosao || 'lança-granadas' }), aoImpacto: (p, n, o) => impactos.bala(p, n, o) });
const interativos = [];    // caixas, placas
for (const p of portas.portas) interativos.push({ tipo: 'porta', get pos() { return p.centro; }, texto: () => (p.aberta ? 'Fechar a porta' : 'Abrir a porta'), agir: () => mexerPorta(p) });
for (const a of armasNoChao) interativos.push({ tipo: 'arma', get aberta() { return a.pega; }, get pos() { return a.pos; }, texto: () => 'Pegar ' + SOBRE_A_ARMA[a.nome].split(':')[0], agir: () => pegarArma(a) });
for (const b of baus) interativos.push({ tipo: 'bau', bau: b, get aberta() { return !b.grupo.visible || b.aberto; }, get pos() { return b.pos.clone().setY(b.pos.y + 0.5); }, texto: () => 'Abrir o baú', agir: () => abrirBau(b) });
for (const c of carros) interativos.push({ tipo: 'carro', get pos() { return c.porta(); }, texto: () => 'Entrar no ' + c.nome, agir: () => entrarNoCarro(c) });
// o médico da enfermaria: falar com ele (E) e ganhar a Re Gun
interativos.push({ tipo: 'medico', pos: new THREE.Vector3(acamp.medico.x, 1.4, acamp.medico.z), texto: () => 'Falar com o médico', agir: () => falarComMedico() });
interativos.push({ tipo: 'medico', get pos() { return resgate.pai.raiz.position.clone().setY(resgate.pai.raiz.position.y + 1.4); }, get aberta() { return missao.etapa === 'luto'; },
  texto: () => (missao.etapa === 'nada' ? 'Falar com o homem' : 'Falar com o pai'), agir: () => falarComPai() });
interativos.push({ tipo: 'cela', pos: resgate.cela.pos, get aberta() { return missao.etapa !== 'aceitou' || resgate.cela.aberta; }, texto: () => 'Abrir a cela', agir: () => abrirCelaDaMissao() });
for (const c of CONTADORES) interativos.push({ tipo: 'medico', pos: new THREE.Vector3(c.x, 1.4, c.z), texto: () => 'Falar com ' + (c.nome.startsWith('Batedora') ? 'a ' : 'o ') + c.nome, agir: () => falarComContador(c) });
function mostrarFala(quemNome, texto, pos, segundos) {
  if (!fala.el) { fala.el = document.createElement('div'); fala.el.id = 'fala'; document.body.appendChild(fala.el); }
  fala.el.innerHTML = '';
  const quem = document.createElement('b'); quem.textContent = quemNome; fala.el.append(quem, document.createElement('br'), texto);
  fala.el.hidden = false; fala.t = segundos; fala.pos = pos; som('clique');
}
function falarComContador(c) {
  mostrarFala(c.nome, c.texto, { x: c.x, z: c.z }, 14);
  c.fala.falando = 10;
  const b = cabanas[c.cabana];
  if (!b.revelada) { b.revelada = true; montarBussola(); setTimeout(() => mensagem('A casa secreta apareceu na bússola (◆ dourado).', 3500), 3000); }
}
const FALA_MEDICO = 'Olá, guerreiro real! Pegue essa arma, vai te ajudar na sua luta e nas guerras. Tome cuidado... vingue-se deles por mim.';
const fala = { el: null, t: 0 };
function falarComMedico() {
  if (!fala.el) { fala.el = document.createElement('div'); fala.el.id = 'fala'; document.body.appendChild(fala.el); }
  fala.el.innerHTML = '';
  const quem = document.createElement('b'); quem.textContent = 'Médico'; fala.el.append(quem, document.createElement('br'), FALA_MEDICO);
  fala.el.hidden = false; fala.t = 9; fala.pos = acamp.medico; gente.medico.falando = 7; som('clique');
  if (!mochila['Re Gun']) {
    mochila['Re Gun'] = 1;
    setTimeout(() => {
      const i = itensDaMao().indexOf('Re Gun'); if (i >= 0) { mao.sel = i; arma.estado.pronta = 0; }
      mensagem('Você ganhou a Re Gun! Segure o clique (ou o botão Atirar) para atirar seguido.', 4500); som('engatilha');
    }, 2500);
  }
}
function atualizarFala(dt) {
  if (!fala.el || fala.el.hidden) return;
  fala.t -= dt;
  const fp = fala.pos || acamp.medico;
  if (fala.t <= 0 || Math.hypot(jog.pos.x - fp.x, jog.pos.z - fp.z) > 7) fala.el.hidden = true;
}
// as caixas de itens: metal pintado com textura PBR (src/pbr.js)
const mat = (cor, rough = 0.9, metal = 0) => materialPBR('metal-pintado', { metros: 0.8, cor, metal: metal > 0, relevo: 0.6, local: true });

// ---------------------------------------------------------------- Coisas para interagir
const ITENS = ['Garrafa de água', 'Lata de feijão', 'Parafusos', 'Pilha', 'Fita adesiva', 'Bússola velha', 'Maçã', 'Corda'];
const mochila = { Paraquedas: 1 }; // o paraquedas já vem na mochila desde o começo (01/01/2027: o dono pediu para começar com a pistola, não com o fuzil)
// as coisas soltas do prédio (saco de lixo, caixa, pneu…) que você pegou: na mão (cada uma num quadradinho) ou na mochila
const pegos = { mao: [], mochila: [] };
const MAO_LIVRES = 5; // a pistola e a granada ficam nos 2 primeiros quadradinhos
// ---- Mão: a barrinha de 7 quadradinhos embaixo da tela. O que está no quadradinho escolhido fica na mão.
// A pistola e a bola estão sempre lá; depois vêm as coisas da mochila (menos o paraquedas, que vai nas costas).
// Só com a pistola na mão dá para mirar e atirar (a mira, as balas e os botões de atirar somem sem ela).
const MAO_TAM = 7;
const COMIDAS = { 'Maçã': { vida: 15 }, 'Lata de feijão': { vida: 25 }, 'Garrafa de água': { folego: 100 } };
const mao = { sel: 0, chave: '' };
function itensDaMao() {
  const l = ['Pistola', 'Granada'];
  for (const g of pegos.mao) if (l.length < MAO_TAM) l.push(g.nome); // o que você pegou e escolheu segurar
  for (const n of Object.keys(mochila)) if (mochila[n] > 0 && n !== 'Paraquedas' && l.length < MAO_TAM) l.push(n);
  while (l.length < MAO_TAM) l.push(null);
  return l;
}
const naMao = () => itensDaMao()[mao.sel];
// o objeto do prédio que está no quadradinho escolhido (ou null)
const objNaMao = () => { const i = mao.sel - 2; return i >= 0 && i < pegos.mao.length ? pegos.mao[i] : null; };
// as armas: a pistola (sempre), a Re Gun (do médico) e as que ficam nas casas (ARMA_DE, lá em cima)
const armaNaMao = () => !!ARMA_DE[naMao()];
// o que o personagem está vestindo (as roupas clássicas de guerreiro) e o que vai nas costas
const EQUIP = [
  { slot: 'capacete', rotulo: 'Cabeça' }, { slot: 'peitoral', rotulo: 'Peito' },
  { slot: 'calca', rotulo: 'Pernas' }, { slot: 'botas', rotulo: 'Pés' }, { slot: 'costas', rotulo: 'Costas' },
];
const equip = { capacete: 'Capacete de guerreiro', peitoral: 'Peitoral de guerreiro', calca: 'Calça de guerreiro', botas: 'Botas de guerreiro', costas: null };
const VAI_NAS_COSTAS = ['Paraquedas'];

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
for (const l of lugaresCaixas) caixaDeItens(l.x, l.z, l.rot, l.y || 0);
// escadas das torres: "Subir escada" embaixo e "Descer escada" em cima
for (const e of escadas) {
  interativos.push({ tipo: 'escada', pos: new THREE.Vector3(e.x + e.nx * 0.5, e.y0 + 1, e.z + e.nz * 0.5), texto: () => 'Subir escada', agir: () => pegarEscada(e, 'baixo') });
  interativos.push({ tipo: 'escada', pos: new THREE.Vector3(e.x - e.nx * 0.5, e.y1 + 1, e.z - e.nz * 0.5), texto: () => 'Descer escada', agir: () => pegarEscada(e, 'cima') });
}
// as escadas dos navios grandes da praia (pedido do dono, 29/12/2026: "um jeito de subir no barco"): nadando até o
// lado do navio virado para a praia, "Subir no navio" sobe pela escada de metal até o convés
praiaGuerra.aoTerEscada = (e) => {
  escadas.push(e);
  interativos.push({ tipo: 'escada', pos: new THREE.Vector3(e.x + e.nx * 0.6, e.y0 + 1, e.z + e.nz * 0.6), texto: () => 'Subir no navio', agir: () => pegarEscada(e, 'baixo') });
  interativos.push({ tipo: 'escada', pos: new THREE.Vector3(e.x - e.nx * 0.5, e.y1 + 1, e.z - e.nz * 0.5), texto: () => 'Descer do navio', agir: () => pegarEscada(e, 'cima') });
};
// a parte de dentro dos navios: "Entrar no navio" na escotilha do convés leva para a sala de carga embaixo dele, e
// "Subir para o convés" no pé da escada de dentro traz de volta
function passarPelaEscotilha(para, ang, texto) {
  jog.pos.set(para.x, para.y, para.z); jog.vel.set(0, 0, 0); jog.topoQueda = para.y; jog.noChao = true;
  cam.yaw = ang + Math.PI; jog.angCorpo = ang;
  som('clique'); mensagem(texto, 1800);
}
let salaDaMissao = null;
praiaGuerra.aoTerSala = (S) => {
  interativos.push({ tipo: 'escada', pos: S.escotilha.clone(), texto: () => 'Entrar no navio', agir: () => passarPelaEscotilha(S.dentro, S.ang, 'Dentro do navio, no porão') });
  interativos.push({ tipo: 'escada', pos: S.pe.clone().setY(S.pe.y + 1), texto: () => 'Subir para o convés', agir: () => passarPelaEscotilha(S.fora, S.ang, 'No convés') });
  // a cela da missão do resgate fica no porão do porta-aviões da praia do leste
  if (S.cela) { salaDaMissao = S; resgate.levarCela(S.cela); }
};
resgate.chaoExtra = (x, z, y) => praiaGuerra.chaoDentro(x, z, y);
// os guardas dos navios: quando o navio carrega, cada um vai para o lugar dele no convés (os navios e os soldados
// carregam cada um no seu tempo: o que chegar por último arruma)
const lugaresNavio = {};
function arrumarGuardasNavio() {
  const pos = {};
  for (const P of gente.pessoas) {
    if (P.navio == null || P.noLugar || !lugaresNavio[P.navio]) continue;
    const chave = P.navio + (P.dentroNavio ? 'd' : 'c'), ls = P.dentroNavio ? lugaresNavio[P.navio].dentro : lugaresNavio[P.navio].conves;
    if (!ls.length) { P.noLugar = true; P.raiz.visible = false; P.estado = 'morto'; continue; } // (navio sem porão: esse guarda não existe)
    const k = pos[chave] = (pos[chave] ?? -1) + 1, L = ls[k % ls.length];
    P.casa = { x: L.x, z: L.z }; P.x = L.x; P.z = L.z; P.angBase = L.ang; P.noLugar = true; P.rondaDir = L.ronda; P.rondaDist = L.rondaDist; P.ronda = null;
    if (L.chaoY != null) P.chaoY = L.chaoY;
    P.raiz.position.set(L.x, L.y, L.z); P.raiz.rotation.y = L.ang; P.raiz.visible = true;
  }
}
praiaGuerra.aoNavioPronto = (id, lugares, lugaresDentro) => { lugaresNavio[id] = { conves: lugares, dentro: lugaresDentro || [] }; arrumarGuardasNavio(); };
const vigiaGuardasNavio = setInterval(() => { arrumarGuardasNavio(); if (gente.pessoas.some((P) => P.navio != null) && gente.pessoas.every((P) => P.navio == null || P.noLugar)) clearInterval(vigiaGuardasNavio); }, 1000);
const totalCaixas = lugaresCaixas.length;

// ---------------------------------------------------------------- Personagem (em personagem.js)
const boneco = criarPersonagem();
cena.add(boneco.raiz);
boneco.raiz.rotation.order = 'YXZ'; // no carro, o corpo inclina junto com ele na ladeira
// personagem 3D realista: enquanto carrega (ou se não carregar), aparece o boneco feito em código
let modelo = null;
carregarModelo('modelos/personagem.glb', 'modelos/movimentos.json').then((m) => {
  modelo = m;
  boneco.raiz.add(boneco.lanterna);   // a lanterna continua presa ao personagem
  boneco.corpo.visible = false;
  boneco.raiz.add(m.raiz);
  window.__ermo.modelo = m;
  inimigo.carregar(m).catch(() => { /* sem o inimigo */ });
  soldado.carregar().catch(() => { /* sem o soldado */ });

}).catch(() => { /* fica o boneco de código */ });

const pq = criarParaquedas(cena);
// no boneco feito em código (enquanto o modelo 3D carrega): a mochila fica presa atrás do corpo
const costasBoneco = (() => { const c = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }; return () => {
  boneco.raiz.updateMatrixWorld(true);
  c.pos.set(0, 1.3, -0.2).applyMatrix4(boneco.raiz.matrixWorld); boneco.raiz.getWorldQuaternion(c.quat); return c;
}; })();

// ---------------------------------------------------------------- Estado do jogador
const jog = {
  pos: MODO.beco ? new THREE.Vector3(BECO.x + 0.6, 0, BECO.z1 - 1) : new THREE.Vector3(0, 0, 10),
  vel: new THREE.Vector3(),
  noChao: true, tempoFora: 0,
  agachado: false, alturaAtual: FIS.altura,
  correndo: false, mirando: false,
  folego: FIS.folegoMax, descanso: 0,
  vida: 100,
  angCorpo: Math.PI, passo: 0,
  lanterna: false,
  pularPedido: 0,
  topoQueda: 0,      // ponto mais alto desde que saiu do chão (para medir a queda)
  semCura: 0,        // tempo até a vida começar a voltar
  escada: null,      // { e, modo: 'entrando' | 'subindo' | 'saindo' | 'descendo', t, de, para, vy }
  pesoEscada: 0,
  semEscada: 0,      // logo depois de pular da escada, não pega de novo
  pousoForte: -1,    // tempo desde uma aterrissagem forte (-1 = nenhuma)
  travado: 0,        // não anda por um instante (depois da aterrissagem forte)
  tDano: -1,         // tempo desde o último dano (para o movimento de levar dano)
  tDeseq: -1,        // tempo desde o último tiro levado (perder o equilíbrio)
  morto: -1,         // tempo desde que a vida acabou (-1 = vivo)
  deslize: null,     // deslizando de joelhos: { t, sai (levantando), caiu }
  mortal: null,      // mortal para trás: { fase: prep, ar, solta ou volta; t: instante do movimento }
  rolar: null,       // rolamento (pouso de paraquedas e cambalhota): { t: instante do movimento, v0 }
  rolarPouso: false, // apertou a cambalhota caindo: rola ao tocar o chão (metade do dano)
  carro: false,      // dirigindo o carro
  nadando: false, tNado: 0, faseNado: 0, pesoNado: 0, mixNado: 0, // no lago
  tCarro: 0, semOlhar: 0,
};
const cam = { yaw: 0, pitch: -0.12, primeira: MODO.beco, dist: 3.2, zoom: 0 };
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
  if (estado === 'cena' && /^(KeyE|Enter|Space)$/.test(e.code)) { continuarCena(); e.preventDefault(); return; }
  if (estado === 'jogando') {
    if (e.code === 'Space') { pularOuParaquedas(); e.preventDefault(); }
    if (e.code === 'KeyP') abrirParaquedas(true);
    if (e.code === 'KeyQ') fazerMortal();
    if (e.code === 'KeyX') fazerCambalhota();
    if (e.code === 'KeyE') agir();
    if (e.code === 'KeyC' || e.code === 'ControlLeft') alternarAgachar();
    if (e.code === 'KeyV') trocarCamera();
    if (e.code === 'KeyF') alternarLanterna();
    if (e.code === 'KeyR' && armaNaMao()) arma.recarregar();
    if (/^Digit[1-7]$/.test(e.code)) escolherMao(+e.code.slice(5) - 1);
    if (e.code === 'KeyG') jogarBola();
    if (e.code === 'KeyZ') { const g = objNaMao(); if (g && !jog.pegar && !jog.tacar && !jog.carro && jog.morto < 0) largar(g); } // larga no chão
    if (e.code === 'Tab' || e.code === 'KeyI') { e.preventDefault(); abrirMochila(); }
    if (e.code === 'Escape' && !document.pointerLockElement) pausar();
  } else if (estado === 'mochila' && (e.code === 'Tab' || e.code === 'KeyI' || e.code === 'Escape')) { e.preventDefault(); fecharMochila(); }
  else if (estado === 'pausa' && e.code === 'Escape') continuar();
  else if (estado === 'pegar') {
    if (e.code === 'Digit1' || e.code === 'KeyE') guardarPego('mao');
    if (e.code === 'Digit2' || e.code === 'KeyM' || e.code === 'Tab' || e.code === 'Escape') { e.preventDefault(); guardarPego('mochila'); }
  }
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());

// Mouse (trava o ponteiro no jogo)
canvas.addEventListener('mousedown', (e) => {
  if (estado !== 'jogando' || ultimoDispositivo === 'toque') return;
  if (!document.pointerLockElement) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) { ent.gatilho = true; usarDaMao(); }
  if (e.button === 2) ent.mirarMouse = true;
});
addEventListener('mouseup', (e) => { if (e.button === 2) ent.mirarMouse = false; if (e.button === 0) ent.gatilho = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// rodinha do mouse: passa para o quadradinho de cima ou de baixo da barrinha da mão
addEventListener('wheel', (e) => { if (estado === 'jogando' && Math.abs(e.deltaY) > 2) escolherMao(mao.sel + Math.sign(e.deltaY)); }, { passive: true });
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== canvas || estado !== 'jogando') return;
  ultimoDispositivo = 'teclado';
  const k = 0.0022 * opcoes.sens * (jog.mirando ? 0.55 : 1);
  cam.yaw -= e.movementX * k;
  cam.pitch -= e.movementY * k * (opcoes.inverter ? -1 : 1);
});
document.addEventListener('pointerlockchange', () => {
  // Esc solta o mouse: aí o jogo pausa
  if (soltouMouse && !document.pointerLockElement) { soltouMouse = false; return; } // foi o próprio jogo que soltou (para perguntar onde guardar)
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
      ent.freioPad = b[BOT.A]; // no carro: freio de mão
    }
    if (apertou(BOT.A)) pularOuParaquedas();
    if (apertou(BOT.X)) agir();
    if (apertou(BOT.L3)) alternarAgachar();
    if (apertou(BOT.BAIXO)) fazerMortal();
    if (apertou(BOT.R3)) trocarCamera();
    if (apertou(BOT.RT)) usarDaMao();
    ent.gatilhoPad = !!b[BOT.RT]; // segurando o gatilho, a Re Gun atira seguido
    if (apertou(BOT.ESQ)) escolherMao(mao.sel - 1);
    if (apertou(BOT.DIR)) escolherMao(mao.sel + 1);
    if (apertou(BOT.RB)) jogarBola();
    if (apertou(BOT.B) && armaNaMao()) arma.recarregar();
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
      else if (estado === 'pegar') guardarPego('mochila');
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
  tb('btn-toque-pular', pularOuParaquedas);
  tb('btn-toque-agir', agir);
  tb('btn-toque-correr', () => { toque.correr = !toque.correr; $('btn-toque-correr').classList.toggle('ativo', toque.correr); });
  tb('btn-toque-agachar', alternarAgachar);
  tb('btn-toque-deslizar', () => { if (!tentarDeslizar()) mensagem('Corra e aperte Deslizar para escorregar de joelhos.'); });
  tb('btn-toque-mortal', fazerMortal);
  tb('btn-toque-atirar', () => { ent.gatilho = true; atirar(); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('btn-toque-atirar').addEventListener(ev, () => { ent.gatilho = false; });
  tb('btn-toque-recarregar', () => arma.recarregar());
  tb('btn-toque-usar', usarDaMao);
  tb('btn-toque-camera', trocarCamera);
  tb('btn-toque-mochila', abrirMochila);
  document.body.classList.add('toque');
}

function lerTeclado() {
  if (ultimoDispositivo !== 'teclado') return;
  ent.mx = (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0);
  ent.mz = (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0) - (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0);
}

// ---------------------------------------------------------------- Mirar gasta fôlego (como correr)
// Mirando, o fôlego cai como correndo. Quando acaba, não dá para mirar até ele voltar um pouco (25).
function folegoDaMira(dt) {
  if (jog.semFolegoMira && jog.folego >= 25) jog.semFolegoMira = false;
  if (jog.semFolegoMira) jog.mirando = false;
  if (!jog.mirando) return false;
  jog.folego -= FIS.gastoCorrer * dt; jog.descanso = 1;
  if (jog.folego <= 0) {
    jog.folego = 0; jog.descanso = 1.5; jog.semFolegoMira = true; jog.mirando = false;
    mensagem('Sem fôlego para mirar. Espere o fôlego voltar.', 1800);
  }
  return true;
}
function recuperarFolego(dt) {
  jog.descanso -= dt;
  if (jog.descanso <= 0) jog.folego = Math.min(FIS.folegoMax, jog.folego + FIS.recupera * dt);
}

// ---------------------------------------------------------------- Mão (escolher e usar o que está na mão)
function escolherMao(i) {
  if (estado !== 'jogando') return;
  i = ((i % MAO_TAM) + MAO_TAM) % MAO_TAM;
  if (i === mao.sel) return;
  mao.sel = i; arma.estado.pronta = 0;
  const n = naMao();
  mensagem(n ? 'Na mão: ' + n : 'Mãos livres', 1200);
  som('clique');
}
// clique do mouse, RT/R2 do controle ou o botão "Usar": cada coisa faz o seu
function usarDaMao() {
  if (estado !== 'jogando') return;
  const n = naMao();
  if (ARMA_DE[n]) { atirar(); return; }
  if (n === 'Granada') { jogarBola(); return; }
  if (n === 'Choque') { usarChoque(); return; }
  const g = objNaMao();
  if (g) { tacar(g); return; }
  if (!n || jog.morto >= 0) return;
  const c = COMIDAS[n];
  if (!c) { mensagem(n + ': por enquanto, só dá para segurar.', 1600); return; }
  mochila[n]--; if (!mochila[n]) delete mochila[n];
  if (c.vida) jog.vida = Math.min(FIS.vidaMax, jog.vida + c.vida);
  if (c.folego) { jog.folego = FIS.folegoMax; jog.descanso = 0; }
  mensagem(n === 'Garrafa de água' ? 'Bebeu a água: fôlego cheio!' : 'Comeu: +' + c.vida + ' de vida.', 1800);
  som('clique');
}

// ---------------------------------------------------------------- Ações
// ---------------------------------------------------------------- O baú e o aparelho de choque
// pegar uma arma do chão: vai para a mão; se já tem, vira munição cheia dela
function pegarArma(a) {
  if (a.pega) return;
  a.pega = true; a.g.visible = false; som('recarga');
  if (mochila[a.nome]) { arma.encherTipo(ARMA_DE[a.nome]); mensagem('Já tinha: munição cheia de ' + a.nome + '.', 2000); return; }
  mochila[a.nome] = 1;
  mensagem('Pegou ' + SOBRE_A_ARMA[a.nome] + '.', 3000);
  setTimeout(() => { const i = itensDaMao().indexOf(a.nome); if (i >= 0) { mao.sel = i; arma.estado.pronta = 0; } }, 300);
}
function abrirBau(b = bau) {
  if (b.aberto) return;
  b.aberto = true; b.sumir = 6; som('clique');
  mochila['Choque'] = (mochila['Choque'] || 0) + CHOQUE.usosPorBau;
  mensagem('Achou um aparelho de choque! +' + CHOQUE.usosPorBau + ' usos (agora: ' + mochila['Choque'] + ').', 3500);
  setTimeout(() => { const i = itensDaMao().indexOf('Choque'); if (i >= 0) mao.sel = i; }, 600);
}
// o choque: os dois dardos saem da frente do aparelho; quem estiver até 4,5 m na frente cai tremendo.
// Cada disparo gasta um uso; sem usos, o aparelho some da mão.
let esperaChoque = 0;
function usarChoque() {
  if (jog.morto >= 0 || jog.carro || esperaChoque > 0 || !(mochila['Choque'] > 0)) return;
  esperaChoque = 0.9;
  const frente = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  const boca = choqueMao.boca.getWorldPosition(new THREE.Vector3());
  const P = gente.chocar(jog.pos, frente, CHOQUE.alcance);
  const fim = P ? P.osso('Spine2')?.getWorldPosition(new THREE.Vector3()) || P.raiz.position.clone().setY(P.raiz.position.y + 1.2)
    : boca.clone().addScaledVector(frente, CHOQUE.alcance).setY(boca.y - 0.4);
  gente.raioDe(boca, fim); gente.raioDe(boca, fim.clone().setY(fim.y - 0.25));
  choqueMao.luz.material.emissive.set(0x80c8ff); setTimeout(() => choqueMao.luz.material.emissive.set(0x30ff50), 400);
  som('tiro');
  mochila['Choque']--;
  if (mochila['Choque'] <= 0) { delete mochila['Choque']; mensagem('O aparelho de choque acabou.', 1800); }
  else mensagem(P ? 'Choque! Usos: ' + mochila['Choque'] : 'Errou o choque. Usos: ' + mochila['Choque'], 1500);
}

function alternarAgachar() {
  if (jog.carro) return;
  if (jog.escada || jog.mortal || jog.nadando) return;
  if (tentarDeslizar()) return;                          // correndo: desliza de joelhos
  if (jog.deslize) { if (jog.deslize.sai < 0) jog.deslize.sai = 0; return; } // deslizando: levanta
  if (jog.agachado) { if (!cabeTeto(FIS.altura)) { mensagem('Sem espaço para levantar.'); return; } }
  jog.agachado = !jog.agachado;
}
// ---------------------------------------------------------------- Deslizar de joelhos e mortal para trás
// Deslizar: correndo, agachar faz o personagem cair de joelhos e escorregar (movimentos "Slide" da Universal
// Animation Library 2). Dá para atirar deslizando: os braços miram por cima do movimento. Se escorregar para
// fora de uma beirada, levanta no ar (o fim do deslize) e cai como numa queda normal.
// Mortal: um salto para trás girando o corpo ("Backflip" do Mesh2Motion). Sem chão atrás, cai normalmente
// (a mesma regra de queda, e dá para abrir o paraquedas).
const MORTAL = { prep: 0.3, sai: 0.55, gira: 1.65, volta: 2.35, rapidezPrep: 1.5, rapidezAr: 1.43, rapidezVolta: 1.4 };
function tentarDeslizar() {
  if (jog.carro) return false;
  if (estado !== 'jogando' || !jog.noChao || jog.escada || jog.nadando || jog.mortal || jog.rolar || jog.deslize || jog.morto >= 0 || jog.travado > 0) return false;
  const v = Math.hypot(jog.vel.x, jog.vel.z);
  const { gx, gz } = colina.inclinacao(jog.pos.x, jog.pos.z), lad = Math.hypot(gx, gz);
  if (v < 5.5 && lad > 0.2) {
    // parado (ou andando) numa ladeira: escorrega para baixo
    const s = Math.max(v, 4) / lad; jog.vel.x = -gx * s; jog.vel.z = -gz * s;
  } else if (v < 5.5) return false;
  else { const k = Math.max(v, FIS.deslizeVel) / v; jog.vel.x *= k; jog.vel.z *= k; }
  jog.deslize = { t: 0, sai: -1, caiu: false }; jog.agachado = false;
  som('deslize');
  return true;
}
// caindo de um lugar alto o bastante para machucar
function quedaPerigosa() { return jog.vel.y < 0 && jog.topoQueda - jog.pos.y + alturaDoChao() > FIS.quedaSemDano; }
// correndo (no chão e rápido): o botão do mortal vira a cambalhota para a frente
function correndoRapido() { return jog.noChao && !jog.nadando && !jog.carro && !jog.escada && !jog.deslize && Math.hypot(jog.vel.x, jog.vel.z) > 4.5; }
function fazerCambalhota() {
  if (jog.carro || estado !== 'jogando' || jog.escada || jog.mortal || jog.rolar || jog.morto >= 0 || pq.aberto || jog.travado > 0) return;
  if (jog.nadando) { mensagem('Na água não dá para dar cambalhota.'); return; }
  if (!jog.noChao) { // caindo: rola ao tocar o chão e o dano da queda cai pela metade
    if (!jog.rolarPouso) { jog.rolarPouso = true; mensagem('Cambalhota no pouso: metade do dano da queda.', 1500); }
    return;
  }
  if (!correndoRapido()) { mensagem('Corra (Shift) para dar a cambalhota para a frente.'); return; }
  if (jog.folego < FIS.gastoMortal * 0.7) { mensagem('Sem fôlego para a cambalhota.'); return; }
  jog.deslize = null; jog.agachado = false; jog.puloCorrendo = false;
  jog.folego -= FIS.gastoMortal * 0.7; jog.descanso = 1;
  comecarRolamento(); // entra no mergulho, levando a velocidade da corrida
  som('pulo');
}
function fazerMortal() {
  if (jog.carro) return;
  if ((correndoRapido() || (!jog.noChao && quedaPerigosa())) && !jog.mortal && !jog.rolar) { fazerCambalhota(); return; }
  if (estado !== 'jogando' || jog.escada || jog.mortal || jog.rolar || jog.morto >= 0 || pq.aberto || jog.travado > 0) return;
  if (jog.nadando) { mensagem('Na água não dá para dar mortal.'); return; }
  if (!jog.noChao) { mensagem('O mortal é com os pés no chão.'); return; }
  if (jog.folego < FIS.gastoMortal) { mensagem('Sem fôlego para o mortal.'); return; }
  if (!cabeTeto(FIS.altura)) { mensagem('Sem espaço para o mortal.'); return; }
  jog.deslize = null; jog.agachado = false;
  jog.folego -= FIS.gastoMortal; jog.descanso = 1;
  jog.mortal = { fase: 'prep', t: MORTAL.prep, solta: 0 };
}
// no carro esportivo, atirando pela janela da esquerda, a arma vai para a mão esquerda
// ponto para a mão com a arma, do lado de fora da janela (no carro esportivo), um pouco na direção da mira
function maoForaDaJanela() {
  const p = carro.grupo.localToWorld(new THREE.Vector3(jog.ladoJanela * 1.1, 0.92, 0.35));
  const m = pontoDaMira().sub(p); m.y = 0; m.normalize();
  return p.addScaledVector(m, 0.12);
}
const armaEsquerda = () => !!(jog.carro && carro.motoristaNoMeio && jog.ladoJanela === 1);
function trocarCamera() {
  if (jog.carro) { mensagem('No carro a câmera não muda.', 1500); return; } // dentro do carro, a câmera fica sempre de fora
  cam.primeira = !cam.primeira;
}

// ---------------------------------------------------------------- Paraquedas
// Equipado nas costas (pela mochila), abre no ar: com o botão "Paraquedas", a tecla P,
// ou apertando de novo o pulo já no ar. Aberto, desce devagar e não toma dano de queda.
const ALTURA_MIN_PARAQUEDAS = 1.5;
function alturaDoChao() {
  const p = jog.pos, r = FIS.raio * 0.9; let chaoY = Math.min(terreno(p.x, p.z), p.y);
  for (const s of pertoDoJogador()) if (sobrepoeXZ(p, s, r) && s.max.y <= p.y + 0.01 && s.max.y > chaoY) chaoY = s.max.y;
  return p.y - chaoY;
}
function podeAbrirParaquedas() {
  return equip.costas === 'Paraquedas' && !pq.aberto && jog.morto < 0 && (!jog.mortal || jog.mortal.fase === 'solta') && !jog.noChao && !jog.escada && !jog.nadando && jog.tempoFora > FIS.tempoCoiote + 0.05 && alturaDoChao() > ALTURA_MIN_PARAQUEDAS;
}
function abrirParaquedas(avisar) {
  if (jog.carro) return;
  if (missao.etapa === 'aceitou' || missao.etapa === 'volta') { if (avisar && estado === 'jogando') mensagem('Nesta missão não dá para usar o paraquedas.'); return false; }
  if (!podeAbrirParaquedas()) {
    if (avisar && estado === 'jogando') {
      if (equip.costas !== 'Paraquedas') mensagem('Equipe o paraquedas nas costas, na mochila (Tab ou I).');
      else if (jog.noChao || alturaDoChao() <= ALTURA_MIN_PARAQUEDAS) mensagem('O paraquedas só abre no ar, de um lugar alto.');
    }
    return false;
  }
  pq.abrirPano(); jog.rolarPouso = false;
  jog.topoQueda = jog.pos.y;
  som('paraquedas');
  return true;
}
function pularOuParaquedas() {
  if (jog.carro) return; // no carro, o Espaço é o freio de mão
  if (podeAbrirParaquedas()) { abrirParaquedas(); return; }
  jog.pularPedido = 0.15;
}
function alternarLanterna() { jog.lanterna = !jog.lanterna; boneco.lanterna.intensity = jog.lanterna ? 60 : 0; boneco.lampada.material.emissive.set(jog.lanterna ? 0xfff2cc : 0x000000); boneco.lampada.material.emissiveIntensity = 12; som('clique'); }

let maisPerto = null;
function procurarInterativo() {
  maisPerto = null; let melhor = 2.4;
  if (jog.escada || jog.carro || jog.pegar || jog.porta) return;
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
// ---------------------------------------------------------------- Portas
// abrir: movimento "Open Door" mais rápido; a porta gira quando a mão empurra. fechar: "Interact", puxando.
const MOV_PORTA = {
  abrir: { clip: 'AbrirPorta', rapidez: 1.8, duracao: 4.54, gira: 2.0, giraAte: 3.4 },
  fechar: { clip: 'FecharPorta', rapidez: 1.5, duracao: 2.46, gira: 1.0, giraAte: 1.7 },
};
function mexerPorta(p) {
  if (jog.porta || jog.pegar || jog.carro || jog.escada || jog.nadando || jog.mortal || jog.rolar || jog.deslize || jog.morto >= 0 || !jog.noChao || estado !== 'jogando') return;
  const lado = jog.pos.x < p.paredeX ? -1 : 1; // -1: do lado de fora; 1: dentro da casinha
  const M = MOV_PORTA[p.aberta ? 'fechar' : 'abrir'];
  const total = M.duracao / M.rapidez;
  jog.porta = {
    p, ...M, total, t: 0, mexeu: false, lado,
    de: jog.pos.clone(), para: new THREE.Vector3(p.paredeX + lado * 0.72, jog.pos.y, p.centro.z + 0.12),
    ang: Math.atan2(-lado, 0), // de frente para a porta
  };
  jog.vel.set(0, 0, 0); jog.agachado = false; jog.travado = total;
}
function atualizarPorta(dt) {
  const P = jog.porta; if (!P) return;
  P.t += dt;
  const k = Math.min(1, P.t / 0.35); // anda até ficar em frente à maçaneta
  jog.pos.x = P.de.x + (P.para.x - P.de.x) * k; jog.pos.z = P.de.z + (P.para.z - P.de.z) * k;
  if (!P.mexeu && P.t * P.rapidez >= P.gira) {
    P.mexeu = true;
    P.p.rapidez = 1.65 / ((P.giraAte - P.gira) / P.rapidez);
    portas.mexer(P.p, jog.pos);
    som('madeira');
  }
  if (P.t >= P.total || jog.morto >= 0) jog.porta = null;
}

// ---------------------------------------------------------------- Pegar as coisas soltas do prédio
// "Pegar": chega perto, abaixa com o movimento "Pick Up" (Mesh2Motion, CC0), segura com as duas mãos e
// levanta; aí pergunta onde guardar: na mão (vai para um quadradinho da barrinha) ou na mochila.
// Com a coisa escolhida na barrinha, ela fica na mão direita; clicar (ou "Largar") larga no chão.
const PEGAR = { rapidez: 1.45, duracao: 2.33, agarra: 0.9 }; // agarra: o momento do movimento em que as mãos chegam embaixo
const UMA_MAO = new Set(['Saco de lixo', 'Caixote de plástico']); // essas vão numa mão só, penduradas
function medirPegavel(g) {
  // tamanho da coisa em pé (sem o tombo), para segurar e para largar
  const o = g.obj, pos = o.position.clone(), rot = o.rotation.clone();
  o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o);
  const mx = (b.max.x - b.min.x) / 2, mz = (b.max.z - b.min.z) / 2;
  g.local = { cx: (b.min.x + b.max.x) / 2, cz: (b.min.z + b.max.z) / 2, baixo: b.min.y, alto: b.max.y, raio: Math.max(mx, mz), mx, mz };
  // grande: alta ou larga demais para levar numa mão só (vai com as duas, na frente do corpo)
  g.grande = !UMA_MAO.has(g.nome) && (b.max.y - b.min.y > 0.38 || Math.max(mx, mz) > 0.25);
  o.position.copy(pos); o.rotation.copy(rot); o.updateMatrixWorld(true);
}
function centroDoPegavel(g) {
  g.obj.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(g.obj);
  g.centro = b.getCenter(new THREE.Vector3()); g.centro.y = Math.min(g.centro.y, b.min.y + 0.5);
  g.chao = b.min.y; g.caixa = b;
}
function registrarPegaveis() {
  for (const g of predio.pegaveis) {
    medirPegavel(g); centroDoPegavel(g);
    const nome = g.nome[0].toLowerCase() + g.nome.slice(1);
    g.resist = 2;
    g.obj.traverse((o) => { if (o.isMesh) { o.userData.pegavel = g; acertaveis.push(o); } }); // a bala acerta (e quebra) a coisa
    interativos.push({ tipo: 'pegavel', g, get aberta() { return g.onde !== 'mundo'; }, get pos() { return g.centro; }, texto: () => 'Pegar ' + nome, agir: () => comecarPegar(g) });
  }
}
function comecarPegar(g) {
  if (jog.pegar || jog.porta || jog.carro || jog.escada || jog.nadando || jog.mortal || jog.rolar || jog.deslize || jog.morto >= 0 || !jog.noChao || estado !== 'jogando' || g.onde !== 'mundo') return;
  const c = g.centro, dx = jog.pos.x - c.x, dz = jog.pos.z - c.z, d = Math.hypot(dx, dz) || 1;
  const longe = Math.min(d, Math.max(0.5, g.local.raio + 0.35)); // fica a um passo da coisa (nunca se afasta)
  const total = PEGAR.duracao / PEGAR.rapidez;
  jog.pegar = { g, t: 0, total, pegou: false, de: jog.pos.clone(), para: new THREE.Vector3(c.x + dx / d * longe, jog.pos.y, c.z + dz / d * longe), ang: Math.atan2(-dx, -dz) };
  jog.vel.set(0, 0, 0); jog.agachado = false; jog.mirando = false; jog.travado = total;
}
function atualizarPegar(dt) {
  const P = jog.pegar; if (!P) return;
  P.t += dt;
  const k = Math.min(1, P.t / 0.3); // dá o passo até a coisa
  jog.pos.x = P.de.x + (P.para.x - P.de.x) * k; jog.pos.z = P.de.z + (P.para.z - P.de.z) * k;
  if (!P.pegou && P.t * PEGAR.rapidez >= PEGAR.agarra) { P.pegou = true; P.g.onde = 'pegando'; som('clique'); }
  if (jog.morto >= 0) { if (P.pegou) largar(P.g, true); jog.pegar = null; return; }
  if (P.t >= P.total) { jog.pegar = null; perguntarOnde(P.g); }
}
// põe a coisa com o alto (ou o meio) no ponto da mão, de pé e virada para onde o corpo está virado
const _off = new THREE.Vector3(), _lado = new THREE.Vector3();
function porNaMao(g, ponto, peloMeio, paraFora, naFrente = true) {
  const a = jog.angCorpo, L = g.local;
  g.obj.rotation.set(0, a, 0);
  _off.set(L.cx, peloMeio ? (L.baixo + L.alto) / 2 : L.alto - 0.04, L.cz).applyAxisAngle(EIXO_Y, a);
  g.obj.position.copy(ponto).sub(_off);
  if (peloMeio && naFrente) g.obj.position.add(_lado.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(Math.max(0, L.raio - 0.12))); // com as duas mãos: na frente do corpo
  if (paraFora) { _lado.set(-Math.cos(a), 0, Math.sin(a)).multiplyScalar(Math.max(0, L.raio - 0.08)); g.obj.position.add(_lado); } // para não entrar na perna
  const chao = jog.pos.y + 0.02 - L.baixo; // nunca entra no chão
  if (g.obj.position.y < chao) g.obj.position.y = chao;
}
function segurarPegos(maoD, maoE) {
  const livre = jog.morto < 0 && !jog.carro && !jog.nadando && !jog.escada;
  const escolhido = objNaMao();
  for (const g of predio.pegaveis) {
    if (g.onde === 'pegando') { g.obj.visible = true; porNaMao(g, maoD.clone().add(maoE).multiplyScalar(0.5), true, false); } // as duas mãos
    else if (g.onde === 'mao') {
      g.obj.visible = livre && g === escolhido && !jog.pegar;
      if (!g.obj.visible) continue;
      if (g.grande) porNaMao(g, maoD.clone().add(maoE).multiplyScalar(0.5), true, false, false); // entre as duas mãos
      else porNaMao(g, maoD, false, true);                                                       // pendurada na mão direita
    }
    else if (g.onde === 'mochila') g.obj.visible = false;
  }
}
function largar(g, aqui = false) {
  for (const l of [pegos.mao, pegos.mochila]) { const i = l.indexOf(g); if (i >= 0) l.splice(i, 1); }
  const a = jog.angCorpo, L = g.local, d = aqui ? 0 : 0.45 + L.raio;
  g.obj.rotation.set(0, a, 0);
  _off.set(L.cx, 0, L.cz).applyAxisAngle(EIXO_Y, a);
  g.obj.position.set(jog.pos.x + Math.sin(a) * d - _off.x, jog.pos.y - L.baixo + 0.005, jog.pos.z + Math.cos(a) * d - _off.z);
  g.obj.visible = true; g.onde = 'mundo'; centroDoPegavel(g);
  if (!aqui) { mensagem('Largou: ' + g.nome, 1400); som('clique'); }
}
// ---- tacar para longe o que está na mão
// coisa pequena: o mesmo arremesso da granada ("Throw Object", Mesh2Motion), com uma mão;
// coisa grande: empurra com as duas mãos para a frente e para cima e solta
const TACAR = { solta: 0.22, fim: 0.45 };
const voando = [];
function carregandoGrande() {
  const g = objNaMao();
  if (!g || !g.grande || g.onde !== 'mao' || jog.pegar || jog.morto >= 0 || jog.carro || jog.nadando || jog.escada) return null;
  const T = jog.tacar;
  return { meia: Math.max(0.13, Math.min(0.3, g.local.mx + 0.02)), fundo: g.local.mz, empurra: T ? Math.min(1, T.t / TACAR.solta) : 0 };
}
function tacar(g) {
  if (estado !== 'jogando' || jog.arremesso || jog.tacar || jog.pegar || jog.carro || jog.escada || jog.nadando || jog.morto >= 0) return;
  if (g.grande) { jog.tacar = { g, t: 0, solto: false }; return; }
  if (modelo && modelo.acoes.JogarBola && jog.noChao && !jog.deslize && !jog.mortal && Math.hypot(jog.vel.x, jog.vel.z) < 2.5) { jog.arremesso = { t: 0, solto: false, objeto: g }; return; }
  lancarPego(g);
}
function lancarPego(g) {
  const i = pegos.mao.indexOf(g); if (i >= 0) pegos.mao.splice(i, 1);
  if (!g.obj.visible) porNaMao(g, jog.pos.clone().setY(jog.pos.y + 1.1), true, false); // se não estava aparecendo, sai do peito
  g.obj.visible = true; g.obj.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(g.obj).getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  if (dir.y < -0.2) { dir.y = -0.2; dir.normalize(); } // olhando para o chão, ainda vai um pouco para a frente
  const forca = (g.grande ? 7.5 : 13) * (jog.mirando ? 1.25 : 1);
  const v = dir.clone().multiplyScalar(forca).add(jog.vel.clone().multiplyScalar(0.5)); v.y += g.grande ? 3 : 2.5;
  const L = g.local, r = Math.max(0.12, Math.min(0.45, (L.alto - L.baixo) / 2, L.raio));
  voando.push({ g, p: c, off: g.obj.position.clone().sub(c), v, r, eixo: new THREE.Vector3(-dir.z, 0, dir.x).normalize(), giro: g.grande ? 4 : 9, tempo: 0 });
  g.onde = 'voando';
  som('jogar');
}
const _dq = new THREE.Quaternion();
function atualizarVoando(dt) {
  const T = jog.tacar;
  if (T) {
    T.t += dt;
    if (!T.solto && T.t >= TACAR.solta) { T.solto = true; lancarPego(T.g); }
    if (T.t >= TACAR.fim || jog.morto >= 0) jog.tacar = null;
  }
  for (let i = voando.length - 1; i >= 0; i--) {
    const f = voando[i], p = f.p, r = f.r;
    f.tempo += dt; f.v.y += FIS.gravidade * dt;
    p.addScaledVector(f.v, dt);
    let apoio = false;
    if (p.y < r) { p.y = r; apoio = true; if (f.v.y < 0) { if (f.v.y < -2) som('quique', Math.min(1, -f.v.y / 12)); f.v.y *= -0.3; f.v.x *= 0.6; f.v.z *= 0.6; f.giro *= 0.5; } }
    for (const s of solidos) {
      if (p.x < s.min.x - r || p.x > s.max.x + r || p.y < s.min.y - r || p.y > s.max.y + r || p.z < s.min.z - r || p.z > s.max.z + r) continue;
      const pens = [p.x - (s.min.x - r), (s.max.x + r) - p.x, p.y - (s.min.y - r), (s.max.y + r) - p.y, p.z - (s.min.z - r), (s.max.z + r) - p.z];
      let k = 0; for (let j = 1; j < 6; j++) if (pens[j] < pens[k]) k = j;
      const eixo = ['x', 'x', 'y', 'y', 'z', 'z'][k], sinal = k % 2 === 0 ? -1 : 1;
      p[eixo] += sinal * pens[k];
      if (f.v[eixo] * sinal < 0) { if (Math.abs(f.v[eixo]) > 2) som('quique', Math.min(1, Math.abs(f.v[eixo]) / 12)); f.v[eixo] *= -0.3; f.giro *= 0.6; }
      if (k === 3) { apoio = true; f.v.x *= 0.7; f.v.z *= 0.7; }
    }
    // gira no ar, de ponta a ponta
    _dq.setFromAxisAngle(f.eixo, -f.giro * dt);
    f.g.obj.quaternion.premultiply(_dq); f.off.applyQuaternion(_dq);
    f.g.obj.position.copy(p).add(f.off);
    // parou (ou demorou demais): fica de pé no lugar onde caiu, e dá para pegar de novo
    if ((apoio && Math.hypot(f.v.x, f.v.y, f.v.z) < 1.2) || f.tempo > 8) {
      const g = f.g, L = g.local, a = new THREE.Euler().setFromQuaternion(g.obj.quaternion, 'YXZ').y;
      _off.set(L.cx, 0, L.cz).applyAxisAngle(EIXO_Y, a);
      g.obj.rotation.set(0, a, 0);
      g.obj.position.set(p.x - _off.x, p.y - r - L.baixo + 0.005, p.z - _off.z);
      g.onde = 'mundo'; centroDoPegavel(g); voando.splice(i, 1);
    }
  }
}
function voltarAoLugar(g) {
  g.obj.position.copy(g.inicio.pos); g.obj.rotation.copy(g.inicio.rot);
  g.obj.visible = true; g.onde = 'mundo'; if (g.local) centroDoPegavel(g);
}
// a pergunta depois de pegar: na mão ou na mochila?
let pegando = null, soltouMouse = false; // soltouMouse: o jogo mesmo soltou o mouse (aí não pausa)
function perguntarOnde(g) {
  pegando = g; estado = 'pegar'; teclas.clear();
  $('pegar-nome').textContent = g.nome;
  const cheia = pegos.mao.length >= MAO_LIVRES, b = $('btn-pegar-mao');
  // mão cheia: o que você pegou troca de lugar com o que está na mão (o da mão vai para o chão)
  b.disabled = false; b.firstChild.textContent = cheia ? 'Trocar com o da mão (' + qualSaiDaMao().nome + ') ' : 'Segurar na mão ';
  mostrar('tela-pegar'); if (document.pointerLockElement) { soltouMouse = true; document.exitPointerLock(); }
}
// com a mão cheia, sai o que está escolhido na barrinha (se for uma das coisas pegas) ou o último que entrou
function qualSaiDaMao() { return objNaMao() || pegos.mao[pegos.mao.length - 1]; }
function guardarPego(onde) {
  if (estado !== 'pegar' || !pegando) return;
  const g = pegando; pegando = null;
  if (onde === 'mao' && pegos.mao.length >= MAO_LIVRES) {
    const sai = qualSaiDaMao(), i = pegos.mao.indexOf(sai);
    largar(sai, false);
    g.onde = 'mao'; pegos.mao.splice(i, 0, g); mao.sel = 2 + i; arma.estado.pronta = 0;
    mensagem('Trocou: ' + sai.nome + ' foi para o chão e ' + g.nome + ' está na mão.', 3000);
  } else if (onde === 'mao') {
    g.onde = 'mao'; pegos.mao.push(g); mao.sel = 2 + pegos.mao.length - 1; arma.estado.pronta = 0;
    mensagem('Na mão: ' + g.nome + '. Clique para tacar longe; Z larga no chão.', 2600);
  } else {
    g.onde = 'mochila'; pegos.mochila.push(g);
    mensagem(g.nome + ' guardado na mochila.', 2000);
  }
  som('clique');
  estado = 'jogando'; mostrar(null);
  if (!ehToque && ultimoDispositivo === 'teclado') canvas.requestPointerLock?.();
}

function agir() {
  if (jog.carro) { if (jog.morto < 0) sairDoCarro(); return; }
  if (maisPerto && jog.morto < 0) maisPerto.agir(maisPerto);
}

// Bolas (física de quique)
// granadas: são jogadas como a bola de antes (mesma física de quicar) e explodem 3 segundos depois de sair da mão.
// Quem estiver a menos de 7 metros da explosão (o jogador ou o inimigo) morre.
const GRANADA = { tempo: 3, raio: 7 };
const bolas = [];
// a granada na mão (quando ela está escolhida na barrinha): o cabo na mão, a cabeça para cima
const granadaMao = criarModeloGranada(); granadaMao.visible = false; cena.add(granadaMao);
const choqueMao = criarModeloChoque(); choqueMao.g.visible = false; cena.add(choqueMao.g); // o aparelho de choque na mão
const EIXO_Y = new THREE.Vector3(0, 1, 0);
const explosoes = [];
const geoExplosao = new THREE.SphereGeometry(1, 20, 14);
// A explosão: a bola de fogo cresce até 7 m (o raio que mata) em 0,3 s. O que ela alcança é atingido
// na hora em que o fogo chega: quem está dentro do fogo toma o impacto; quem está fora, não.
const geoOnda = new THREE.RingGeometry(0.92, 1, 48); geoOnda.rotateX(-Math.PI / 2);
const geoFumacaExp = new THREE.SphereGeometry(1, 10, 8);
const CRESCER = 0.3;
function explodir(p, { raio = GRANADA.raio, dano = null, nome = 'granada' } = {}) {
  const fogo = new THREE.Mesh(geoExplosao, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb347).multiplyScalar(3), transparent: true, opacity: 0.85, depthWrite: false })); // brilha
  const miolo = new THREE.Mesh(geoExplosao, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2b0).multiplyScalar(6), transparent: true, opacity: 0.95, depthWrite: false }));
  const onda = new THREE.Mesh(geoOnda, new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }));
  for (const o of [fogo, miolo]) { o.position.copy(p); o.scale.setScalar(0.2); cena.add(o); }
  onda.position.set(p.x, terreno(p.x, p.z) + 0.06, p.z); onda.scale.setScalar(0.2); cena.add(onda);
  const luz = new THREE.PointLight(0xffa040, 120, 30, 2); luz.position.copy(p); cena.add(luz);
  particulas.estouro(p, performance.now()); // faíscas na placa de vídeo
  impactos.explosao(p); // fumaça densa, estilhaços e a marca de queimado
  tremerCamera(p);
  const fumacas = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(geoFumacaExp, new THREE.MeshBasicMaterial({ color: 0x3b3430, transparent: true, opacity: 0, depthWrite: false }));
    const a = Math.random() * Math.PI * 2, d = Math.random() * 4;
    f.position.set(p.x + Math.cos(a) * d, p.y + 0.5 + Math.random() * 2, p.z + Math.sin(a) * d); f.scale.setScalar(0.1); cena.add(f);
    fumacas.push({ m: f, sobe: 0.6 + Math.random(), tam: 1.5 + Math.random() * 1.5 });
  }
  // quem pode ser atingido; cada um só uma vez, quando o fogo chega nele
  const alvos = [
    { nome: 'voce', onde: () => (jog.carro ? carro.centro() : jog.pos.clone().setY(jog.pos.y + 0.9)) },
    { nome: 'inimigo' },
    { nome: 'soldado' },
    ...carros.map((c) => ({ nome: 'carro', c, onde: () => c.centro() })),
  ];
  // as pessoas da cidade também (cada uma uma vez)
  for (const P of gente.pessoas) alvos.push({ nome: 'pessoa', P, onde: () => P.raiz.position.clone().setY(P.raiz.position.y + 1) });
  explosoes.push({ p: p.clone(), fogo, miolo, onda, luz, fumacas, t: 0, alvos, avisou: false, raio, dano, nome });
  somRuido(1.2, 300, 0.9, 0.4); somRuido(0.3, 2500, 0.5, 0.7);
}
function raioDoFogo(t, raio = GRANADA.raio) { const k = Math.min(1, t / CRESCER); return raio * (1 - (1 - k) * (1 - k)); }
function atingir(e, r) {
  for (let i = e.alvos.length - 1; i >= 0; i--) {
    const a = e.alvos[i];
    if (a.nome === 'inimigo') {
      if (inimigo.explosao(e.p, r)) { mensagem('A granada derrubou o inimigo!', 2500); e.alvos.splice(i, 1); }
      continue;
    }
    if (a.nome === 'soldado') {
      if (soldado.explosao(e.p, r)) { mensagem('A granada derrubou o soldado!', 2500); e.alvos.splice(i, 1); }
      continue;
    }
    const dist = a.onde().distanceTo(e.p);
    if (dist >= r) continue;
    e.alvos.splice(i, 1);
    if (a.nome === 'voce' && jog.morto < 0) tomarDano(e.dano ?? jog.vida, 'explosao', 'O fogo ' + (e.nome === 'granada' ? 'da granada' : 'do ' + e.nome) + ' te pegou a ' + dist.toFixed(1).replace('.', ',') + ' m');
    if (a.nome === 'pessoa' && a.P.vida > 0) gente.acertar({ object: a.P.alvo, point: a.onde() }, 5);
    if (a.nome === 'carro') a.c.levarTiro(1000);
  }
  // o fogo quebra as coisas soltas que alcança (os pedaços voam para longe do meio da explosão)
  for (const g of predio.pegaveis) if (g.onde === 'mundo' && g.centro && g.centro.distanceTo(e.p) < r) quebrarPegavel(g, e.p, 3);
}
function atualizarExplosoes(dt) {
  for (let i = explosoes.length - 1; i >= 0; i--) {
    const e = explosoes[i]; e.t += dt;
    const r = raioDoFogo(e.t, e.raio);
    if (e.t <= CRESCER + dt) atingir(e, r); // o impacto vai junto com o fogo, até 7 m
    e.fogo.scale.setScalar(r);
    e.miolo.scale.setScalar(r * 0.55);
    e.onda.scale.setScalar(r);
    const some = Math.max(0, (e.t - CRESCER) / 0.5);
    e.fogo.material.opacity = 0.85 * Math.max(0, 1 - some);
    e.miolo.material.opacity = 0.95 * Math.max(0, 1 - some * 1.6);
    e.onda.material.opacity = 0.8 * Math.max(0, 1 - some * 0.8);
    e.luz.intensity = Math.max(0, 120 * (1 - e.t / 0.5));
    for (const f of e.fumacas) {
      f.m.position.y += f.sobe * dt;
      f.m.scale.setScalar(Math.min(f.tam, 0.1 + e.t * 3));
      f.m.material.opacity = e.t < CRESCER ? 0 : Math.max(0, 0.55 * (1 - (e.t - CRESCER) / 2.2));
    }
    if (!e.avisou && e.t > CRESCER + dt && e.alvos.some((a) => a.nome === 'voce') && jog.morto < 0) {
      e.avisou = true;
      const dist = (jog.carro ? carro.centro() : jog.pos.clone().setY(jog.pos.y + 0.9)).distanceTo(e.p);
      if (dist < 14 && e.nome === 'granada') mensagem('A granada explodiu a ' + dist.toFixed(1).replace('.', ',') + ' m: o fogo não te pegou (ele vai até 7 m)', 2200);
    }
    if (e.t > CRESCER + 2.4) {
      for (const o of [e.fogo, e.miolo, e.onda, ...e.fumacas.map((f) => f.m)]) { cena.remove(o); o.material.dispose(); }
      cena.remove(e.luz); e.luz.dispose(); explosoes.splice(i, 1);
    }
  }
}
// tiro: a arma cuida da bala; aqui vem o coice na câmera
function atirar() {
  if (estado !== 'jogando' || !armaNaMao() || jog.escada || jog.morto >= 0 || jog.mortal) return;
  const ok = arma.atirar({ mirando: jog.mirando, velocidade: jog.carro ? Math.min(6, Math.abs(carro.velocidade) * 0.3) : Math.hypot(jog.vel.x, jog.vel.z) });
  if (!ok) return;
  if (jog.carro) carro.abrirJanelas(); // atirando de dentro do carro, os vidros descem
  const forca = jog.mirando ? 0.022 : 0.035;
  cam.pitch += forca; cam.yaw += (Math.random() - 0.5) * forca * 0.6;
  cam.recuoVolta = (cam.recuoVolta || 0) + forca * 0.75; // volta quase tudo, devagar
  cam.tranco = 1; // (o tranco da câmera a cada tiro)
}
let tAcerto = 0;
function mostrarAcerto(r) {
  const el = $('acerto'); el.textContent = '✕ ' + r.texto; el.hidden = false;
  el.classList.remove('pisca'); void el.offsetWidth; el.classList.add('pisca');
  clearTimeout(tAcerto); tAcerto = setTimeout(() => { el.hidden = true; }, 700);
}

// jogar a bola: em pé no chão, com o movimento "Throw Object" (Mesh2Motion): prepara o braço, dá um passo e
// arremessa; a bola sai da mão no meio do movimento. Correndo, no ar ou na água, só o braço joga (na hora).
const ROLAR = { velocidade: 3.2, levanta: 1.15, fim: 1.75, rapidez: 2 }; // o rolamento (Roll, 1,83 s): ao pousar de paraquedas e na cambalhota correndo
const ARREMESSO = { rapidez: 1.3, solta: 0.62, fim: 1.75 };
function jogarBola() {
  if (jog.carro) return;
  if (estado !== 'jogando' || jog.escada || jog.arremesso || jog.morto >= 0) return;
  if (modelo && modelo.acoes.JogarBola && jog.noChao && !jog.nadando && !jog.deslize && !jog.mortal && Math.hypot(jog.vel.x, jog.vel.z) < 2.5) {
    jog.arremesso = { t: 0, solto: false };
    return;
  }
  soltarBola();
}
function soltarBola() {
  const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
  const m = criarModeloGranada();
  m.quaternion.copy(granadaMao.quaternion); granadaMao.visible = false;
  const ini = jog.pos.clone(); ini.y += jog.alturaAtual * 0.8;
  const lado = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(cam.primeira ? 0.15 : 0.3);
  ini.add(lado).addScaledVector(dir, 0.5);
  m.position.copy(ini); cena.add(m);
  const forca = jog.mirando ? 22 : 15;
  bolas.push({ m, v: dir.multiplyScalar(forca).add(new THREE.Vector3(0, 2, 0)).add(jog.vel.clone().multiplyScalar(0.5)), vida: 20, explode: GRANADA.tempo });
  if (bolas.length > 40) { const b = bolas.shift(); cena.remove(b.m); }
  if (!jog.arremesso) boneco.bracoD.userData.arremesso = 0.3;
  som('jogar');
}
function atualizarBolas(dt) {
  const A = jog.arremesso;
  if (A) {
    A.t += dt * ARREMESSO.rapidez;
    if (!A.solto && A.t >= ARREMESSO.solta) { A.solto = true; if (A.objeto) lancarPego(A.objeto); else soltarBola(); }
    if (A.t >= ARREMESSO.fim || jog.morto >= 0 || jog.nadando || jog.carro) jog.arremesso = null;
  }
  const r = 0.12;
  for (let i = bolas.length - 1; i >= 0; i--) {
    const b = bolas[i];
    b.vida -= dt; b.explode -= dt;
    if (b.explode <= 0) { cena.remove(b.m); bolas.splice(i, 1); explodir(b.m.position.clone()); continue; }
    if (b.vida <= 0) { cena.remove(b.m); bolas.splice(i, 1); continue; }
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
    // no ar ela gira de ponta a ponta; no chão fica deitada
    if (p.y > r + 0.02) b.m.rotateX(-10 * dt);
    else { b.m.rotation.x += (Math.PI / 2 - b.m.rotation.x) * Math.min(1, dt * 8); b.m.rotation.z *= 1 - Math.min(1, dt * 8); }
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
  for (const s of pertoDoJogador()) if (sobrepoeXZ(jog.pos, s, FIS.raio * 0.95) && s.min.y > jog.pos.y + 0.05 && s.min.y < jog.pos.y + altura) return false;
  return true;
}

function fisica(dt) {
  if (jog.pousoForte >= 0) { jog.pousoForte += dt; if (jog.pousoForte > 1.4) jog.pousoForte = -1; }
  if (jog.tDano >= 0) { jog.tDano += dt; if (jog.tDano > 1) jog.tDano = -1; }
  if (jog.tDeseq >= 0) { jog.tDeseq += dt; if (jog.tDeseq > 1.2) jog.tDeseq = -1; }
  if (jog.morto >= 0) {
    // a vida acabou: cai no chão e, depois de uns segundos, o jogo recomeça
    jog.morto += dt; jog.escada = null; jog.mirando = false; jog.correndo = false;
    if (jog.morto > 4.5) { reiniciarJogo(); return; }
  }
  if (jog.carro) { fisicaCarro(dt); curar(dt); return; }
  if (jog.escada) { fisicaEscada(dt); curar(dt); return; }
  if (jog.nadando) { fisicaNado(dt); curar(dt); return; }
  jog.semEscada -= dt;
  // direção pedida, relativa à câmera (parado um instante depois de uma aterrissagem forte)
  let mx = ent.mx, mz = ent.mz;
  if (jog.travado > 0) { jog.travado -= dt; mx = 0; mz = 0; jog.pularPedido = 0; }
  if (jog.arremesso && jog.arremesso.t < 1.3) { mx = 0; mz = 0; jog.pularPedido = 0; } // arremessando, fica no lugar
  if (jog.morto >= 0) { mx = 0; mz = 0; jog.pularPedido = 0; }
  const mag = Math.min(1, Math.hypot(mx, mz));
  if (mag > 0) { const n = Math.hypot(mx, mz); mx /= n; mz /= n; }
  const sin = Math.sin(cam.yaw), cos = Math.cos(cam.yaw);
  const dirX = mx * cos + mz * sin, dirZ = -mx * sin + mz * cos;

  jog.mirando = !!(ent.mirarMouse || ent.mirarPad) && jog.morto < 0 && armaNaMao();
  const mirouGastou = folegoDaMira(dt);
  const querCorrer = (teclas.has('ShiftLeft') || teclas.has('ShiftRight') || ent.correrPad || toque.correr) && mag > 0.3 && !jog.mirando;
  if (querCorrer && jog.agachado && cabeTeto(FIS.altura)) jog.agachado = false; // correr levanta
  jog.correndo = querCorrer && jog.folego > 0 && !jog.agachado && mz < 0.3;

  let vmax = jog.agachado ? FIS.agachado : jog.mirando ? FIS.mirando : jog.correndo ? FIS.correr : FIS.andar;
  if (jog.tDeseq >= 0 && jog.tDeseq < 0.9) vmax *= 0.35; // perdendo o equilíbrio: quase não anda
  vmax *= mag; // analógico meio apertado = anda devagar

  // deslizando de joelhos: perde velocidade aos poucos e dá para guiar um pouco
  let livre = true;
  const D = jog.deslize;
  if (D) {
    D.t += dt;
    if (D.sai < 0) {
      livre = false; jog.correndo = false;
      // ladeira: descendo, a gravidade empurra (ganha velocidade); subindo, freia
      const { gx, gz } = jog.noChao ? colina.inclinacao(jog.pos.x, jog.pos.z) : { gx: 0, gz: 0 };
      const k = FIS.gravidadeLadeira / Math.sqrt(1 + gx * gx + gz * gz);
      jog.vel.x -= gx * k * dt; jog.vel.z -= gz * k * dt;
      const v = Math.hypot(jog.vel.x, jog.vel.z);
      const descendo = v > 0.01 && -(gx * jog.vel.x + gz * jog.vel.z) / v > 0.12; // a ladeira desce para onde vai
      const nv = Math.min(FIS.deslizeMaxVel, Math.max(0, v - FIS.deslizeAtrito * (descendo ? 0.35 : 1) * dt));
      if (v > 0.01) {
        let ux = jog.vel.x / v, uz = jog.vel.z / v;
        if (mag > 0.3) { const g = 1 - Math.exp(-1.6 * dt); ux += (dirX - ux) * g; uz += (dirZ - uz) * g; const n = Math.hypot(ux, uz) || 1; ux /= n; uz /= n; }
        jog.vel.x = ux * nv; jog.vel.z = uz * nv;
      }
      if (descendo) D.t = Math.min(D.t, FIS.deslizeMax - 0.3);           // descendo, continua deslizando
      if (nv < FIS.deslizeFim || D.t > FIS.deslizeMax) D.sai = 0;
      if (!jog.noChao && jog.tempoFora > 0.12 && alturaDoChao() > 0.8) { D.sai = 0; D.caiu = true; } // escorregou para fora da beirada: levanta no ar
      if (jog.pularPedido > 0 && jog.noChao) D.sai = 0.25;                    // pulo no meio do deslize (leva a velocidade)
    } else {
      D.sai += dt;
      if (D.sai > 0.5) jog.deslize = null;
      if (D.sai < 0.2 && jog.noChao) livre = false;                            // levantando
    }
    if (jog.deslize && jog.deslize.sai >= 0 && !cabeTeto(FIS.altura)) { jog.deslize = null; jog.agachado = true; } // embaixo de algo: fica agachado
  }
  // mortal para trás: prepara, salta girando, cai e se levanta
  const M = jog.mortal;
  if (M) {
    if (M.fase === 'prep') {
      livre = false; M.t += dt * MORTAL.rapidezPrep;
      const f = Math.exp(-10 * dt); jog.vel.x *= f; jog.vel.z *= f;
      if (M.t >= MORTAL.sai) {
        M.fase = 'ar'; M.t = MORTAL.sai;
        jog.vel.y = FIS.mortalVel;
        jog.vel.x = -Math.sin(jog.angCorpo) * FIS.mortalTras; jog.vel.z = -Math.cos(jog.angCorpo) * FIS.mortalTras;
        jog.noChao = false; jog.tempoFora = 1; som('pulo');
      }
    } else if (M.fase === 'ar') {
      livre = false; M.t += dt * MORTAL.rapidezAr;
      if (M.t >= MORTAL.gira) { M.fase = 'solta'; M.t = MORTAL.gira; M.solta = 0; } // ainda no ar: termina o giro e cai normalmente
    } else if (M.fase === 'solta') {
      M.solta += dt; if (M.solta > 0.2 || jog.noChao) jog.mortal = null;
    } else {
      M.t += dt * MORTAL.rapidezVolta;
      if (M.t < 1.9) livre = false; else vmax *= 0.6;
      if (M.t >= MORTAL.volta) jog.mortal = null;
    }
    jog.pularPedido = 0; jog.correndo = false;
  }
  // rolamento ao pousar de paraquedas: mergulha para a frente, rola por cima do ombro e levanta
  const R = jog.rolar;
  if (R) {
    R.t += dt * (R.v0 ? ROLAR.rapidez : 1); // a cambalhota é bem mais rápida que o rolamento do paraquedas
    if (R.t < ROLAR.levanta) {
      livre = false;
      const v = R.v0 ? R.v0 * (1 - 0.4 * R.t / ROLAR.levanta) : ROLAR.velocidade * Math.max(0.15, 1 - R.t / ROLAR.levanta);
      jog.vel.x = Math.sin(jog.angCorpo) * v; jog.vel.z = Math.cos(jog.angCorpo) * v;
    } else vmax *= 0.5;
    if (R.t >= ROLAR.fim) jog.rolar = null;
    jog.pularPedido = 0; jog.correndo = false;
  }

  if (livre) {
    const acel = jog.noChao ? FIS.acelChao : FIS.acelAr;
    const t = 1 - Math.exp(-acel * dt);
    jog.vel.x += (dirX * vmax - jog.vel.x) * t;
    jog.vel.z += (dirZ * vmax - jog.vel.z) * t;
  } else if (jog.noChao && !(jog.deslize && jog.deslize.sai < 0) && !(jog.rolar && jog.rolar.t < ROLAR.levanta)) { // rolando, a velocidade é a do rolamento
    const f = Math.exp(-12 * dt); jog.vel.x *= f; jog.vel.z *= f;
  }

  // fôlego
  if (jog.correndo && jog.noChao) { jog.folego -= FIS.gastoCorrer * dt; jog.descanso = 1; if (jog.folego <= 0) { jog.folego = 0; jog.descanso = 1.5; } }
  else if (!mirouGastou) recuperarFolego(dt);

  // pulo (com "tempo de coiote" e pedido guardado por um instante)
  jog.pularPedido -= dt;
  if (jog.noChao) jog.tempoFora = 0; else jog.tempoFora += dt;
  if (jog.pularPedido > 0 && jog.tempoFora < FIS.tempoCoiote) {
    if (jog.agachado) { if (cabeTeto(FIS.altura)) jog.agachado = false; }
    else if (jog.folego >= 4) {
      jog.vel.y = FIS.puloVel * (jog.folego < FIS.gastoPulo ? 0.75 : 1);
      jog.puloCorrendo = Math.hypot(jog.vel.x, jog.vel.z) > 5;   // correndo: salto de passada longa
      jog.folego = Math.max(0, jog.folego - FIS.gastoPulo); jog.descanso = 0.8;
      jog.noChao = false; jog.tempoFora = 1; jog.pularPedido = 0;
      som('pulo');
    }
  }

  if (pq.aberto) {
    // paraquedas aberto: o pano segura a queda (desce devagar) e dá para guiar para os lados
    jog.vel.y += (FIS.descidaParaquedas - jog.vel.y) * (1 - Math.exp(-2.5 * dt));
    const tp = 1 - Math.exp(-1.2 * dt);
    jog.vel.x += (dirX * FIS.ventoParaquedas * mag - jog.vel.x) * tp;
    jog.vel.z += (dirZ * FIS.ventoParaquedas * mag - jog.vel.z) * tp;
  } else jog.vel.y += FIS.gravidade * dt;
  if (jog.vel.y < -40) jog.vel.y = -40;
  const noChaoAntes = jog.noChao;

  // altura do corpo (agachar suave)
  const alvoAlt = jog.deslize && jog.deslize.sai < 0.15 ? FIS.alturaDeslize : jog.agachado ? FIS.alturaAgachado : FIS.altura;
  jog.alturaAtual += (alvoAlt - jog.alturaAtual) * (1 - Math.exp(-12 * dt));

  // move em passos pequenos para não atravessar coisas finas
  const passos = Math.ceil(Math.hypot(jog.vel.x, jog.vel.y, jog.vel.z) * dt / 0.1) || 1;
  const h = dt / passos;
  for (let i = 0; i < passos; i++) {
    const ax = jog.pos.x, az = jog.pos.z;
    jog.pos.x += jog.vel.x * h; jog.pos.z += jog.vel.z * h;
    colisaoLateral();
    empurrarPegaveis();
    // a lateral do escorregador (ou um barranco alto da colina) é parede
    if (terreno(jog.pos.x, jog.pos.z) > jog.pos.y + FIS.degrau + 0.05) { jog.pos.x = ax; jog.pos.z = az; jog.vel.x *= 0.3; jog.vel.z *= 0.3; }
    jog.pos.y += jog.vel.y * h;
    colisaoVertical();
  }
  // caiu (ou entrou andando) no lago: passa a nadar, sem dano de queda
  if (jog.morto < 0 && lago.naAgua(jog.pos.x, jog.pos.z) && jog.pos.y < lago.superficie - 0.9) { entrarNaAgua(); curar(dt); return; }
  // queda: guarda o ponto mais alto no ar e, ao tocar o chão, vê de quantos metros caiu
  if (pq.aberto) jog.topoQueda = jog.pos.y; // com o paraquedas aberto, a queda não conta
  if (!jog.noChao) jog.topoQueda = Math.max(jog.topoQueda, jog.pos.y);
  else {
    if (pq.aberto) { pq.fecharPano(); mensagem('Pousou de paraquedas e rolou, sem se machucar!'); som('pouso'); if (!jog.nadando) jog.rolar = { t: 0 }; }
    if (!noChaoAntes) aterrissou(jog.topoQueda - jog.pos.y);
    jog.puloCorrendo = false;
    if (jog.mortal && jog.mortal.fase === 'ar' && jog.mortal.t > 0.8) { jog.mortal.fase = 'volta'; jog.mortal.t = Math.max(jog.mortal.t, MORTAL.gira); }
    jog.topoQueda = jog.pos.y;
  }
  // pegar a escada: andando contra ela, ou pulando nela
  if (!jog.escada && jog.morto < 0) for (const e of escadas) {
    const cx = e.x + e.nx * 0.4, cz = e.z + e.nz * 0.4;
    const d = Math.hypot(jog.pos.x - cx, jog.pos.z - cz);
    const contra = mag > 0.3 && dirX * -e.nx + dirZ * -e.nz > 0.7;
    if (jog.noChao && contra && d < 0.5 && Math.abs(jog.pos.y - e.y0) < 0.3) { pegarEscada(e, 'baixo'); break; }
    if (!jog.noChao && !pq.aberto && jog.semEscada <= 0 && jog.vel.y < 2 && d < 0.45 && jog.pos.y > e.y0 + 0.3 && jog.pos.y < e.y1 - 1.3) { pegarEscada(e, 'ar'); break; }
  }

  // não sai do mundo
  const lim = 1200; jog.pos.x = Math.max(-lim, Math.min(lim, jog.pos.x)); jog.pos.z = Math.max(-lim, Math.min(lim, jog.pos.z));
  curar(dt);
}

// ---------------------------------------------------------------- Nadar no lago
// Na água o corpo boia com os ombros na linha da água (movimentos da Universal Animation Library: boiando parado
// e nadando de crawl). Nadando contra a beirada, o personagem sobe por ela com o mesmo movimento do alto da escada.
function entrarNaAgua() {
  const forte = jog.vel.y < -8;
  jog.vel.y = Math.max(jog.vel.y * 0.3, -4);           // a água freia a queda (afunda só um pouco e volta)
  jog.nadando = true; jog.tNado = 0; jog.deslize = null; jog.mortal = null; jog.rolar = null; jog.rolarPouso = false; jog.agachado = false; jog.puloCorrendo = false;
  jog.noChao = true; jog.tempoFora = 0; jog.topoQueda = jog.pos.y; jog.pousoForte = -1; jog.travado = 0;
  if (pq.aberto) pq.fecharPano();
  som('quique', 0.7);
  mensagem(forte ? 'Splash! Caiu na água sem se machucar. Nade até a beirada para sair.' : 'Nadando! Nade até a beirada para sair.', 3000);
}
function fisicaNado(dt) {
  jog.tNado += dt;
  jog.mirando = !!(ent.mirarMouse || ent.mirarPad) && jog.morto < 0 && armaNaMao(); jog.correndo = false; jog.pularPedido = 0;
  if (!folegoDaMira(dt)) recuperarFolego(dt);
  jog.alturaAtual += (FIS.altura - jog.alturaAtual) * (1 - Math.exp(-12 * dt));
  let mx = ent.mx, mz = ent.mz;
  if (jog.morto >= 0) { mx = 0; mz = 0; }
  const mag = Math.min(1, Math.hypot(mx, mz));
  if (mag > 0) { const n = Math.hypot(mx, mz); mx /= n; mz /= n; }
  const sin = Math.sin(cam.yaw), cos = Math.cos(cam.yaw);
  const dirX = mx * cos + mz * sin, dirZ = -mx * sin + mz * cos;
  const rapido = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || ent.correrPad || toque.correr;
  // mirando ou atirando: para de nadar, boia em pé e tira uma mão da água para atirar
  const atirando = jog.mirando || arma.pronta;
  const vmax = atirando ? 0 : (rapido ? FIS.nadarRapido : FIS.nadar) * mag;
  const t = 1 - Math.exp(-(atirando ? 4 : 2.5) * dt);                       // na água tudo é mais lento para começar e para parar
  jog.vel.x += (dirX * vmax - jog.vel.x) * t;
  jog.vel.z += (dirZ * vmax - jog.vel.z) * t;
  // a água segura a queda e empurra o corpo de volta para a superfície
  const alvoY = lago.superficie - FIS.ombrosNaAgua;
  jog.vel.y = jog.vel.y * Math.exp(-4 * dt) + (alvoY - jog.pos.y) * 7 * dt;
  // beirada: a parede do barranco não deixa passar; nadando contra ela, sobe para fora
  const nx = jog.pos.x + jog.vel.x * dt, nz = jog.pos.z + jog.vel.z * dt;
  const frente = (x, z) => terreno(x + jog.vel.x / (Math.hypot(jog.vel.x, jog.vel.z) || 1) * FIS.raio, z + jog.vel.z / (Math.hypot(jog.vel.x, jog.vel.z) || 1) * FIS.raio);
  if (frente(nx, nz) > jog.pos.y + 0.6) {
    const o = lago.paraFora(jog.pos.x, jog.pos.z);
    if (mag > 0.3 && dirX * o.x + dirZ * o.z > 0.4 && jog.pos.y > alvoY - 0.4 && jog.morto < 0) { sairDaAgua(o); return; }
    const vn = jog.vel.x * o.x + jog.vel.z * o.z;          // só para de ir contra a parede (desliza nela)
    if (vn > 0) { jog.vel.x -= vn * o.x; jog.vel.z -= vn * o.z; }
  }
  jog.pos.x += jog.vel.x * dt; jog.pos.z += jog.vel.z * dt;
  // (só o fundo do mar segura: antes o limite era 0,1 m, acima da água do mar, e o corpo boiava em cima dela)
  jog.pos.y = Math.max(terreno(jog.pos.x, jog.pos.z) + 0.05, jog.pos.y + jog.vel.y * dt);
  jog.noChao = true; jog.tempoFora = 0; jog.topoQueda = jog.pos.y;
  if (!lago.naAgua(jog.pos.x, jog.pos.z)) jog.nadando = false; // (não acontece: a parede segura)
}
// sobe pela beirada com o movimento do alto da escada ("Ledge Climb Up"): apoia o joelho e se levanta
function sairDaAgua(o) {
  let px = jog.pos.x, pz = jog.pos.z;
  for (let k = 0; k < 40 && lago.naAgua(px, pz); k++) { px += o.x * 0.05; pz += o.z * 0.05; }
  const para = new THREE.Vector3(px + o.x * 0.55, 0, pz + o.z * 0.55);
  para.y = terreno(para.x, para.z);
  jog.nadando = false; jog.vel.set(0, 0, 0);
  // a "escada" aqui é só a beirada: (nx, nz) aponta da parede para a água, como nas escadas de mão
  jog.escada = { e: { nx: -o.x, nz: -o.z, x: px, z: pz, y0: 0, y1: para.y }, modo: 'saindo', t: 0, de: jog.pos.clone(), para, vy: 0, lago: true };
}

// ---------------------------------------------------------------- Vida e dano
// A vida cai com queda, tiro e pancada. Depois de alguns segundos sem tomar dano, ela volta sozinha.
// Se ela acabar, o personagem cai (o mesmo movimento do inimigo) e o jogo recomeça do começo.
function curar(dt) {
  if (jog.morto >= 0) return;
  if (jog.semCura > 0) { jog.semCura -= dt; return; }
  if (jog.vida < FIS.vidaMax) jog.vida = Math.min(FIS.vidaMax, jog.vida + FIS.cura * dt);
}
function tomarDano(valor, tipo, texto) {
  if (tipo === 'tiro' && jog.carro && jog.morto < 0) { carro.levarTiro(valor * 0.8); valor *= 0.5; } // o carro leva parte do tiro
  valor = Math.round(valor);
  if (valor <= 0 || estado !== 'jogando' || jog.morto >= 0) return;
  jog.vida = Math.max(0, jog.vida - valor);
  jog.semCura = FIS.esperaCura;
  if (tipo !== 'queda') jog.tDano = 0; // na queda o movimento é o da aterrissagem
  // cada tiro faz perder o equilíbrio: o corpo é empurrado para trás e recua uns passos (fora do carro e da água)
  if (tipo === 'tiro' && !jog.carro && !jog.nadando && !jog.escada) {
    jog.tDeseq = 0;
    const f = 1.6; jog.vel.x -= Math.sin(jog.angCorpo) * f; jog.vel.z -= Math.cos(jog.angCorpo) * f;
    cam.pitch += 0.03; cam.yaw += (Math.random() - 0.5) * 0.05;
  }
  som('dor');
  const el = $('dano-tela'); el.classList.remove('pisca'); void el.offsetWidth; el.classList.add('pisca');
  const nomes = { queda: 'Queda', tiro: 'Tiro', pancada: 'Pancada', explosao: 'Explosão' };
  mensagem((texto || nomes[tipo] || 'Dano') + ': −' + valor + ' de vida');
  if (jog.vida <= 0) morrer();
}
function morrer() {
  if (jog.carro) carro.estado.motorista = false; // no carro: fica sentado, solta o volante e o carro vai parando
  jog.morto = 0; jog.vida = 0; jog.escada = null; jog.nadando = false; jog.agachado = false; jog.deslize = null; jog.mortal = null; jog.rolar = null; jog.rolarPouso = false;
  if (pq.aberto) pq.fecharPano();
  if (inimigo.batalha && !soldado.batalha) placar.inimigo++;
  $('aviso-morte').hidden = false;
}
// volta tudo ao começo: o lugar, a vida, a mochila, a arma, as caixas e o inimigo (o placar continua)
function reiniciarJogo() {
  Object.assign(jog, {
    vida: FIS.vidaMax, folego: FIS.folegoMax, descanso: 0, agachado: false, alturaAtual: FIS.altura, correndo: false, mirando: false,
    noChao: true, tempoFora: 0, pularPedido: 0, escada: null, pesoEscada: 0, semEscada: 0, pousoForte: -1, travado: 0, tDano: -1, tDeseq: -1,
    semCura: 0, morto: -1, angCorpo: Math.PI, deslize: null, mortal: null, nadando: false, arremesso: null,
  });
  mao.sel = 0;
  for (const b of bolas) cena.remove(b.m); bolas.length = 0; // granadas que ainda não explodiram somem
  if (beco) jog.pos.copy(beco.inicio); else jog.pos.set(0, 0, 10); jog.vel.set(0, 0, 0); jog.topoQueda = 0;
  cam.yaw = 0; cam.pitch = -0.12;
  // (desde 29/12/2026) quem morre NÃO perde as coisas: a mochila, as armas, o que estava vestindo e o que tinha
  // pegado continuam com você; os baús abertos e as armas pegas também não voltam (senão daria para pegar de novo)
  if (pq.aberto) pq.fecharPano();
  arma.tipo = 'pistola'; arma.encher(); ent.gatilho = false;
  for (const it of interativos) if (it.tipo === 'caixa') { it.aberta = false; it.abrir = 0; it.dobra.rotation.x = 0; }
  inimigo.reiniciar(); gente.reiniciar();

  soldado.reiniciar();
  portas.reiniciar(); jog.porta = null;
  jog.pegar = null; jog.tacar = null; voando.length = 0;
  for (const g of predio.pegaveis) { if (g.onde === 'mundo') voltarAoLugar(g); g.resist = 2; } // as coisas soltas voltam para onde estavam (inteiras); as que você pegou continuam com você
  fratura.limpar();
  if (jog.carro) sairDoCarro();
  for (const c of carros) c.reiniciar(c.inicio);
  boneco.raiz.rotation.x = 0; boneco.raiz.rotation.z = 0;
  // a missão continua de onde estava (se a família estava com você, ela volta para a cela)
  arrumarMissao(missao.etapa === 'volta' ? 'aceitou' : missao.etapa, missao.luto);
  $('aviso-morte').hidden = true;
  mensagem('Você voltou para o começo, com as suas coisas.', 3500);
}
function aterrissou(altura) {
  // apertou a cambalhota caindo (ou já estava rolando): rola ao tocar o chão e toma só metade do dano
  const rolando = jog.rolarPouso || !!jog.rolar;
  jog.rolarPouso = false;
  if (altura <= FIS.quedaSemDano) { if (rolando && !jog.rolar && !jog.nadando) comecarRolamento(); return; }
  const m = altura.toFixed(1).replace('.', ',');
  if (rolando && !jog.nadando) {
    tomarDano((altura - FIS.quedaSemDano) * FIS.danoPorMetro * 0.5, 'queda', 'Caiu de ' + m + ' m e rolou: metade do dano');
    if (jog.morto < 0) comecarRolamento();
    return;
  }
  tomarDano((altura - FIS.quedaSemDano) * FIS.danoPorMetro, 'queda', 'Caiu de ' + m + ' m');
  jog.pousoForte = 0;
  jog.travado = Math.min(0.9, 0.3 + altura * 0.05);
  jog.vel.x *= 0.2; jog.vel.z *= 0.2;
}
// a cambalhota começa (ou recomeça) levando a velocidade que tiver, no mínimo a de uma corrida
function comecarRolamento() {
  jog.rolar = { t: 0.1, v0: Math.max(5, Math.hypot(jog.vel.x, jog.vel.z)) };
  jog.deslize = null; jog.agachado = false; jog.puloCorrendo = false; jog.travado = 0;
}

// ---------------------------------------------------------------- Carro
function entrarNoCarro(c = carroPerto()) {
  const doNado = !!c && c.tipo === 'barco' && jog.nadando; // no barco dá para subir nadando
  if (!c || jog.carro || jog.morto >= 0 || jog.escada || (jog.nadando && !doNado) || jog.mortal || jog.rolar || pq.aberto || !jog.noChao) return;
  carro = c; jog.carro = true; carro.estado.motorista = true; jog.nadando = false;
  carro.acertavel(false); // as suas balas passam pelo carro em que você está
  if (carro.quebrado) setTimeout(() => mensagem('Este carro está quebrado: ele só volta a funcionar quando o jogo recomeçar.', 3500), 50);
  cam.primeiraAntes = cam.primeira; cam.primeira = false; // no carro, a câmera fica de fora
  Object.assign(jog, { agachado: false, alturaAtual: FIS.altura, correndo: false, deslize: null, tCarro: 0, semOlhar: 0 });
  jog.vel.set(0, 0, 0);
  cam.yaw = carro.estado.ang + Math.PI; cam.pitch = -0.15; // câmera atrás do carro
  if (cam.pivo) cam.pivo.copy(carro.centro()).setY(carro.centro().y + 1.9);
  som('abrir', 0.5);
  if (carro.tipo === 'barco') mensagem(ehToque ? 'No barco! Acelerar anda e o círculo vira o volante. Sair: pula na água ou desce na beirada.'
    : 'No barco! W ou Acelerar anda · S dá ré · A e D viram o volante · E: sair (perto da beirada, desce nela; longe, pula na água)', 5000);
  else mensagem(ehToque ? 'No ' + carro.nome + '! Acelerar anda, o círculo vira e, puxado para trás, freia e dá ré. Atirar: atira pela janela.'
    : 'No ' + carro.nome + '! W ou Acelerar anda · S freia e dá ré · A e D viram · Espaço: freio de mão · E: sair', 5000);
}
// o carro com a porta do motorista mais perto (até 2,6 m)
function carroPerto() {
  let melhor = null, d = 2.6;
  for (const c of carros) { const dc = jog.pos.distanceTo(c.porta()) - (c.tipo === 'barco' ? 1.6 : 0); if (dc < d) { d = dc; melhor = c; } } // no barco, dá para pular da beirada
  return melhor;
}
function sairDoCarro() {
  if (!jog.carro) return;
  carro.acertavel(true);
  const r = FIS.raio;
  const livre = (p) => !pertoDoJogador().some((s) => s.dono !== carro.estado && s.max.y > p.y + FIS.degrau && s.min.y < p.y + FIS.altura &&
    p.x + r > s.min.x && p.x - r < s.max.x && p.z + r > s.min.z && p.z - r < s.max.z);
  const p = carro.lugarDeSaida(livre);
  jog.carro = false; carro.estado.motorista = false;
  if (cam.primeiraAntes) { cam.primeira = true; cam.primeiraAntes = false; }
  jog.pos.copy(p); jog.vel.set(0, 0, 0); jog.noChao = true; jog.topoQueda = p.y;
  boneco.raiz.rotation.x = 0; boneco.raiz.rotation.z = 0;
  ent.acelerar = false;
  som('abrir', 0.4);
}
function fisicaCarro(dt) {
  jog.tCarro += dt;
  jog.mirando = !!(ent.mirarMouse || ent.mirarPad) && jog.morto < 0 && armaNaMao();
  if (!folegoDaMira(dt)) recuperarFolego(dt);
  // frente: W, o círculo para a frente ou o botão Acelerar; para trás: freia e depois dá ré
  const acel = ent.acelerar ? 1 : -ent.mz;
  const freioMao = teclas.has('Space') || !!ent.freioPad;
  const r = carro.atualizar(dt, { acel, virar: -ent.mx, freioMao });
  if (r.batida) jog.tranco = { t: 0, forca: Math.min(1, r.batida / 14) };
  if (r.queda > 1) jog.tranco = { t: 0, forca: Math.min(1, r.queda / 6) };
  if (jog.tranco) { jog.tranco.t += dt; if (jog.tranco.t > 0.6) jog.tranco = null; }
  if (r.batida > 9) tomarDano((r.batida - 9) * 3 + 4, 'pancada', 'Bateu o carro');
  if (r.queda > 4) tomarDano((r.queda - 4) * 5, 'queda', 'O carro caiu de ' + r.queda.toFixed(1).replace('.', ',') + ' m');
  if (!jog.carro) return; // morreu na batida
  jog.pos.copy(carro.assento()); jog.vel.set(0, 0, 0);
  jog.noChao = true; jog.topoQueda = jog.pos.y; jog.correndo = false;
  jog.angCorpo = carro.estado.ang;
  // sem mexer na câmera, ela volta sozinha para trás do carro
  if (cam.yawVisto !== undefined && Math.abs(cam.yaw - cam.yawVisto) > 1e-5) jog.semOlhar = 0; else jog.semOlhar += dt;
  if (jog.semOlhar > 1.2 && Math.abs(carro.velocidade) > 2 && !jog.mirando) {
    let d = carro.estado.ang + Math.PI - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    const k = 1 - Math.exp(-2.5 * dt);
    cam.yaw += d * k; cam.pitch += (-0.15 - cam.pitch) * k;
  }
  cam.yawVisto = cam.yaw;
}

// ---------------------------------------------------------------- Escadas de mão
const PERTO_ESCADA = 0.4;    // distância do corpo até a escada
const PES_NO_TOPO = 1.3;     // com os pés a esta distância da beirada, sobe para o andar de cima
// sair da escada no alto com o movimento "Ledge Climb Up": começa já puxando o corpo (pula o pendurado),
// vai um pouco mais rápido que o original e termina em pé; o corpo vai para a frente quando o joelho sobe
const SAIR = { inicio: 0.55, fim: 3.0, rapidez: 1.25, frente: [0.75, 1.8] };
function pegarEscada(e, de) {
  if (jog.escada || estado !== 'jogando') return;
  const C = new THREE.Vector3(e.x + e.nx * PERTO_ESCADA, 0, e.z + e.nz * PERTO_ESCADA);
  const y = de === 'cima' ? e.y1 - PES_NO_TOPO : Math.max(e.y0, Math.min(jog.pos.y, e.y1 - PES_NO_TOPO));
  jog.escada = { e, modo: de === 'cima' ? 'descendo' : 'entrando', t: 0, de: jog.pos.clone(), para: C.setY(y), vy: 0 };
  jog.nadando = false; // (da água, pela escada do navio)
  jog.vel.set(0, 0, 0); jog.agachado = false; jog.pularPedido = 0;
}
function fisicaEscada(dt) {
  const E = jog.escada, e = E.e;
  E.t += dt;
  jog.noChao = true; jog.tempoFora = 0; jog.vel.set(0, 0, 0); jog.topoQueda = jog.pos.y;
  jog.correndo = false; jog.mirando = false;
  jog.alturaAtual += (FIS.altura - jog.alturaAtual) * (1 - Math.exp(-12 * dt));
  const liso = (k) => k * k * (3 - 2 * k);
  if (E.modo === 'entrando' || E.modo === 'descendo') {
    // vai até a escada (de cima: anda até a beirada e desce para os degraus)
    const dur = E.modo === 'entrando' ? 0.25 : 0.7, k = Math.min(1, E.t / dur);
    const kh = liso(Math.min(1, k * 1.6)), kv = liso(Math.max(0, (k - 0.2) / 0.8));
    jog.pos.set(E.de.x + (E.para.x - E.de.x) * kh, E.de.y + (E.para.y - E.de.y) * (E.modo === 'entrando' ? kh : kv), E.de.z + (E.para.z - E.de.z) * kh);
    if (k >= 1) { E.modo = 'subindo'; E.t = 0; }
    return;
  }
  if (E.modo === 'saindo' && modelo && modelo.avanco('EscadaSair', SAIR.inicio)) {
    // chegou no alto: sobe para o andar, apoia o joelho e se levanta, seguindo o movimento gravado
    const t = SAIR.inicio + E.t * SAIR.rapidez;
    const s0 = modelo.avanco('EscadaSair', SAIR.inicio).sobe, r = modelo.avanco('EscadaSair', t);
    const ky = Math.max(0, Math.min(1, (r.sobe - s0) / (1 - s0)));
    const kh = liso(Math.max(0, Math.min(1, (t - SAIR.frente[0]) / (SAIR.frente[1] - SAIR.frente[0]))));
    jog.pos.set(E.de.x + (E.para.x - E.de.x) * kh, E.de.y + (E.para.y - E.de.y) * ky, E.de.z + (E.para.z - E.de.z) * kh);
    const entra = Math.min(1, E.t / 0.15), sai = 1 - Math.max(0, Math.min(1, (t - (SAIR.fim - 0.35)) / 0.35));
    E.clip = { t, peso: entra * sai };
    if (t >= SAIR.fim) { jog.pos.copy(E.para); jog.escada = null; }
    return;
  }
  if (E.modo === 'saindo') {
    // (sem o personagem 3D) chegou no alto: o corpo sobe primeiro e depois anda para cima do andar
    const k = Math.min(1, E.t / 0.7), ky = 1 - (1 - Math.min(1, k / 0.6)) ** 2, kh = liso(Math.max(0, (k - 0.3) / 0.7));
    jog.pos.set(E.de.x + (E.para.x - E.de.x) * kh, E.de.y + (E.para.y - E.de.y) * ky, E.de.z + (E.para.z - E.de.z) * kh);
    if (k >= 1) { jog.pos.copy(E.para); jog.escada = null; }
    return;
  }
  // na escada: para cima / para baixo; pular solta para trás
  jog.pularPedido -= dt;
  if (jog.pularPedido > 0) {
    jog.pularPedido = 0; jog.escada = null; jog.semEscada = 0.5;
    jog.vel.set(e.nx * 3.5, 4.5, e.nz * 3.5); jog.noChao = false; jog.tempoFora = 1;
    som('pulo'); return;
  }
  const rapido = teclas.has('ShiftLeft') || teclas.has('ShiftRight') || ent.correrPad || toque.correr;
  const vy = -ent.mz * (rapido ? FIS.subirEscadaRapido : FIS.subirEscada);
  E.vy = vy;
  jog.pos.y += vy * dt;
  if (vy < 0 && jog.pos.y <= e.y0) { jog.pos.y = e.y0; jog.escada = null; return; } // chegou embaixo: solta
  if (vy > 0 && jog.pos.y >= e.y1 - PES_NO_TOPO) {
    jog.pos.y = e.y1 - PES_NO_TOPO;
    E.modo = 'saindo'; E.t = 0; E.de = jog.pos.clone();
    E.para = new THREE.Vector3(e.x - e.nx * 0.55, e.y1, e.z - e.nz * 0.55);
  }
}

// as coisas que dá para pegar são empurradas quando você anda contra elas (e não atravessa mais);
// se do outro lado tiver uma parede ou um móvel, elas não andam e você para nelas
function cabeSemBater(b, mx, mz) {
  for (const s of pertoDoJogador()) {
    if (s.max.y <= b.min.y + 0.05 || s.min.y >= b.max.y - 0.02) continue; // o chão embaixo e o que está acima
    if (b.max.x + mx > s.min.x && b.min.x + mx < s.max.x && b.max.z + mz > s.min.z && b.min.z + mz < s.max.z) return false;
  }
  return true;
}
function empurrarPegaveis() {
  if (jog.carro || jog.morto >= 0) return;
  const r = FIS.raio, p = jog.pos;
  for (const g of predio.pegaveis) {
    const b = g.caixa;
    if (g.onde !== 'mundo' || !b) continue;
    if (b.max.y <= p.y + 0.04 || b.min.y >= p.y + jog.alturaAtual) continue;
    let dx = Math.max(b.min.x, Math.min(p.x, b.max.x)) - p.x, dz = Math.max(b.min.z, Math.min(p.z, b.max.z)) - p.z;
    let d = Math.hypot(dx, dz), emp;
    if (d >= r) continue;
    if (d < 1e-4) { dx = (b.min.x + b.max.x) / 2 - p.x; dz = (b.min.z + b.max.z) / 2 - p.z; d = Math.hypot(dx, dz) || 1; emp = r; } // por dentro: sai para o lado do meio
    else emp = r - d;
    const ux = dx / d, uz = dz / d, mx = ux * emp, mz = uz * emp;
    const vn = jog.vel.x * ux + jog.vel.z * uz;
    if (cabeSemBater(b, mx, mz)) {
      g.obj.position.x += mx; g.obj.position.z += mz;
      b.min.x += mx; b.max.x += mx; b.min.z += mz; b.max.z += mz; g.centro.x += mx; g.centro.z += mz;
      if (vn > 0) { jog.vel.x -= vn * 0.35 * ux; jog.vel.z -= vn * 0.35 * uz; } // empurrar pesa um pouco
    } else {
      p.x -= mx; p.z -= mz; // encostou numa parede: a coisa não anda e você para nela
      if (vn > 0) { jog.vel.x -= vn * ux; jog.vel.z -= vn * uz; }
    }
  }
}
// as caixas de batida perto do jogador (são milhares no mundo; o jogador só confere as de até 14 m).
// A lista é refeita quando ele anda 4 m, a cada 0,2 s (as portas e os carros mexem) ou quando a lista muda.
let pertoLista = [], pertoX = 1e9, pertoZ = 1e9, pertoT = 0, pertoN = -1;
function pertoDoJogador() {
  const p = jog.pos, agora = performance.now();
  if (Math.hypot(p.x - pertoX, p.z - pertoZ) > 4 || agora - pertoT > 200 || solidos.length !== pertoN) {
    pertoX = p.x; pertoZ = p.z; pertoT = agora; pertoN = solidos.length;
    pertoLista = solidos.filter((s) => s.max.x > p.x - 14 && s.min.x < p.x + 14 && s.max.z > p.z - 14 && s.min.z < p.z + 14);
  }
  return pertoLista;
}
function colisaoLateral() {
  const r = FIS.raio, p = jog.pos;
  for (const s of pertoDoJogador()) {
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
      if (vn < -FIS.pancadaVel) tomarDano((-vn - FIS.pancadaVel) * 6 + 5, 'pancada', 'Bateu na parede');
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
  let chaoY = 0, tetoY = Infinity, macio = false;
  const th = terreno(p.x, p.z);                       // chão da colina, do escorregador e do barranco do lago
  if (th <= p.y + FIS.degrau + 0.01) chaoY = th;
  for (const s of pertoDoJogador()) {
    if (!sobrepoeXZ(p, s, r)) continue;
    if (s.max.y <= p.y + FIS.degrau + 0.01 && s.max.y > chaoY) { chaoY = s.max.y; macio = !!s.macio; }
    else if (s.min.y >= p.y + 0.1 && s.min.y < tetoY) tetoY = s.min.y;
  }
  // bateu a cabeça
  if (p.y + jog.alturaAtual > tetoY && jog.vel.y > 0) { p.y = tetoY - jog.alturaAtual; jog.vel.y = 0; }
  const estavaNoChao = jog.noChao;
  if (p.y <= chaoY && macio && jog.vel.y < -3) {
    // colchão: quica e não machuca
    const altura = jog.topoQueda - chaoY;
    p.y = chaoY; jog.vel.y *= -0.45; jog.noChao = false; jog.topoQueda = chaoY;
    if (altura > 2) mensagem('Colchão! Caiu de ' + altura.toFixed(1).replace('.', ',') + ' m sem se machucar.');
    som('quique', 1);
  } else if (p.y <= chaoY) {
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
  const fovAlvo = (cam.primeira ? 75 : 70) - cam.zoom * (cam.primeira ? 25 : 18) + (jog.correndo ? 9 : 0); // (correndo, o campo de visão abre)
  camera.fov += (fovAlvo - camera.fov) * (1 - Math.exp(-8 * dt)); camera.updateProjectionMatrix();

  // no carro: a câmera fica mais longe e acompanha o carro
  const noCarro = jog.carro, centro = noCarro ? carro.centro() : jog.pos;
  const olhoY = noCarro ? centro.y + 2.1 : jog.pos.y + jog.alturaAtual - 0.15;
  const frente = new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
  if (cam.primeira) {
    // balanço da cabeça ao andar
    const v = Math.hypot(jog.vel.x, jog.vel.z);
    const bal = jog.noChao ? Math.sin(jog.passo * 2) * 0.04 * Math.min(1, v / 4) : 0;
    if (noCarro) {
      // primeira pessoa no carro: nos olhos do motorista
      const cab = modelo ? modelo.ossos.cabeca.getWorldPosition(new THREE.Vector3()) : jog.pos.clone().setY(jog.pos.y + 1.25);
      const a = carro.estado.ang; // os olhos ficam um pouco atrás e acima do osso da cabeça
      camera.position.set(cab.x - Math.sin(a) * 0.06, cab.y + 0.14, cab.z - Math.cos(a) * 0.06);
    } else camera.position.set(jog.pos.x - Math.sin(cam.yaw) * 0.12, olhoY + bal, jog.pos.z - Math.cos(cam.yaw) * 0.12);
    camera.lookAt(camera.position.clone().add(frente));
    boneco.raiz.visible = false;
  } else {
    boneco.raiz.visible = true;
    // câmera atrás do ombro direito; ao mirar chega mais perto
    // a câmera segue o personagem com um leve atraso (mais suave, principalmente no pulo)
    if (!cam.pivo) cam.pivo = new THREE.Vector3(centro.x, olhoY - 0.05, centro.z);
    const kh = 1 - Math.exp(-16 * dt), kv = 1 - Math.exp(-(7 + Math.max(0, -jog.vel.y) * 2) * dt); // caindo rápido, acompanha mais rápido
    const kc = noCarro ? 1 - Math.exp(-25 * dt) : kh;
    cam.pivo.x += (centro.x - cam.pivo.x) * kc; cam.pivo.z += (centro.z - cam.pivo.z) * kc;
    cam.pivo.y += (olhoY - 0.05 - cam.pivo.y) * kv;
    const pivo = cam.pivo.clone();
    const direita = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
    const ombro = noCarro ? cam.zoom * 0.6 : 0.55 + cam.zoom * 0.1;
    const dist = noCarro ? 6.4 - cam.zoom * 2.4 : cam.dist - cam.zoom * 1.9;
    const base = pivo.clone().addScaledVector(direita, ombro);
    let alvo = base.clone().addScaledVector(frente, -dist);
    // não deixa a câmera entrar nas paredes
    const dir = alvo.clone().sub(pivo); const len = dir.length(); dir.normalize();
    raycaster.set(pivo, dir); raycaster.far = len + 0.2;
    // as paredes das casas (os blocos juntados) são conferidas pelas caixas de batida perto, que é bem mais rápido
    // que olhar cada triângulo (desde 28/12/2026: travava)
    // as outras paredes: só as que estão perto (a lista é refeita quando o jogador anda 6 m)
    if (!malhasCamera || malhasSolidas.length !== malhasCamera.n || Math.hypot(pivo.x - malhasCamera.x, pivo.z - malhasCamera.z) > 6) {
      const esf = new THREE.Sphere();
      malhasCamera = { n: malhasSolidas.length, x: pivo.x, z: pivo.z, lista: malhasSolidas.filter((m) => {
        if (m.userData.bloco || m.isInstancedMesh) return false; // as coisas espalhadas têm caixa de batida
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        esf.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld);
        return esf.center.distanceTo(pivo) < esf.radius + 12;
      }) };
    }
    const hit = raycaster.intersectObjects(malhasCamera.lista, false)[0];
    let dHit = hit ? hit.distance : Infinity;
    // (30/12/2026: a câmera ainda via através das paredes) a lente da câmera tem largura: além do raio do meio,
    // 4 raios saem dos cantos da lente (0,3 m para os lados e para cima e para baixo) e vale o que bater primeiro.
    // Os raios são contra as caixas de batida (rápido); e a câmera fica 0,35 m antes da parede, não 0,25
    const up0 = new THREE.Vector3(0, 1, 0), lado0 = new THREE.Vector3().crossVectors(dir, up0).normalize();
    for (const [a1, b1] of [[0, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
      let o = pivo.clone().addScaledVector(lado0, a1).addScaledVector(up0, b1);
      // (o canto da lente começa dentro de uma coluna ou parede encostada: o raio sai do meio, para não ignorar ela)
      if (caixasPerto.some((c) => o.x > c.min.x && o.x < c.max.x && o.y > c.min.y && o.y < c.max.y && o.z > c.min.z && o.z < c.max.z)) o = pivo;
      const t = raioNasCaixas(o, dir, len + 0.4);
      if (t < dHit) dHit = t;
    }
    if (hit) for (const [a1, b1] of [[0.3, 0], [-0.3, 0]]) { // (as paredes desenhadas, só dos lados, para não pesar)
      raycaster.set(pivo.clone().addScaledVector(lado0, a1).addScaledVector(up0, b1), dir);
      const h2 = raycaster.intersectObjects(malhasCamera.lista, false)[0]; if (h2 && h2.distance < dHit) dHit = h2.distance;
    }
    if (dHit < Infinity) alvo = pivo.clone().addScaledVector(dir, Math.max(0.3, dHit - 0.35));
    // nunca dentro do chão (das colinas e das montanhas): uns pontos no caminho do pivô até a câmera
    for (let k = 1; k <= 4; k++) { const q = pivo.clone().lerp(alvo, k / 4), ch = terreno(q.x, q.z) + 0.3; if (q.y < ch) { alvo.y += ch - q.y; } }
    if (alvo.y < terreno(alvo.x, alvo.z) + 0.3) alvo.y = terreno(alvo.x, alvo.z) + 0.3;
    if (lago.naAgua(alvo.x, alvo.z) && alvo.y < lago.superficie + 0.35) alvo.y = lago.superficie + 0.35; // nunca embaixo da água
    // dentro do porão de um navio: a câmera fica entre o chão e o teto, e nunca sai do porão (pelo casco)
    const chaoP = praiaGuerra.chaoDentro(jog.pos.x, jog.pos.z, jog.pos.y + 0.5);
    if (chaoP !== null) {
      const tetoP = chaoP + 4.6;
      // (fora do porão, no casco: a câmera vem para perto do jogador até ficar dentro do porão)
      for (let k = 0; k < 10 && praiaGuerra.chaoDentro(alvo.x, alvo.z, jog.pos.y + 0.5) === null; k++) alvo.lerp(pivo, 0.25);
      if (praiaGuerra.chaoDentro(alvo.x, alvo.z, jog.pos.y + 0.5) === null) alvo.copy(pivo);
      alvo.y = Math.max(chaoP + 0.35, Math.min(tetoP - 0.35, alvo.y));
    }
    camera.position.copy(alvo);
    camera.lookAt(alvo.clone().add(frente));
  }
  movimentoDeCinema(dt);
  // sol segue o jogador (sombras sempre por perto)
  gfx.seguir(jog.pos);
}
// ---- a câmera de cinema (01/01/2027, "estilo Modern Warfare"): por cima da câmera de sempre, o balanço da
// cabeça ao andar e correr, a inclinação ao virar depressa, o tranco dos tiros e o tremor das explosões perto
function movimentoDeCinema(dt) {
  if (cam.yawAntes == null) cam.yawAntes = cam.yaw;
  let dy = cam.yaw - cam.yawAntes; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); cam.yawAntes = cam.yaw;
  const giro = dt > 0 ? dy / dt : 0;                                   // quão depressa está virando
  cam.inclina = (cam.inclina || 0) + (Math.max(-0.05, Math.min(0.05, -giro * 0.012)) - (cam.inclina || 0)) * (1 - Math.exp(-6 * dt));
  const v = Math.hypot(jog.vel.x, jog.vel.z), anda = jog.noChao && !jog.carro && !jog.nadando ? Math.min(1, v / 6) : 0;
  cam.bobForca = (cam.bobForca || 0) + (anda - (cam.bobForca || 0)) * (1 - Math.exp(-8 * dt));
  const fase = jog.passo || 0, k = cam.bobForca * (jog.correndo ? 1.5 : 1) * (jog.mirando ? 0.25 : 1);
  const lado = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
  camera.position.addScaledVector(lado, Math.sin(fase) * 0.028 * k);
  camera.position.y += Math.abs(Math.cos(fase)) * 0.035 * k - 0.017 * k;
  // o tremor das explosões: some aos poucos
  cam.tremor = Math.max(0, (cam.tremor || 0) - dt * 1.6);
  const tr = cam.tremor * cam.tremor, t = performance.now() / 1000;
  camera.rotateX((Math.sin(t * 61) + Math.sin(t * 37)) * 0.012 * tr);
  camera.rotateY((Math.sin(t * 53) + Math.cos(t * 29)) * 0.012 * tr);
  // o tranco do tiro: a câmera dá um pulinho para trás e volta
  cam.tranco = Math.max(0, (cam.tranco || 0) - dt * 9);
  camera.rotateX(cam.tranco * 0.012);
  camera.rotateZ(cam.inclina + Math.sin(fase * 0.5) * 0.004 * k + (Math.sin(t * 47) * 0.02 * tr));
}
// o arco vermelho virado para quem atirou (some em 1,5 s); 3 arcos, para tiros de lados diferentes
let proxArco = 0;
function mostrarDirecaoDoDano(de) {
  const a = Math.atan2(de.x - jog.pos.x, de.z - jog.pos.z);              // a direção de quem atirou
  const rel = -(a - Math.atan2(-Math.sin(cam.yaw), -Math.cos(cam.yaw)));  // em relação para onde você olha
  const el = document.querySelectorAll('#dano-direcao i')[proxArco++ % 3];
  el.style.transform = `rotate(${rel}rad)`; el.style.transition = 'none'; el.style.opacity = '1';
  void el.offsetWidth; el.style.transition = 'opacity 1.5s ease-in'; el.style.opacity = '0';
}
function tremerCamera(p) {
  const d = jog.pos.distanceTo(p);
  cam.tremor = Math.max(cam.tremor || 0, Math.max(0, 1 - d / 45) * 1.3);
}

// ---------------------------------------------------------------- Animação do boneco
// ponto lá na frente para onde a mira (centro da tela) aponta; braços e arma apontam para ele
// raio contra as caixas de batida perto (a lista é refeita quando o jogador anda 6 m)
let malhasCamera = null, caixasPerto = [], caixasX = 1e9, caixasZ = 1e9;
function raioNasCaixas(o, d, far) {
  if (Math.hypot(o.x - caixasX, o.z - caixasZ) > 6) {
    caixasX = o.x; caixasZ = o.z;
    caixasPerto = solidos.filter((s) => s.max.x > o.x - 16 && s.min.x < o.x + 16 && s.max.z > o.z - 16 && s.min.z < o.z + 16 && (s.max.y - s.min.y > 0.5 || s.teto)); // (o teto do porão e as coisas baixas também seguram a câmera)
  }
  let melhor = Infinity;
  for (const s of caixasPerto) {
    let t0 = 0, t1 = far, ok = true;
    for (const e of ['x', 'y', 'z']) {
      if (Math.abs(d[e]) < 1e-9) { if (o[e] < s.min[e] || o[e] > s.max[e]) { ok = false; break; } continue; }
      let a = (s.min[e] - o[e]) / d[e], b = (s.max[e] - o[e]) / d[e];
      if (a > b) { const t = a; a = b; b = t; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = false; break; }
    }
    if (ok && t0 > 0.05 && t0 < melhor) melhor = t0; // a caixa em que o pivô já está dentro não conta
  }
  return melhor;
}
function pontoDaMira() {
  const f = new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
  const olho = cam.pivo ? cam.pivo.clone() : jog.pos.clone().setY(jog.pos.y + 1.6);
  return olho.addScaledVector(f, 40);
}

// os movimentos de deslizar e do mortal, com o instante e o peso de cada um
function especiais() {
  const r = [], D = jog.deslize, M = jog.mortal;
  if (jog.carro) r.push({ nome: 'Dirigir', t: jog.tCarro, repetir: true, peso: 1 }); // sentado, com as mãos no volante
  if (jog.pesoNado > 0.001) {
    r.push({ nome: 'NadarParado', t: jog.tNado, repetir: true, peso: jog.pesoNado * (1 - jog.mixNado) });
    r.push({ nome: 'Nadar', t: jog.faseNado, repetir: true, peso: jog.pesoNado * jog.mixNado });
  }
  if (D) {
    const ent = Math.min(1, D.t / 0.08);
    if (D.sai < 0) {
      const tc = 0.15 + D.t * 1.6, mix = Math.max(0, Math.min(1, (tc - 0.6) / 0.2)); // cai de joelhos e passa a deslizar
      r.push({ nome: 'DeslizarComeco', t: tc, peso: ent * (1 - mix) }, { nome: 'Deslizar', t: D.t, repetir: true, peso: ent * mix });
    } else {
      // levantando (no chão, ou no ar depois de escorregar da beirada: aí a queda toma o lugar)
      const w = (D.caiu ? 1 - Math.min(1, D.sai / 0.45) : 1 - Math.max(0, (D.sai - 0.3) / 0.2)) * ent;
      r.push({ nome: 'DeslizarFim', t: D.sai * (D.caiu ? 1.1 : 1), peso: w });
    }
  }
  if (M) {
    let w = 1;
    if (M.fase === 'prep') w = Math.min(1, (M.t - MORTAL.prep) / 0.08 + 0.3);
    if (M.fase === 'solta') w = 1 - M.solta / 0.2;
    if (M.fase === 'volta') w = 1 - Math.max(0, (M.t - (MORTAL.volta - 0.3)) / 0.3);
    r.push({ nome: 'Mortal', t: M.t, peso: Math.max(0, w) });
  }
  const Rl = jog.rolar;
  if (Rl) r.push({ nome: 'Rolar', t: Rl.t, peso: Math.min(1, Rl.t / 0.08) * Math.max(0, Math.min(1, (ROLAR.fim - Rl.t) / 0.3)) });
  const J = jog.arremesso;
  if (J) r.push({ nome: 'JogarBola', t: J.t, peso: Math.min(1, J.t / 0.12) * Math.max(0, Math.min(1, (ARREMESSO.fim - J.t) / 0.3)) });
  const Ab = jog.abertura; // a abertura: deitado no chão, depois se levanta
  if (Ab) r.push({ nome: 'Levantar', t: Math.max(0, Ab.t - ABERTURA.levanta) * ABERTURA.rapidez, peso: Math.max(0, Math.min(1, (ABERTURA.levanta + 1.53 / ABERTURA.rapidez + 0.35 - Ab.t) / 0.35)) });
  const Pg = jog.pegar;
  if (Pg) r.push({ nome: 'Pegar', t: Pg.t * PEGAR.rapidez, peso: Math.min(1, Pg.t / 0.15) * Math.max(0, Math.min(1, (Pg.total - Pg.t) / 0.3)) });
  const P = jog.porta;
  if (P) r.push({ nome: P.clip, t: P.t * P.rapidez, peso: Math.min(1, P.t / 0.15) * Math.max(0, Math.min(1, (P.total - P.t) / 0.3)) });
  const pt = window.__ermo && window.__ermo.poseTeste; // só para testes: um movimento parado num instante
  if (pt) r.push(pt);
  return r;
}
function animarBoneco(dt) {
  const b = boneco, v = Math.hypot(jog.vel.x, jog.vel.z);
  b.raiz.position.copy(jog.pos);
  // Com a arma na mão, o corpo fica de frente para onde a câmera olha (anda de lado e de costas, sem virar).
  // Correndo, vira para onde corre. Sem o modelo 3D, vira para onde anda.
  let alvo = b.raiz.rotation.y;
  // na escada: de frente para ela
  const ne = jog.escada && jog.escada.e;
  jog.pesoEscada += ((jog.escada && jog.escada.modo !== 'saindo' ? 1 : 0) - jog.pesoEscada) * (1 - Math.exp(-(jog.escada ? 9 : 6) * dt));
  const deFrente = jog.mirando || cam.primeira || arma.pronta || (modelo && !(jog.correndo && v > 2.5));
  if (jog.carro) alvo = carro.estado.ang;
  else if (ne) alvo = Math.atan2(-ne.nx, -ne.nz);
  else if (jog.porta) alvo = jog.porta.ang;                                       // de frente para a porta
  else if (jog.pegar) alvo = jog.pegar.ang;                                       // de frente para a coisa que vai pegar
  else if (jog.mortal || jog.rolar) alvo = jog.angCorpo;                                       // no mortal, não vira
  else if (jog.nadando) { if (jog.mirando || arma.pronta) alvo = cam.yaw + Math.PI; else if (v > 0.3) alvo = Math.atan2(jog.vel.x, jog.vel.z); } // nada para onde vai; atirando, de frente para a mira
  else if (jog.deslize && jog.deslize.sai < 0 && v > 0.5) alvo = Math.atan2(jog.vel.x, jog.vel.z); // desliza de frente
  else if (deFrente) alvo = cam.yaw + Math.PI;
  else if (v > 0.3) alvo = Math.atan2(jog.vel.x, jog.vel.z);
  let d = alvo - jog.angCorpo; d = Math.atan2(Math.sin(d), Math.cos(d));
  const giro = jog.carro ? d : d * (1 - Math.exp(-8 * dt)); // no carro, o corpo vira junto com ele
  jog.angCorpo += giro;
  jog.giro = dt > 0 ? giro / dt : 0;
  b.raiz.rotation.y = jog.angCorpo;
  // nadando: boiando em pé (parado) ou deitado de crawl (andando); deitado, o corpo sobe até as costas ficarem na água
  jog.pesoNado += ((jog.nadando ? 1 : 0) - jog.pesoNado) * (1 - Math.exp(-(jog.nadando ? 8 : 12) * dt));
  jog.mixNado += ((jog.nadando && v > 0.5 ? 1 : 0) - jog.mixNado) * (1 - Math.exp(-4 * dt));
  if (jog.nadando) jog.faseNado += dt * Math.max(0.6, Math.min(1.5, v / FIS.nadar));
  // atirando na água: bate mais as pernas e sobe um pouco, para a mão com a arma sair da água
  jog.tiroAgua = (jog.tiroAgua || 0) + ((jog.nadando && (jog.mirando || arma.pronta) ? 1 : 0) - (jog.tiroAgua || 0)) * (1 - Math.exp(-6 * dt));
  b.raiz.position.y += 0.2 * jog.mixNado * jog.pesoNado + 0.18 * jog.tiroAgua;
  if (jog.carro) {
    b.raiz.rotation.x = carro.grupo.rotation.x; b.raiz.rotation.z = carro.grupo.rotation.z;
    // atirando para o lado do motorista: o corpo inclina para a janela e o braço sai por ela
    const esq = new THREE.Vector3(Math.cos(jog.angCorpo), 0, -Math.sin(jog.angCorpo));
    const mira = pontoDaMira().sub(jog.pos).setY(0).normalize();
    const lado = mira.dot(esq), mirandoArma = jog.mirando || arma.pronta;
    if (carro.motoristaNoMeio) {
      // carro esportivo (motorista no meio): mirando para um lado, o vidro desce, o corpo vai para aquela janela
      // e o braço do mesmo lado estica para fora (esquerda: mão esquerda com a arma; direita: mão direita)
      if (mirandoArma && Math.abs(lado) > 0.25) { jog.ladoJanela = Math.sign(lado); carro.abrirJanelas(); }
      else if (!mirandoArma || Math.abs(lado) < 0.1) jog.ladoJanela = 0;
      const alvoJanela = jog.ladoJanela ? Math.min(1, Math.abs(lado) * 1.6) : 0;
      jog.janela = (jog.janela || 0) + (alvoJanela - (jog.janela || 0)) * (1 - Math.exp(-7 * dt));
      jog.ladoSuave = (jog.ladoSuave || 0) + ((jog.ladoJanela || 0) - (jog.ladoSuave || 0)) * (1 - Math.exp(-7 * dt));
      // o corpo só chega um pouco para o lado, sem subir: o teto desse carro é baixo e a cabeça passava por ele.
      // Quem sai pela janela é só o braço com a arma.
      b.raiz.position.addScaledVector(esq, 0.3 * jog.janela * jog.ladoSuave);
      b.raiz.rotation.z += 0.05 * jog.janela * jog.ladoSuave; // inclina um pouco o tronco para a janela
    } else {
      jog.ladoJanela = 0;
      const alvoJanela = mirandoArma ? Math.max(0, lado) : 0;
      jog.janela = (jog.janela || 0) + (alvoJanela - (jog.janela || 0)) * (1 - Math.exp(-8 * dt));
      b.raiz.position.addScaledVector(esq, 0.2 * jog.janela);
    }
  } else { jog.janela = 0; jog.ladoJanela = 0; }

  if (modelo) {
    const arr = b.bracoD.userData.arremesso || 0;
    if (arr > 0) b.bracoD.userData.arremesso = arr - dt;
    const pe = jog.pesoEscada;
    modelo.atualizar(dt, {
      vel: jog.carro ? 0 : v, angMov: Math.atan2(jog.vel.x, jog.vel.z) - jog.angCorpo, noChao: jog.noChao, correndo: jog.correndo, mirando: jog.mirando, dt,
      segurarArma: (jog.mirando || arma.pronta) && armaNaMao() && !jog.escada && !jog.mortal && !jog.rolar && jog.morto < 0 ? 1 : 0, alvoMira: pontoDaMira(), morte: jog.carro ? -1 : jog.morto, morteCarro: jog.carro ? jog.morto : -1,
      especiais: especiais(), puloCorrendo: !!jog.puloCorrendo,
      maoEAlvo: jog.carro && jog.morto < 0 ? (armaEsquerda() ? carro.pegaVolanteDireita() : carro.pegaVolante()) : null,
      maoLeme: null,
      carregar: carregandoGrande(),
      armaEsquerda: armaEsquerda(), maoFora: jog.carro && carro.motoristaNoMeio && jog.ladoJanela ? maoForaDaJanela() : null,
      umaMao: pq.aberto || jog.carro || jog.nadando, coice: arma.estado.coice, // no paraquedas e no carro, atira com uma mão só (a outra segura a corda ou o volante)
      saindo: jog.escada && jog.escada.modo === 'saindo' && jog.escada.clip ? jog.escada.clip : null,
      agachado: (FIS.altura - jog.alturaAtual) / (FIS.altura - FIS.alturaAgachado),
      olharCima: jog.carro || jog.nadando ? 0 : cam.pitch * (1 - pe), arremesso: Math.max(0, arr), giro: jog.escada || jog.carro ? 0 : jog.giro,
      escada: { peso: pe, vel: jog.escada ? jog.escada.vy : 0 },
      caindo: !jog.carro && !jog.escada && !pq.aberto && (jog.vel.y < -8 || jog.topoQueda - jog.pos.y > FIS.quedaSemDano),
      planar: equip.costas === 'Paraquedas' && !jog.carro, paraquedas: pq.aberto ? 1 : 0,
      // no carro, os movimentos de levar dano e de aterrissar (feitos para quem está em pé) tirariam o corpo do banco:
      // no lugar deles, só um tranco do tronco e da cabeça
      pousoForte: jog.carro ? -1 : jog.pousoForte, dano: jog.carro ? -1 : jog.tDano, desequilibrio: jog.carro ? -1 : jog.tDeseq,
      trancoCarro: jog.carro && jog.tranco ? jog.tranco : null,
    });
    return;
  }

  jog.passo += v * dt * (jog.correndo ? 1.5 : 2.2);
  const amp = Math.min(1, v / 4) * (jog.correndo ? 0.95 : 0.6);
  const s = Math.sin(jog.passo * 2), c = Math.cos(jog.passo * 2);
  if (jog.noChao) {
    b.pernaE.rotation.x = s * amp; b.pernaD.rotation.x = -s * amp;
    // joelho dobra quando a perna volta para trás e levanta
    b.joelhoE.rotation.x = Math.max(0, -c) * amp * 1.4 + Math.max(0, s) * amp * 0.3;
    b.joelhoD.rotation.x = Math.max(0, c) * amp * 1.4 + Math.max(0, -s) * amp * 0.3;
    b.bracoE.rotation.x = -s * amp * 0.8; b.bracoD.rotation.x = s * amp * 0.8;
    b.cotoveloE.rotation.x = -0.25 - amp * 0.6; b.cotoveloD.rotation.x = -0.25 - amp * 0.6;
    b.corpo.position.x = 0;
  } else {
    b.pernaE.rotation.x = -0.6; b.joelhoE.rotation.x = 1.1; b.pernaD.rotation.x = 0.25; b.joelhoD.rotation.x = 0.5;
    b.bracoE.rotation.x = -0.7; b.bracoD.rotation.x = -0.7; b.cotoveloE.rotation.x = -0.6; b.cotoveloD.rotation.x = -0.6;
  }
  b.bracoE.rotation.z = -0.08; b.bracoD.rotation.z = 0.08; // braços um pouco abertos
  // arremesso / mira
  const arr = b.bracoD.userData.arremesso || 0;
  if (arr > 0) { b.bracoD.userData.arremesso = arr - dt; b.bracoD.rotation.x = -2.6 + (0.3 - arr) * 6; b.cotoveloD.rotation.x = -0.2; }
  else if (jog.mirando) { b.bracoD.rotation.x = -Math.PI / 2 - cam.pitch; b.cotoveloD.rotation.x = 0; }
  // agachado: abaixa o quadril, dobra joelhos e inclina o tronco
  const ag = (FIS.altura - jog.alturaAtual) / (FIS.altura - FIS.alturaAgachado);
  b.corpo.position.y = -ag * 0.42 + (jog.noChao ? Math.abs(c) * amp * 0.04 : 0);
  b.corpo.rotation.x = ag * 0.3 + (jog.correndo ? 0.18 : 0);
  if (ag > 0.05 && jog.noChao) {
    b.pernaE.rotation.x += -1.1 * ag; b.pernaD.rotation.x += -1.1 * ag;
    b.joelhoE.rotation.x += 1.9 * ag; b.joelhoD.rotation.x += 1.9 * ag;
  }
  b.cabeca.rotation.x = -cam.pitch * 0.5;
  // respiração parado
  b.tronco.scale.y = 1 + Math.sin(performance.now() / 600) * 0.01;
}

// ---------------------------------------------------------------- HUD
// o minimapa redondo (01/01/2027, a foto de referência do dono): as casas e os prédios em volta (80 m), girando
// com você, a seta no meio com o cone da visão, e a estrela da missão; e o objetivo escrito em cima, à esquerda
let tMini = 0;
function atualizarMinimapa() {
  const agora = performance.now(); if (agora - tMini < 150) return; tMini = agora;
  const cv = $('minimapa'), g = cv.getContext('2d'), W = cv.width, R = W / 2, esc = R / 80;
  g.clearRect(0, 0, W, W);
  g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, Math.PI * 2); g.clip();
  g.fillStyle = 'rgba(20, 24, 26, .55)'; g.fillRect(0, 0, W, W);
  g.translate(R, R); g.rotate(cam.yaw);
  const px = jog.pos.x, pz = jog.pos.z;
  g.fillStyle = 'rgba(210, 215, 218, .55)';
  for (const r of predio.retangulos) {
    if (r.x1 < px - 90 || r.x0 > px + 90 || r.z1 < pz - 90 || r.z0 > pz + 90) continue;
    g.fillRect((r.x0 - px) * esc, (r.z0 - pz) * esc, (r.x1 - r.x0) * esc, (r.z1 - r.z0) * esc);
  }
  const alvo = marcaMissao && marcaMissao.pos;
  if (alvo && missao.etapa !== 'fim' && missao.etapa !== 'luto') {
    let ax = (alvo.x - px) * esc, az = (alvo.z - pz) * esc; const d = Math.hypot(ax, az); if (d > R - 8) { ax *= (R - 8) / d; az *= (R - 8) / d; }
    g.fillStyle = '#7fd0ff'; g.font = '12px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', ax, az);
  }
  g.restore();
  // o cone da visão e a seta (sempre para cima)
  g.save(); g.translate(R, R);
  const cone = g.createRadialGradient(0, 0, 2, 0, 0, R * 0.8); cone.addColorStop(0, 'rgba(255,255,255,.28)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = cone; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.8, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5); g.closePath(); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -6); g.lineTo(4.5, 5); g.lineTo(0, 2.5); g.lineTo(-4.5, 5); g.closePath(); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1; g.beginPath(); g.arc(R, R, R - 1, 0, Math.PI * 2); g.stroke();
  const obj = { aceitou: 'OBJETIVO: RESGATAR A FAMÍLIA NO PORTA-AVIÕES', volta: 'OBJETIVO: LEVAR A FAMÍLIA PARA A CABANA' }[missao.etapa]
    || (missao.etapa === 'nada' ? 'OBJETIVO: ENCONTRAR O HOMEM DA CABANA (LESTE)' : 'OBJETIVO: SOBREVIVER E EXPLORAR');
  if ($('objetivo').textContent !== obj) $('objetivo').textContent = obj;
}
const pontos = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
const faixa = $('bussola-faixa');
function montarBussola() {
  faixa.innerHTML = '';
  for (let i = 0; i < 8; i++) { const sp = document.createElement('span'); sp.textContent = pontos[i]; sp.dataset.ang = i * 45; if (i % 2) sp.className = 'peq'; faixa.appendChild(sp); }
  // (01/01/2027, a foto de referência) os graus entre as letras (15, 30...) e pontinhos a cada 5 graus
  for (let a = 0; a < 360; a += 5) {
    if (a % 45 === 0) continue;
    const sp = document.createElement('span'); sp.dataset.ang = a;
    if (a % 15 === 0) { sp.className = 'num'; sp.textContent = a; } else { sp.className = 'ponto'; sp.textContent = '•'; }
    faixa.appendChild(sp);
  }
  for (const it of interativos) if (it.tipo === 'caixa' || it.tipo === 'bau') { const sp = document.createElement('span'); sp.className = it.tipo === 'bau' ? 'alvo bau' : 'alvo'; sp.textContent = '◆'; sp.itRef = it; faixa.appendChild(sp); } // o baú aparece na bússola (dourado; só os 3 mais perto)
  { const sp = document.createElement('span'); sp.className = 'alvo missao'; sp.textContent = '★'; sp.itRef = marcaMissao; faixa.appendChild(sp); } // a missão do resgate: o navio, depois a casa do pai
  for (const c of cabanas) if (c.revelada) { const sp = document.createElement('span'); sp.className = 'alvo bau'; sp.textContent = '◆'; sp.itRef = { aberta: false, pos: c.centro }; faixa.appendChild(sp); } // a casa secreta que contaram
}
// barrinha da mão: refaz os quadradinhos quando muda o que tem neles ou o escolhido
const NOMES_CURTOS = { 'Fuzil Relâmpago': 'Relâmpago', 'Canhão de Plasma': 'Plasma', Submetralhadora: 'SMG', 'Rifle Laser': 'Laser', 'Lança-granadas': 'Lança', 'Garrafa de água': 'Garrafa', 'Lata de feijão': 'Feijão', 'Bússola velha': 'Bússola', 'Fita adesiva': 'Fita' };
function atualizarMao() {
  const l = itensDaMao(), chave = mao.sel + '|' + l.map((n) => (n ? n + mochila[n] : '')).join(',');
  if (chave !== mao.chave) {
    mao.chave = chave;
    const q = $('mao-quadros');
    if (!q.children.length) for (let i = 0; i < MAO_TAM; i++) {
      const b = document.createElement('button'); b.type = 'button'; b.id = 'btn-mao-' + (i + 1);
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); escolherMao(i); });
      q.appendChild(b);
    }
    l.forEach((n, i) => {
      const b = q.children[i];
      b.innerHTML = '<b></b><span></span>';
      b.firstChild.textContent = i + 1;
      b.lastChild.textContent = n ? (NOMES_CURTOS[n] || n) + (mochila[n] > 1 ? ' ×' + mochila[n] : '') : '';
      b.classList.toggle('escolhido', i === mao.sel); b.classList.toggle('vazio', !n);
      b.title = n || 'vazio';
    });
  }
  // sem a pistola na mão, a mira, as balas e os botões de atirar somem; com outra coisa, aparece o "Usar"
  const comArma = armaNaMao(), n = naMao(), obj = objNaMao(), usa = !!n && !comArma && (n === 'Granada' || n === 'Choque' || !!COMIDAS[n] || !!obj);
  for (const id of ['mira', 'municao', 'btn-toque-atirar', 'btn-toque-recarregar']) if ($(id).hidden === comArma) $(id).hidden = !comArma;
  const bu = $('btn-toque-usar');
  if (bu.hidden === usa) bu.hidden = !usa;
  if (usa) bu.textContent = n === 'Choque' ? 'Choque' : n === 'Granada' ? 'Jogar' : obj ? 'Tacar' : n === 'Garrafa de água' ? 'Beber' : 'Comer';
  // correndo, aparece a opção da cambalhota (no celular, o botão Mortal vira Cambalhota)
  const caindo = !jog.noChao && quedaPerigosa() && !jog.rolarPouso && !pq.aberto && !jog.carro && !jog.escada && !jog.nadando;
  const camb = estado === 'jogando' && (correndoRapido() || caindo) && !jog.rolar && !jog.mortal && jog.morto < 0;
  const td = caindo ? 'Q ou X: cambalhota no pouso (metade do dano)' : 'Q ou X: cambalhota';
  if ($('dica-cambalhota').textContent !== td) $('dica-cambalhota').textContent = td;
  if ($('dica-cambalhota').hidden === camb) $('dica-cambalhota').hidden = !camb;
  const bm = $('btn-toque-mortal'), tm = camb ? 'Cambalhota' : 'Mortal';
  if (bm.textContent !== tm) bm.textContent = tm;
}
// os 3 baús fechados mais perto (só eles aparecem na bússola; a lista é refeita a cada meio segundo)
let bausPerto = new Set(), bausPertoT = 0;
function atualizarHUD() {
  if (performance.now() - bausPertoT > 500) {
    bausPertoT = performance.now();
    const p = jog.pos, fechados = interativos.filter((it) => it.tipo === 'bau' && !it.aberta);
    fechados.sort((a, b) => Math.hypot(a.bau.pos.x - p.x, a.bau.pos.z - p.z) - Math.hypot(b.bau.pos.x - p.x, b.bau.pos.z - p.z));
    bausPerto = new Set(fechados.slice(0, 3));
    for (const b of baus) b.perto(camera.position.x, camera.position.z);
  }
  const larg = $('bussola').clientWidth;
  const rumo = ((-cam.yaw * 180 / Math.PI) % 360 + 540) % 360; // 0 = norte (-z)
  for (const sp of faixa.children) {
    let ang;
    if (sp.itRef) {
      if (sp.itRef.aberta || (sp.itRef.tipo === 'bau' && !bausPerto.has(sp.itRef))) { sp.style.display = 'none'; continue; }
      const d = sp.itRef.pos.clone().sub(jog.pos); ang = (Math.atan2(d.x, -d.z) * 180 / Math.PI + 360) % 360;
    } else ang = +sp.dataset.ang;
    let dif = ((ang - rumo + 540) % 360) - 180;
    sp.style.display = Math.abs(dif) > 90 ? 'none' : '';
    sp.style.left = (larg / 2 + dif * (larg / 180)) + 'px';
  }
  $('barra-vida').style.width = (jog.vida / FIS.vidaMax * 100) + '%';
  $('barra-vida').classList.toggle('baixa', jog.vida < 30);
  $('rotulo-vida').textContent = 'VIDA ' + Math.ceil(jog.vida);
  $('barra-folego').style.width = (jog.folego / FIS.folegoMax * 100) + '%';
  $('mira').classList.toggle('mirando', jog.mirando);
  $('mira').style.setProperty('--abre', ((jog.mirando ? 4 : 10) + arma.abertura * 14 + Math.hypot(jog.vel.x, jog.vel.z) * 1.5).toFixed(1) + 'px');
  atualizarMao();
  atualizarMinimapa();
  const e = arma.estado;
  $('municao').innerHTML = (e.recarregando > 0 ? '<span class="rec">Recarregando…</span>' : (e.balas | 0) + ' <small>/ ' + (e.pente | 0) + '</small>') + '<i>▮▮▮ ' + (arma.automatica ? 'AUTO' : 'SEMI') + '</i>'; // (só números: o grande é o que tem no pente)
  $('municao').classList.toggle('pouca', e.balas <= Math.ceil(e.pente / 4) && e.recarregando <= 0);
  const aviso = $('aviso-acao');
  if (maisPerto) {
    const tecla = { teclado: '[E]', xbox: '(X)', ps: '(□)', toque: '' }[ultimoDispositivo];
    aviso.textContent = (tecla ? tecla + ' ' : '') + maisPerto.texto(maisPerto);
    aviso.hidden = false;
  } else aviso.hidden = true;
  $('estado-controle').textContent = { teclado: 'Teclado e mouse', xbox: 'Controle (Xbox)', ps: 'Controle (PlayStation)', toque: 'Toque' }[ultimoDispositivo]
    + (jog.agachado ? ' · agachado' : '') + (jog.lanterna ? ' · lanterna' : '');
  $('toque').hidden = !(ehToque && ultimoDispositivo === 'toque');
  const naArena = arena.dentro(jog.pos) && inimigo.carregado;
  if ($('hud-inimigo').hidden === naArena) $('hud-inimigo').hidden = !naArena;
  if (naArena) {
    $('barra-inimigo').style.width = (inimigo.vida / 100 * 100) + '%';
    $('placar').textContent = 'Você ' + placar.voce + ' × ' + placar.inimigo + ' Inimigo';
  }
  // carro: o botão de entrar aparece quando encosta nele; dentro, os botões de sair e de acelerar e a velocidade
  const perto = !jog.carro && jog.morto < 0 && !jog.escada ? carroPerto() : null, pertoCarro = !!perto;
  const be = $('btn-carro');
  if (perto) be.firstChild.textContent = 'Entrar no ' + perto.nome;
  if (be.hidden === pertoCarro) be.hidden = !pertoCarro;
  const vivoNoCarro = jog.carro && jog.morto < 0; // morto no carro: some o botão de sair e o de acelerar
  for (const id of ['btn-sair-carro', 'btn-acelerar', 'velocimetro']) if ($(id).hidden === vivoNoCarro) $(id).hidden = !vivoNoCarro;
  $('toque').classList.toggle('no-carro', jog.carro);
  const teclaCarro = { teclado: ' [E]', xbox: ' (X)', ps: ' (□)', toque: '' }[ultimoDispositivo];
  if (pertoCarro) be.lastChild.textContent = teclaCarro;
  if (jog.carro) {
    $('btn-sair-carro').lastChild.textContent = teclaCarro;
    const textoSair = carro.tipo === 'barco' ? 'Sair do barco' : 'Sair do carro';
    if ($('btn-sair-carro').firstChild.textContent !== textoSair) $('btn-sair-carro').firstChild.textContent = textoSair;
    $('btn-acelerar').lastChild.textContent = { teclado: ' [W]', xbox: '', ps: '', toque: '' }[ultimoDispositivo];
    $('velocimetro').textContent = Math.round(Math.abs(carro.velocidade) * 3.6) + ' km/h';
  }
  const bp = $('btn-paraquedas'), mostra = podeAbrirParaquedas();
  if (bp.hidden === mostra) bp.hidden = !mostra;
  if (mostra) bp.lastChild.textContent = { teclado: ' [P]', xbox: ' (A)', ps: ' (✕)', toque: '' }[ultimoDispositivo];
}
let tMensagem = 0;
function mensagem(txt, ms = 2500) { const m = $('mensagem'); m.textContent = txt; m.hidden = false; clearTimeout(tMensagem); tMensagem = setTimeout(() => { m.hidden = true; }, ms); }

// ---------------------------------------------------------------- Sons (feitos na hora, só depois do primeiro toque)
let audio = null;
let ruido = null;
function somRuido(dur, freq, vol, q = 0.8) { // estouro com ruído (tiro, batida)
  if (!ruido) { ruido = audio.createBuffer(1, audio.sampleRate * 0.5, audio.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = audio.currentTime, s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = ruido; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.15), t + dur); f.Q.value = q;
  s.connect(f); f.connect(g); g.connect(audio.destination);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.start(t); s.stop(t + dur + 0.02);
}
function som(tipo, vol = 1) {
  if (!audio) return;
  if (tipo === 'tiro') { somRuido(0.35, 5000, 0.5); somRuido(0.18, 900, 0.5, 2); return; }
  if (tipo === 'madeira') { somRuido(0.08, 1200, 0.25, 3); return; }
  if (tipo === 'recarga') { som('clique2'); setTimeout(() => som('clique2', 0.8), 500); return; }
  if (tipo === 'deslize') { somRuido(0.6, 400, 0.22, 0.5); return; } // roupa raspando no chão
  if (tipo === 'paraquedas') { somRuido(0.45, 700, 0.35, 0.6); return; } // o pano abrindo (um "fuuump")
  if (tipo === 'engatilha') { som('clique2'); setTimeout(() => som('clique3'), 90); return; }
  const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
  o.connect(g); g.connect(audio.destination);
  const cfg = { pulo: [220, 330, 0.12, 'triangle'], abrir: [300, 600, 0.25, 'square'], clique: [900, 900, 0.04, 'square'], jogar: [500, 250, 0.1, 'sine'], quique: [180, 120, 0.06, 'sine'], dor: [200, 90, 0.3, 'sawtooth'], passo: [90, 60, 0.05, 'triangle'], acerto: [1800, 1500, 0.18, 'sine'], vazio: [1400, 1300, 0.03, 'square'], clique2: [700, 500, 0.04, 'square'], clique3: [1100, 900, 0.03, 'square'], capsula: [4200, 3900, 0.06, 'sine'], pouso: [160, 110, 0.12, 'sine'] }[tipo];
  if (!cfg) return;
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
  for (const t of ['tela-inicio', 'tela-pausa', 'tela-mochila', 'tela-pegar']) $(t).hidden = t !== qual;
  $('hud').hidden = qual === 'tela-inicio';
  focoIdx = 0; if (ultimoDispositivo === 'xbox' || ultimoDispositivo === 'ps') marcarFoco();
}
function comecar() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
  if (estado !== 'inicio') return;
  // a cena de abertura: o personagem acorda deitado no chão, se levanta e pergunta onde está
  estado = 'abertura'; mostrar(null); $('hud').hidden = true;
  jog.abertura = { t: 0, ang: cam.yaw };
  $('abertura').hidden = false; $('abertura-fala').textContent = ''; $('abertura-fala').classList.remove('mostra');
  if (!ehToque && ultimoDispositivo === 'teclado') canvas.requestPointerLock?.();
  evento('partida_iniciada');
}
// a abertura: 0-1,4 s deitado (a tela sai do preto); 1,4-3,6 s levanta ("LayToIdle" da UAL 2); depois a fala
const ABERTURA = { levanta: 1.4, rapidez: 0.7, fala: 3.4, fim: 7.6 };
function atualizarAbertura(dt) {
  const A = jog.abertura; if (!A) return;
  A.t += dt;
  const el = $('abertura');
  el.style.setProperty('--preto', String(Math.max(0, 1 - A.t / 1.2)));
  if (A.t > ABERTURA.fala && !A.falou) { A.falou = true; $('abertura-fala').textContent = '— Onde eu estou? O que aconteceu?'; $('abertura-fala').classList.add('mostra'); }
  if (A.t > ABERTURA.fim - 0.8) $('abertura-fala').classList.remove('mostra');
  // a câmera: começa no alto olhando o personagem deitado e desce girando devagar até atrás dele
  const k = Math.min(1, A.t / ABERTURA.fim), s = k * k * (3 - 2 * k);
  const ang = A.ang + Math.PI * 0.9 * (1 - s), dist = 4.2 - 1.2 * s, alt = 3.4 - 1.6 * s;
  camera.position.set(jog.pos.x + Math.sin(ang) * dist, jog.pos.y + alt, jog.pos.z + Math.cos(ang) * dist);
  camera.lookAt(jog.pos.x, jog.pos.y + 0.4 + 0.8 * s, jog.pos.z);
  if (A.t >= ABERTURA.fim) terminarAbertura();
}
// ---------------------------------------------------------------- A missão do resgate (28/12/2026)
// etapas: 'nada' (o pai ainda não pediu), 'aceitou' (vá ao navio), 'volta' (a mãe e o filho seguem você até a casa),
// 'luto' (o pai senta e chora por um dia do jogo: 11 minutos) e 'fim' (ele só diz uma frase, sem cena)
function falarComPai() {
  const P = resgate.pai.raiz.position;
  if (missao.etapa === 'nada') { comecarCena(cenaConvite()); return; }
  if (missao.etapa === 'fim') { mostrarFala('Pai', 'Você fez tudo o que pôde. Eu o respeito.', P, 6); return; }
  mostrarFala('Pai', 'Por favor... traga a minha família. Eles estão presos dentro do porta-aviões, o navio grande da praia do leste. Entre pela escotilha no convés.', P, 7);
}
function abrirCelaDaMissao() {
  resgate.abrirCela(); som('engatilha');
  missao.etapa = 'volta';
  mostrarFala('Mãe', 'Você veio nos buscar! Vamos, filho, fica perto de mim. Vamos para casa!', resgate.cela.pos, 6);
  setTimeout(() => mensagem('Leve a mãe e o filho até a casa do pai (★ na bússola). Eles seguem você.', 4500), 2500);
}
// ---- as cenas (com as faixas pretas de cinema): uma lista de passos; cada passo tem quem fala, o texto, quanto
// tempo dura, o que acontece no começo e de onde a câmera olha. "Continuar" (ou E) pula para o próximo.
const cenaR = { passos: [], i: -1, t: 0, camPos: new THREE.Vector3(), camAlvo: new THREE.Vector3(), primeiro: true };
function comecarCena(passos) {
  estado = 'cena'; teclas.clear(); ent.gatilho = false;
  jog.vel.set(0, 0, 0); jog.mirando = false;
  $('hud').hidden = true; $('cena-resgate').hidden = false; $('cena-papel').hidden = true;
  cenaR.passos = passos; cenaR.i = -1; cenaR.primeiro = true;
  proximoPasso();
}
function proximoPasso() {
  cenaR.i++; cenaR.t = 0;
  const p = cenaR.passos[cenaR.i];
  if (!p) { terminarCena(); return; }
  if (p.inicio) p.inicio();
  $('cena-quem').textContent = p.quem || '';
  $('cena-texto').textContent = p.texto || '';
  $('cena-fala').hidden = !p.texto;
  $('cena-botoes').hidden = !p.escolha;
  $('btn-cena-continuar').hidden = !!p.escolha;
  if (p.texto) som('clique');
}
function continuarCena() { const p = cenaR.passos[cenaR.i]; if (estado === 'cena' && p && !p.escolha && cenaR.t > 0.35) proximoPasso(); }
function escolherNaCena(sim) {
  const p = cenaR.passos[cenaR.i]; if (estado !== 'cena' || !p || !p.escolha) return;
  cenaR.passos = Object.assign(cenaR.passos.slice(0, cenaR.i + 1).concat(sim ? p.sim() : p.nao()), { fim: sim ? p.fimSim : p.fimNao });
  proximoPasso();
}
function terminarCena() {
  const fim = cenaR.passos.fim; cenaR.passos = []; cenaR.i = -1;
  $('cena-resgate').hidden = true; $('hud').hidden = false;
  estado = 'jogando';
  cam.yaw = jog.angCorpo; // a câmera volta para trás do personagem
  if (fim) fim();
}
for (const [id, f] of [['btn-cena-continuar', () => continuarCena()], ['btn-resgate-sim', () => escolherNaCena(true)], ['btn-resgate-nao', () => escolherNaCena(false)]])
  $(id).addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); f(); });
function atualizarCena(dt) {
  const p = cenaR.passos[cenaR.i]; if (!p) return;
  cenaR.t += dt;
  if (p.cada) p.cada(cenaR.t, dt);
  if (p.cam) {
    const [pos, alvo] = p.cam();
    if (cenaR.primeiro) { cenaR.camPos.copy(pos); cenaR.camAlvo.copy(alvo); cenaR.primeiro = false; }
    const k = 1 - Math.exp(-2.5 * dt);
    cenaR.camPos.lerp(pos, k); cenaR.camAlvo.lerp(alvo, k);
  }
  camera.position.copy(cenaR.camPos); camera.lookAt(cenaR.camAlvo);
  if (p.papel) {
    const n = Math.min(NOME_DO_JOGADOR.length, Math.floor(Math.max(0, cenaR.t - 0.8) * 7));
    $('cena-papel').hidden = false; $('cena-papel-nome').textContent = NOME_DO_JOGADOR.slice(0, n);
  }
  if (!p.escolha && p.dur && cenaR.t >= p.dur) proximoPasso();
}
// a câmera de lado, olhando duas coisas (a e b) ao mesmo tempo
function camLado(a, b, lado = 1, dist = 3.4, alt = 1.6) {
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, my = Math.max(a.y, b.y);
  let dx = b.x - a.x, dz = b.z - a.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
  return [new THREE.Vector3(mx - dz * dist * lado, my + alt, mz + dx * dist * lado), new THREE.Vector3(mx, my + 1.35, mz)];
}
// a câmera dentro da cabana (ela é pequena: de fora, a parede tapava): num canto perto da porta, olhando para a e b
function camDentro(a, b, lado = 1) {
  const C = resgate.casaPai, M = C.meio, F = C.frente, L = C.lado;
  const pos = new THREE.Vector3(M.x + F[0] * 2.0 + L[0] * 2.4 * lado, C.y + 1.85, M.z + F[1] * 2.0 + L[1] * 2.4 * lado);
  return [pos, new THREE.Vector3((a.x + b.x) / 2, C.y + 1.25, (a.z + b.z) / 2)];
}
const jogadorOlhaPara = (x, z) => { jog.angCorpo = Math.atan2(x - jog.pos.x, z - jog.pos.z); };
// a conversa do começo: o pai pede ajuda e pergunta se você aceita
function cenaConvite() {
  const R = resgate, P = R.pai, C = R.casaPai, F = C.frente;
  const lugar = () => {
    jog.pos.set(C.x + F[0] * 1.5, C.y, C.z + F[1] * 1.5);
    jogadorOlhaPara(C.x, C.z); P.olharPara(jog.pos.x, jog.pos.z);
  };
  const cam = () => camDentro(P.raiz.position, jog.pos);
  return [
    { inicio: () => { lugar(); P.tocar('Conversar'); }, cam, quem: 'Pai', texto: 'Olá, soldado real... por favor, me ajude. A minha família... eles... eles foram pegos pelos soldados.', dur: 7 },
    { cam, quem: 'Pai', texto: 'Estão no navio deles, lá na praia. Vá lá e salve a minha família: o meu filho, a minha esposa e o meu outro filho... por favor. Eles estão dentro do barco.', dur: 9 },
    { cam, quem: 'Pai', texto: 'Você aceita?', escolha: true,
      fimSim: () => aceitouMissao(),
      sim: () => Object.assign([
        { inicio: () => P.tocar('Idle'), cam, quem: 'Você', texto: 'Eu aceito. Vou trazer a sua família de volta.', dur: 4 },
        { inicio: () => P.tocar('Conversar'), cam, quem: 'Pai', texto: 'Obrigado! Daqui de cima dá para ver: o porta-aviões, o navio grande lá embaixo, na praia do leste. Eles estão presos lá dentro, no porão. Cuidado com os guardas de azul.', dur: 7 },
      ], {}),
      nao: () => [
        { inicio: () => P.tocar('Idle'), cam, quem: 'Você', texto: 'Agora eu não posso.', dur: 3 },
        { cam, quem: 'Pai', texto: 'Eu entendo...', dur: 3 },
      ] },
  ];
}
// quando você aceita, a missão começa no fim da cena
function aceitouMissao() {
  missao.etapa = 'aceitou'; montarBussola();
  mensagem('Missão: salve a família no navio (★ na bússola). Nesta missão não dá para usar o paraquedas.', 6000);
}
// a cena da chegada: obrigado, a metralhadora, o nome, o abraço, a pergunta sobre o outro filho, e o pai senta e chora
function cenaChegada() {
  const R = resgate, P = R.pai, M = R.mae, Fi = R.filho, C = R.casaPai, F = C.frente;
  const lx = -F[1], lz = F[0]; // o lado
  const y0 = C.y;
  const naCasa = (fr, la) => new THREE.Vector3(C.x + F[0] * fr + lx * la, y0, C.z + F[1] * fr + lz * la);
  const camPai = () => camDentro(P.raiz.position, jog.pos);
  const camFamilia = () => camDentro(P.raiz.position, M.raiz.position.clone().lerp(Fi.raiz.position, 0.5), -1);
  return [
    { inicio: () => {
      M.modo = Fi.modo = 'cena';
      R.colocar(P, C.x, C.z, R.ang0, y0);
      const pj = naCasa(1.9, -0.9); jog.pos.copy(pj); jogadorOlhaPara(C.x, C.z);
      const pm = naCasa(1.2, 0.2), pf = naCasa(1.2, -0.7);
      R.colocar(M, pm.x, pm.z, 0, y0); R.colocar(Fi, pf.x, pf.z, 0, y0);
      M.olharPara(C.x, C.z); Fi.olharPara(C.x, C.z); M.tocar('Idle'); Fi.tocar('Idle');
      P.olharPara(jog.pos.x, jog.pos.z); P.tocar('Conversar');
    }, cam: camPai, quem: 'Pai', texto: 'Vocês voltaram! Obrigado... vou ficar muito agradecido. Nunca vou te esquecer.', dur: 6 },
    { inicio: () => {
      P.tocar('Escrever'); som('engatilha');
      mochila.Metralhadora = 1; arma.encherTipo && arma.encherTipo('metralhadora');
      $('nome-jogador').textContent = NOME_DO_JOGADOR; $('nome-jogador').hidden = false;
    }, cam: camPai, papel: true, quem: 'Pai', texto: 'Tome esta metralhadora: ela é sua. E deixa eu escrever o seu nome aqui, para eu nunca esquecer.', dur: 7 },
    { inicio: () => {
      $('cena-papel').hidden = true;
      // o abraço: o pai vira para a esposa e o filho, e eles chegam perto dele
      const meio = M.raiz.position.clone().lerp(Fi.raiz.position, 0.5);
      P.olharPara(meio.x, meio.z); P.tocar('Abracar');
      const pm = naCasa(0.7, 0.3), pf = naCasa(0.7, -0.3);
      R.colocar(M, pm.x, pm.z, 0, y0); R.colocar(Fi, pf.x, pf.z, 0, y0);
      M.olharPara(C.x, C.z); Fi.olharPara(C.x, C.z); M.tocar('Abracar'); Fi.tocar('Idle');
    }, cam: camFamilia, quem: '', texto: '', dur: 4 },
    { inicio: () => { P.tocar('Idle'); P.olharPara(jog.pos.x, jog.pos.z); M.tocar('Idle'); }, cam: camPai, quem: 'Pai', texto: 'Onde... onde está o outro?', dur: 4.5 },
    { cam: camPai, quem: 'Você', texto: 'Não estava lá... sinto muito.', dur: 4.5 },
    { inicio: () => {
      // ele vira de costas para o caixote e senta; depois chora
      const b = R.posBanco; R.colocar(P, b.x + F[0] * 0.22, b.z + F[1] * 0.22, R.ang0, y0);
      P.tocar('Sentar', 0.4);
    }, cada: (t) => { if (t > 1.2) P.tocar('Chorar', 0.6); }, cam: camFamilia, quem: '', texto: '', dur: 5.5 },
  ];
}
function atualizarMissao(dt) {
  const R = resgate;
  guia.atualizar(dt, jog.pos);
  R.atualizar(dt, { jogador: jog.pos, escondido: !!(jog.carro || jog.nadando), camera });
  if (estado !== 'jogando') return;
  if (missao.etapa === 'volta') {
    const P = R.pai.raiz.position, perto = (Q) => Q.raiz.visible && Q.raiz.position.distanceTo(jog.pos) < 14;
    if (Math.hypot(jog.pos.x - P.x, jog.pos.z - P.z) < 7 && !jog.carro && !jog.nadando && jog.morto < 0 && perto(R.mae) && perto(R.filho)) {
      const passos = cenaChegada();
      passos.fim = () => {
        missao.etapa = 'luto'; missao.luto = DIA_DO_JOGO; montarBussola();
        R.mae.tocar('Idle'); R.filho.tocar('Idle'); R.mae.modo = R.filho.modo = 'casa';
        const i = itensDaMao().indexOf('Metralhadora'); if (i >= 0) { mao.sel = i; arma.estado.pronta = 0; }
        mensagem('Você ganhou a Metralhadora! Segure o clique para atirar seguido.', 5000);
      };
      comecarCena(passos);
    }
  } else if (missao.etapa === 'luto') {
    missao.luto -= dt;
    if (missao.luto <= 0) { // passou um dia: ele levanta
      missao.etapa = 'fim';
      R.colocar(R.pai, R.casaPai.x, R.casaPai.z, R.ang0, R.casaPai.y); R.pai.tocar('Idle', 0.6);
    }
  }
}
// ---------------------------------------------------------------- Salvar o jogo (29/12/2026)
// O botão "Salvar" (no menu de pausa) guarda o jogo só neste aparelho (localStorage; nada vai para a internet).
// Guarda tudo o que muda no jogo: onde você está e para onde olha, a câmera, a vida e o fôlego, a mochila, o que
// está vestindo, o que está na mão (e qual quadradinho), as balas de cada arma, as coisas soltas da cidade (onde
// cada uma está, as que você pegou, as que quebraram), os baús abertos, as armas pegas, as casas secretas contadas,
// os carros (lugar, direção, estragos; e se você está dentro de um), as pessoas derrubadas e onde cada uma está,
// a missão do resgate (com a família seguindo você, se for o caso) e a hora do dia.
// Na tela do começo, "Continuar" volta para o jogo salvo.
const SALVO = 'dead-sector-0-salvo';
const r3 = (v) => Math.round(v * 1000) / 1000;
// Onde o jogo fica guardado: no aparelho (localStorage). A página de teste do Claude não guarda o localStorage
// entre uma visita e outra; lá ela oferece outro lugar (window.__guardaSalvo, só da página do Claude), e o jogo usa
// os dois (o mais novo vale).
let salvoGuardado = null; // o jogo salvo que veio do outro lugar (já lido)
const valido = (j) => (j && (j.v === 1 || j.v === 2) ? j : null);
function lerSalvo() {
  let local = null; try { local = valido(JSON.parse(localStorage.getItem(SALVO) || 'null')); } catch (e) { local = null; }
  if (local && salvoGuardado) return (local.quando || 0) >= (salvoGuardado.quando || 0) ? local : salvoGuardado;
  return local || salvoGuardado;
}
// ao abrir o jogo: procura o jogo salvo no outro lugar (pode demorar uns segundos) e mostra o "Continuar"
async function procurarSalvo() {
  for (let i = 0; i < 40 && !window.__guardaSalvo; i++) await new Promise((r) => setTimeout(r, 250));
  const g = window.__guardaSalvo; if (!g) return;
  try { const t = await g.ler(); const j = t ? valido(JSON.parse(t)) : null; if (j) { salvoGuardado = j; $('btn-carregar').hidden = false; } }
  catch (e) { /* sem o outro lugar: fica só o do aparelho */ }
}
let salvandoAgora = false;
function salvarJogo(sozinho = false) {
  const coisas = predio.pegaveis.map((g) => {
    const o = g.obj; if (!o) return null;
    return { o: g.onde, p: [r3(o.position.x), r3(o.position.y), r3(o.position.z)], r: [r3(o.rotation.x), r3(o.rotation.y), r3(o.rotation.z)] };
  });
  const idx = (g) => predio.pegaveis.indexOf(g);
  const d = {
    v: 2,
    pos: [jog.pos.x, jog.pos.y, jog.pos.z], yaw: cam.yaw, pitch: cam.pitch, primeira: !!cam.primeira, angCorpo: jog.angCorpo,
    vida: Math.max(1, Math.round(jog.vida)), folego: jog.folego, agachado: !!jog.agachado,
    mochila: { ...mochila }, equip: { ...equip }, costas: equip.costas || null, maoSel: mao.sel, balas: arma.balas(),
    coisas, naMao: pegos.mao.map(idx), naMochila: pegos.mochila.map(idx),
    baus: baus.map((b) => (b.aberto || !b.grupo.visible ? 1 : 0)),
    armas: armasNoChao.map((a) => (a.pega ? 1 : 0)),
    cabanas: cabanas.map((c) => (c.revelada ? 1 : 0)),
    carros: carros.map((c) => { const e = c.estado; return [r3(e.pos.x), r3(e.pos.z), r3(e.ang), Math.round(e.vida), e.quebrado ? 1 : 0]; }),
    noCarro: jog.carro && carro ? carros.indexOf(carro) : -1,
    pessoas: gente.pessoas.map((P) => [r3(P.raiz.position.x), r3(P.raiz.position.z), r3(P.raiz.rotation.y), P.estado === 'morto' ? 1 : 0, P.s != null ? r3(P.s) : null]),
    missao: { etapa: missao.etapa, luto: Math.round(missao.luto) }, guia: guia.ativo ? 1 : 0,
    hora: CICLO.t, quando: Date.now(),
  };
  const texto = JSON.stringify(d);
  let ok = false;
  try { localStorage.setItem(SALVO, texto); ok = true; } catch (e) { ok = false; }
  const g = window.__guardaSalvo;
  if (g) {
    if (salvandoAgora) return; salvandoAgora = true;
    if (!sozinho) mensagem('Salvando...', 1500);
    g.gravar(texto).finally(() => { salvandoAgora = false; }).then(() => { salvoGuardado = d; if (!sozinho) { mensagem('Jogo salvo! Tudo foi guardado.', 2500); som('clique'); } $('btn-carregar').hidden = false; })
      .catch((e) => !sozinho && mensagem((ok ? 'Jogo salvo só neste aparelho: não deu para guardar na página (' : 'Não deu para salvar (') + ((e && e.message) || 'erro') + ').', 6000));
    return;
  }
  if (ok) { if (!sozinho) { mensagem('Jogo salvo! Tudo foi guardado.', 2500); som('clique'); } $('btn-carregar').hidden = false; }
  else if (!sozinho) mensagem('Não deu para salvar neste aparelho.', 3000);
}
function carregarJogo() {
  const d = lerSalvo(); if (!d) { comecar(); return; }
  comecar(); terminarAbertura();
  for (const k of Object.keys(mochila)) delete mochila[k];
  Object.assign(mochila, d.mochila || { Paraquedas: 1 });
  if (d.equip) Object.assign(equip, d.equip); else equip.costas = d.costas || null;
  (d.baus || []).forEach((v, i) => { const b = baus[i]; if (v && b) { b.aberto = true; b.grupo.visible = false; } });
  (d.armas || []).forEach((v, i) => { const a = armasNoChao[i]; if (v && a) { a.pega = true; a.g.visible = false; } });
  (d.cabanas || []).forEach((v, i) => { if (v && cabanas[i]) cabanas[i].revelada = true; });
  if (typeof d.hora === 'number' && !CICLO.parado) CICLO.t = d.hora; // (com a hora parada no fim de tarde, o jogo salvo não muda a hora)
  // as coisas soltas: cada uma no lugar onde estava (as pegas na mão e na mochila, as quebradas somem)
  if (d.coisas) {
    pegos.mao.length = 0; pegos.mochila.length = 0;
    d.coisas.forEach((c, i) => {
      const g = predio.pegaveis[i]; if (!c || !g || !g.obj) return;
      g.obj.position.set(c.p[0], c.p[1], c.p[2]); g.obj.rotation.set(c.r[0], c.r[1], c.r[2]);
      g.onde = c.o === 'quebrado' ? 'quebrado' : c.o === 'mundo' ? 'mundo' : 'mundo';
      g.obj.visible = g.onde === 'mundo';
      if (g.onde === 'mundo' && g.local) centroDoPegavel(g);
    });
    for (const i of d.naMao || []) { const g = predio.pegaveis[i]; if (g) { g.onde = 'mao'; g.obj.visible = false; pegos.mao.push(g); } }
    for (const i of d.naMochila || []) { const g = predio.pegaveis[i]; if (g) { g.onde = 'mochila'; g.obj.visible = false; pegos.mochila.push(g); } }
  }
  // os carros
  (d.carros || []).forEach((v, i) => {
    const c = carros[i]; if (!c || !v) return;
    c.reiniciar({ x: v[0], z: v[1], ang: v[2] });
    c.estado.vida = v[3]; c.estado.quebrado = !!v[4];
  });
  // as pessoas: no lugar onde estavam; as derrubadas continuam no chão
  (d.pessoas || []).forEach((v, i) => {
    const P = gente.pessoas[i]; if (!P || !v) return;
    if (v[4] != null && P.s != null) P.s = v[4];
    P.raiz.position.set(v[0], resgate.alturaExt(v[0], v[1]), v[1]); P.raiz.rotation.y = v[2];
    if (P.x != null) { P.x = v[0]; P.z = v[1]; }
    if (v[3]) gente.derrubar(P);
  });
  jog.pos.set(d.pos[0], d.pos[1], d.pos[2]); jog.vel.set(0, 0, 0); jog.topoQueda = jog.pos.y;
  cam.yaw = d.yaw || 0; cam.pitch = d.pitch ?? cam.pitch; cam.primeira = !!d.primeira;
  jog.angCorpo = d.angCorpo ?? cam.yaw; jog.vida = Math.min(FIS.vidaMax, d.vida || FIS.vidaMax);
  if (typeof d.folego === 'number') jog.folego = d.folego;
  if (d.agachado) jog.agachado = true;
  if (d.balas) arma.porBalas(d.balas);
  arrumarMissao(d.missao?.etapa || 'nada', d.missao?.luto || 0);
  if (d.guia === 0 || (d.missao && d.missao.etapa !== 'nada')) guia.desligar();
  montarBussola(); mao.sel = d.maoSel || 0; mao.chave = '';
  if (d.noCarro >= 0 && carros[d.noCarro]) entrarNoCarro(carros[d.noCarro]);
  mensagem('Jogo carregado!', 2500);
}
// põe a missão do resgate numa etapa (ao carregar o jogo salvo ou ao voltar depois de morrer)
function arrumarMissao(etapa, luto) {
  const R = resgate;
  R.reiniciar();
  missao.etapa = etapa; missao.luto = luto || 0;
  $('nome-jogador').textContent = NOME_DO_JOGADOR;
  $('nome-jogador').hidden = !(etapa === 'luto' || etapa === 'fim');
  if (etapa === 'volta') {
    // a família estava seguindo você: aparece logo atrás de você
    R.abrirCela(); R.cela.abre = 1;
    for (const [Q, d] of [[R.mae, 1.8], [R.filho, 2.7]]) {
      Q.modo = 'segue'; const a = jog.angCorpo + Math.PI;
      R.colocar(Q, jog.pos.x + Math.sin(a) * d, jog.pos.z + Math.cos(a) * d, jog.angCorpo, jog.pos.y);
    }
  }
  if (etapa === 'luto' || etapa === 'fim') {
    // a mãe e o filho já estão em casa, perto do pai
    R.abrirCela(); R.mae.modo = R.filho.modo = 'casa';
    const C = R.casaPai, F = C.frente, lx = -F[1], lz = F[0], y0 = C.y;
    R.colocar(R.mae, C.x + F[0] * 1.2 + lx * 0.3, C.z + F[1] * 1.2 + lz * 0.3, 0, y0); R.mae.olharPara(C.x, C.z); R.mae.tocar('Idle');
    R.colocar(R.filho, C.x + F[0] * 1.2 - lx * 0.6, C.z + F[1] * 1.2 - lz * 0.6, 0, y0); R.filho.olharPara(C.x, C.z); R.filho.tocar('Idle');
    if (etapa === 'luto') { const b = R.posBanco; R.colocar(R.pai, b.x + F[0] * 0.22, b.z + F[1] * 0.22, R.ang0, y0); R.pai.tocar('Chorar', 0); }
  }
  montarBussola();
}
function terminarAbertura() {
  if (!jog.abertura) return;
  jog.abertura = null; $('abertura').hidden = true; $('hud').hidden = false;
  estado = 'jogando';
  if (MODO.beco) { // a versão da foto: em primeira pessoa, olhando o beco, com a metralhadora na mão
    if (!mochila.Metralhadora) { mochila.Metralhadora = 1; arma.encherTipo && arma.encherTipo('metralhadora'); }
    cam.primeira = true; cam.yaw = 0; cam.pitch = -0.04;
    const i = itensDaMao().indexOf('Metralhadora'); if (i >= 0) { mao.sel = i; arma.estado.pronta = 0; }
  }
}
$('btn-pular-abertura').addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); terminarAbertura(); });
function pausar() { if (estado !== 'jogando') return; estado = 'pausa'; teclas.clear(); mostrar('tela-pausa'); if (document.pointerLockElement) document.exitPointerLock(); }
function continuar() { if (estado !== 'pausa') return; estado = 'jogando'; mostrar(null); if (!ehToque && ultimoDispositivo === 'teclado') canvas.requestPointerLock?.(); }
function abrirMochila() {
  if (estado !== 'jogando') return;
  estado = 'mochila';
  montarMochila();
  mostrar('tela-mochila'); if (document.pointerLockElement) document.exitPointerLock();
}
// desenho do paraquedas (feito pelo código), usado no inventário
const iconeParaquedas = (() => { try { return desenharParaquedas(64).toDataURL(); } catch (e) { return ''; } })();
function montarMochila() {
  // barrinha do equipamento: o que está vestido e o que vai nas costas
  const barra = $('barra-equipamento'); barra.innerHTML = '';
  for (const { slot, rotulo } of EQUIP) {
    const d = document.createElement('div'); d.className = 'espaco' + (equip[slot] ? '' : ' vazio'); d.dataset.slot = slot;
    const r = document.createElement('small'); r.textContent = rotulo; d.appendChild(r);
    if (equip[slot] === 'Paraquedas' && iconeParaquedas) { const im = document.createElement('img'); im.src = iconeParaquedas; im.alt = ''; d.appendChild(im); }
    const n = document.createElement('span'); n.textContent = equip[slot] || 'Vazio'; d.appendChild(n);
    if (slot === 'costas' && equip.costas) {
      const b = document.createElement('button'); b.type = 'button'; b.id = 'btn-tirar-costas'; b.textContent = 'Tirar';
      b.onclick = () => { tirarDasCostas(); montarMochila(); marcarFocoSeControle(); }; d.appendChild(b);
    }
    barra.appendChild(d);
  }
  // os itens guardados
  const ul = $('lista-mochila'); ul.innerHTML = '';
  const nomes = Object.keys(mochila).filter((n) => mochila[n] > 0);
  if (!nomes.length && !pegos.mochila.length && !pegos.mao.length) { const li = document.createElement('li'); li.textContent = 'Vazia. Abra caixas ou pegue coisas para achar coisas.'; ul.appendChild(li); }
  for (const n of nomes) {
    const li = document.createElement('li'); li.innerHTML = '<span></span><b></b>'; li.firstChild.textContent = n; li.lastChild.textContent = '×' + mochila[n];
    if (VAI_NAS_COSTAS.includes(n)) {
      if (iconeParaquedas) { const im = document.createElement('img'); im.src = iconeParaquedas; im.alt = ''; li.prepend(im); }
      const b = document.createElement('button'); b.type = 'button'; b.id = 'btn-equipar-' + n.toLowerCase(); b.textContent = 'Pôr nas costas';
      b.onclick = () => { porNasCostas(n); montarMochila(); marcarFocoSeControle(); }; li.appendChild(b);
    }
    ul.appendChild(li);
  }
  // as coisas que você pegou: as da mochila podem ir para a mão; as da mão, para a mochila; e dá para largar
  const botao = (li, acao, texto, fazer, desligado) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.acao = acao; b.textContent = texto; b.disabled = !!desligado;
    b.onclick = () => { fazer(); montarMochila(); marcarFocoSeControle(); }; li.appendChild(b);
  };
  for (const g of pegos.mochila) {
    const li = document.createElement('li'); li.innerHTML = '<span></span>'; li.firstChild.textContent = g.nome;
    botao(li, 'por-na-mao', pegos.mao.length >= MAO_LIVRES ? 'Trocar com a mão' : 'Pôr na mão', () => {
      pegos.mochila.splice(pegos.mochila.indexOf(g), 1);
      if (pegos.mao.length >= MAO_LIVRES) { // mão cheia: o da mão vai para a mochila no lugar deste
        const sai = qualSaiDaMao(), i = pegos.mao.indexOf(sai);
        pegos.mao.splice(i, 1, g); sai.onde = 'mochila'; pegos.mochila.push(sai); g.onde = 'mao'; mao.sel = 2 + i;
        mensagem('Trocou: ' + sai.nome + ' foi para a mochila.', 2200);
      } else { g.onde = 'mao'; pegos.mao.push(g); mao.sel = 2 + pegos.mao.length - 1; }
      som('clique'); montarMochila();
    }, false);
    botao(li, 'largar', 'Largar', () => largar(g));
    ul.appendChild(li);
  }
  for (const g of pegos.mao) {
    const li = document.createElement('li'); li.innerHTML = '<span></span><b>na mão</b>'; li.firstChild.textContent = g.nome;
    botao(li, 'guardar-na-mochila', 'Guardar na mochila', () => {
      pegos.mao.splice(pegos.mao.indexOf(g), 1); g.onde = 'mochila'; pegos.mochila.push(g); som('clique');
    });
    ul.appendChild(li);
  }
}
function marcarFocoSeControle() { focoIdx = 0; if (ultimoDispositivo === 'xbox' || ultimoDispositivo === 'ps') marcarFoco(); }
function porNasCostas(n) {
  if (!mochila[n]) return;
  if (equip.costas) tirarDasCostas();
  mochila[n]--; if (!mochila[n]) delete mochila[n];
  equip.costas = n; som('clique');
  avisoAoFechar = n + ' nas costas. Pule de um lugar alto e aperte "Paraquedas".';
}
function tirarDasCostas() {
  const n = equip.costas; if (!n) return;
  if (pq.aberto) pq.fecharPano();
  equip.costas = null; mochila[n] = (mochila[n] || 0) + 1; som('clique');
}
let avisoAoFechar = '';
function fecharMochila() {
  if (estado !== 'mochila') return; estado = 'jogando'; mostrar(null);
  if (avisoAoFechar && equip.costas) mensagem(avisoAoFechar, 3500);
  avisoAoFechar = '';
  if (!ehToque && ultimoDispositivo === 'teclado') canvas.requestPointerLock?.();
}
function sair() { estado = 'inicio'; mostrar('tela-inicio'); }

$('btn-jogar').onclick = comecar; // jogo novo (o jogo salvo continua guardado até você salvar de novo)
$('btn-carregar').onclick = () => carregarJogo();
$('btn-salvar').onclick = () => salvarJogo();
$('btn-carregar').hidden = !lerSalvo();
procurarSalvo();
// o jogo também salva sozinho: a cada minuto jogando e quando você sai da página (para o "Continuar" sempre levar
// para onde você estava, mesmo sem apertar Salvar)
let ultimoSalvo = performance.now();
const podeSalvarSozinho = () => estado === 'jogando' || estado === 'pausa';
setInterval(() => { if (podeSalvarSozinho() && performance.now() - ultimoSalvo > 60000) { ultimoSalvo = performance.now(); salvarJogo(true); } }, 5000);
document.addEventListener('visibilitychange', () => { if (document.hidden && podeSalvarSozinho()) { ultimoSalvo = performance.now(); salvarJogo(true); } });
addEventListener('pagehide', () => { if (podeSalvarSozinho()) salvarJogo(true); });
$('btn-continuar').onclick = continuar;
$('btn-sair').onclick = sair;
$('btn-pausar').onclick = pausar;
$('btn-fechar-mochila').onclick = fecharMochila;
$('btn-pegar-mao').onclick = () => guardarPego('mao');
$('btn-pegar-mochila').onclick = () => guardarPego('mochila');
$('btn-paraquedas').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); abrirParaquedas(true); });
$('btn-carro').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); entrarNoCarro(carroPerto()); });
$('btn-sair-carro').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (jog.morto < 0) sairDoCarro(); });
{ // acelerar: enquanto o dedo (ou o mouse) estiver apertando
  const ba = $('btn-acelerar');
  ba.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); ent.acelerar = true; });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) ba.addEventListener(ev, () => { ent.acelerar = false; });
}
$('opt-inverter').onchange = (e) => { opcoes.inverter = e.target.checked; };
$('opt-sensibilidade').oninput = (e) => { opcoes.sens = +e.target.value; };
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

// ---------------------------------------------------------------- Laço principal
// gráficos: sem opção, sempre o melhor (pedido do dono, 28/12/2026): no computador o alto; no celular todos os
// efeitos, como no mundo plano (src/graficos.js, NIVEIS.celular). O ?graficos=... no endereço só serve para testes.
const nivelTeste = new URLSearchParams(location.search).get('graficos');
gfx.aplicarNivel(NIVEIS[nivelTeste] ? nivelTeste : (ehToque ? 'celular' : 'alto'));
addEventListener('resize', () => gfx.ajustar());
montarBussola();

// o que o inimigo sabe do jogador
const infoJogador = {
  pos: jog.pos, vel: jog.vel, tomarDano,
  get alturaAtual() { return jog.alturaAtual; }, get agachado() { return jog.agachado; }, get morto() { return jog.morto >= 0; },
};
let ultimo = performance.now();
function quadro(agora) {
  requestAnimationFrame(quadro);
  const dtReal = (agora - ultimo) / 1000; const dt = Math.min(0.05, dtReal); ultimo = agora;
  esconderCasasLonge(camera.position.x, camera.position.z, agora / 1000);

  lerControle(dt);
  if (estado === 'jogando') {
    lerTeclado();
    fisica(dt);
    for (const c of carros) if (!(jog.carro && c === carro)) c.atualizar(dt, { acel: 0, virar: 0 }); // sem motorista, o carro freia sozinho
    procurarInterativo();
    sonsDePasso();
  }
  // tampas das caixas abrindo
  for (const it of interativos) if (it.aberta && it.abrir < 1) { it.abrir = Math.min(1, it.abrir + dt * 3); it.dobra.rotation.x = -it.abrir * 1.9; }
  atualizarBolas(estado === 'jogando' ? dt : 0);
  atualizarExplosoes(dt);
  fratura.atualizar(dt);
  if (estado === 'inicio') { cam.yaw += dt * 0.1; } // tela inicial gira devagar
  animarBoneco(dt);
  pq.atualizar(dt, {
    equipado: equip.costas === 'Paraquedas',
    costas: modelo ? modelo.costas() : costasBoneco(),
    centro: jog.pos, ang: jog.angCorpo, inclina: pq.aberto ? 1 : 0,
  });
  atualizarCamera(dt);
  if (estado === 'abertura') atualizarAbertura(dt);
  if (estado === 'cena') atualizarCena(dt);
  atualizarMissao(dt);
  espalhados.atualizar(camera.position, jog.pos);
  // a arma vai na mão direita (no boneco de código, perto do cotovelo direito)
  const maoD = modelo ? (armaEsquerda() ? modelo.maoE() : modelo.maoD()) : boneco.cotoveloD.localToWorld(new THREE.Vector3(0, -0.28, 0));
  const dirMao = modelo ? (armaEsquerda() ? modelo.direcaoMaoE() : modelo.direcaoMao()) : new THREE.Vector3(Math.sin(jog.angCorpo), -0.6, Math.cos(jog.angCorpo)).normalize();
  const miraArma = (jog.mirando || arma.pronta) ? 1 : 0;
  cam.miraArma = (cam.miraArma || 0) + (miraArma - (cam.miraArma || 0)) * (1 - Math.exp(-12 * dt));
  arma.visivel = armaNaMao();
  // dirigindo, a arma grande (fuzil, sniper, escopeta...) ficaria atravessando o carro: ela fica guardada e só
  // aparece na hora de mirar ou atirar pela janela (depois de uns segundos sem atirar, some de novo)
  if (jog.carro && arma.comprida && !jog.mirando && arma.estado.pronta <= 0) arma.visivel = false;
  arma.tipo = ARMA_DE[naMao()] || 'pistola';
  if ((ent.gatilho || ent.gatilhoPad) && armaNaMao() && arma.automatica) atirar(); // as automáticas (Re Gun, submetralhadora) atiram seguido enquanto o gatilho está apertado
  praiaGuerra.atualizar(camera.position, jog.pos);
  gente.atualizar(dt, { jogador: jog.pos, camera, velJogador: jog.carro ? 0 : Math.hypot(jog.vel.x, jog.vel.z), jogadorVivo: jog.morto < 0 && estado === 'jogando',
    jogadorNaPraia: praiaGuerra.naPraia(jog.pos.x, jog.pos.z), jogadorDentro: praiaGuerra.dentroDe(jog.pos.x, jog.pos.y + 0.5, jog.pos.z), jogadorAgachado: !!(jog.agachado || (jog.deslize && jog.deslize.sai < 0.15)) && !jog.carro });
  atualizarFala(dt);
  for (const b of baus) b.atualizar(dt);
  const comGranada = naMao() === 'Granada' && jog.morto < 0 && !jog.carro && !jog.nadando && !(jog.arremesso && jog.arremesso.solto);
  granadaMao.visible = comGranada;
  // o aparelho de choque na mão direita, apontando para a frente da mira
  if (esperaChoque > 0) esperaChoque -= dt;
  const comChoque = naMao() === 'Choque' && jog.morto < 0 && !jog.carro && !jog.nadando;
  choqueMao.g.visible = comChoque;
  if (comChoque) {
    choqueMao.g.position.copy(maoD);
    choqueMao.g.lookAt(maoD.clone().add(new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw))));
    choqueMao.g.scale.setScalar(cam.primeira ? 1 : 1.3);
  }
  if (comGranada) {
    const eixo = dirMao.clone().multiplyScalar(0.5).add(EIXO_Y).normalize();
    granadaMao.quaternion.setFromUnitVectors(EIXO_Y, eixo);
    granadaMao.position.copy(maoD).addScaledVector(dirMao, 0.05);
    granadaMao.scale.setScalar(cam.primeira ? 1 : 1.2);
  }
  arma.atualizar(estado === 'jogando' ? dt : 0, { maoD, direcaoMao: dirMao, mira: cam.miraArma, primeira: cam.primeira, alvoMira: pontoDaMira(), andando: jog.noChao && Math.hypot(jog.vel.x, jog.vel.z) > 0.6, correndo: Math.hypot(jog.vel.x, jog.vel.z) > 6 });
  alvos.atualizar(estado === 'jogando' ? dt : 0);
  if (estado === 'jogando') { atualizarPorta(dt); atualizarPegar(dt); atualizarVoando(dt); portas.atualizar(dt); }
  segurarPegos(modelo ? modelo.maoD() : maoD, modelo ? modelo.maoE() : maoD);
  for (const c of carros) {
    c.atualizarFumaca(estado === 'jogando' ? dt : 0);
    if (c.estado.acabouDeQuebrar) { c.estado.acabouDeQuebrar = false; mensagem('O ' + c.nome + ' quebrou! Ele só volta a funcionar quando o jogo recomeçar.', 4000); }
  }
  canhao.atualizar(estado === 'jogando' ? dt : 0, jog.pos.clone().setY(jog.pos.y + jog.alturaAtual * 0.7), estado === 'jogando' && jog.morto < 0, tomarDano);
  inimigo.atualizar(estado === 'jogando' ? dt : 0, infoJogador, estado === 'jogando');
  soldado.atualizar(estado === 'jogando' ? dt : 0, infoJogador, estado === 'jogando');
  // coice: a mira volta para o lugar aos poucos
  if (cam.recuoVolta > 0) { const p = cam.recuoVolta * (1 - Math.exp(-9 * dt)); cam.pitch -= p; cam.recuoVolta -= p; }
  if (estado !== 'inicio') atualizarHUD();
  const cf = window.__ermo && window.__ermo.camFixa; // só para testes: câmera parada num ponto
  if (cf) { camera.position.set(...cf.pos); camera.lookAt(...cf.alvo); boneco.raiz.visible = true; }
  gfx.moverCeu(camera.position);
  VENTO.tempo.value = agora; // (o capim, as plantas e as folhas balançam)
  particulas.sol = DIR_SOL; impactos.atualizar(dt, camera); atmosfera.atualizar(dt, camera); if (beco) beco.atualizar(dt);
  particulas.atualizar(agora, camera.position, gfx.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
  if (agora > proximaMedida) {
    proximaMedida = agora + 180;
    // da cabeça do jogador (ou do motorista)
    if (jog.carro) cabeca.copy(carro.centro()).y += 1.2; else cabeca.set(jog.pos.x, jog.pos.y + jog.alturaAtual - 0.15, jog.pos.z);
    aberturaMedida = ambiente.medir(cabeca);
  }
  gfx.ciclo(Math.min(0.1, dtReal)); // o dia e a noite (11 minutos)
  mundo.atualizarMar(performance.now() / 1000); // as ondas do mar andam
  postes.atualizar(1 - Math.min(1, Math.max(0, (gfx.cicloEstado.amb - 0.08) / 0.92))); // os postes acendem de noite
  gfx.adaptar(aberturaMedida, Math.min(0.1, dtReal));
  gfx.desenhar(agora / 1000);
}
requestAnimationFrame(quadro);

// para testes automáticos
window.__ermo = { LUZ_ASSADA, ajustarLuz, blocosCasas, estrago, objetosCidade, beco, MODO, atmosfera, fachadas, barricadas, impactos, guia, salvarJogo, carregarJogo, guardarPego, perguntarOnde, quebrarPegavel, resgate, missao, falarComPai, abrirCelaDaMissao, continuarCena, get cenaR() { return cenaR; }, praiaGuerra, solidos, gfx, fratura, CONTADORES, falarComContador, itensDaMao, postes, cabanas, praia, bau, baus, armasNoChao, pegarArma, abrirBau, usarChoque, gente, acamp, planta, falarComMedico, cena, particulas, pocas, ambiente, portas, espalhados, voando, tacar, pegos, comecarPegar, guardarPego, largar, get estado() { return estado; }, jog, cam, ent, FIS, interativos, mochila, arma, THREE, camera, atirar, tomarDano, mundo, terreno, pegarEscada, equip, pq, porNasCostas, abrirParaquedas, abrirMochila, arena, inimigo, soldado, predio, placar, colina, lago, carros, usar: () => usarDaMao(), escolherMao, mao, bolas, explodir, explosoes, get carro() { return carro; }, entrarNoCarro, sairDoCarro, portas };
