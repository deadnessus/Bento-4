// Pistola: modelo feito de peças arredondadas, tiro "na hora" (do centro da tela para onde a mira aponta),
// clarão na ponta, rastro da bala, cápsula voando, coice na câmera, recarga e marcas no chão.
import * as THREE from 'three';
import { desgastar } from './pbr.js';
import { criarModeloFuzilTatico } from './fuzil-tatico.js';
import { arredondar } from './personagem.js';
import { GLTFLoader } from '../vendor/three-extras.min.js';

// Armas futuristas do "Sci-Fi Essentials Kit" de Quaternius (licença CC0), em modelos/futuro/: a pistola, o fuzil
// (a Re Gun) e a granada. Nos arquivos o cano aponta para -x e a origem fica no punho.
const cacheGLB = {};
export function carregarGLB(url) {
  if (!cacheGLB[url]) cacheGLB[url] = fetch(url).then((r) => r.arrayBuffer())
    .then((buf) => new Promise((ok, erro) => new GLTFLoader().parse(buf, '', ok, erro)));
  return cacheGLB[url];
}
// (01/01/2027) as armas: metal com riscos, cantos gastos e polidos e poeira (desgastar, em pbr.js)
function sombras(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; desgastar(m.material, { escala: 6 }); } }); }

// A granada de cabo: a cabeça (a lata com o explosivo) fica em +y; a origem fica no meio do cabo,
// perto do centro de peso, para ela girar certo no ar.
export function criarModeloGranada() {
  const g = new THREE.Group();
  carregarGLB('modelos/futuro/granada.glb').then((gltf) => {
    const m = gltf.scene.clone(true); sombras(m);
    m.scale.setScalar(0.5); g.add(m);
  }).catch(() => {
    // sem o arquivo: uma granada simples de reserva
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x3d4a2a }));
    r.position.y = 0.11; g.add(r);
  });
  return g;
}

export const PENTE = 12;          // balas por pente (pistola)
// as armas: a pistola e a Re Gun (o fuzil que o médico dá: atira seguido, como metralhadora, enquanto o gatilho
// está apertado, com 20% menos dano por bala que a pistola)
export const ARMAS = {
  pistola: { pente: PENTE, cadencia: 0.16, recarga: 1.3, dano: 1, espalha: 1, automatica: false },
  regun: { pente: 30, cadencia: 0.09, recarga: 2.0, dano: 0.8, espalha: 1.3, automatica: true },
  // as armas que ficam nas casas (desde 28/12/2026): o revólver (forte e devagar) e o sniper (muito forte e certeiro)
  revolver: { pente: 6, cadencia: 0.45, recarga: 1.8, dano: 2, espalha: 0.8, automatica: false },
  sniper: { pente: 5, cadencia: 1.1, recarga: 2.4, dano: 4, espalha: 0.25, automatica: false },
  // mais armas das casas (desde 28/12/2026, a cidade que enche o vale), cada uma com um jeito diferente:
  // a submetralhadora atira muito rápido e fraco; a escopeta solta 8 chumbos de perto (até 30 m); o rifle laser
  // atravessa até 3 pessoas em linha reta; o lança-granadas solta uma granada que explode onde bate.
  smg: { pente: 40, cadencia: 0.06, recarga: 1.6, dano: 0.5, espalha: 1.8, automatica: true },
  escopeta: { pente: 6, cadencia: 0.8, recarga: 2.6, dano: 0.7, espalha: 1, automatica: false, chumbos: 8, abertoChumbos: 0.07, alcance: 30 },
  laser: { pente: 10, cadencia: 0.5, recarga: 2.2, dano: 2.5, espalha: 0.1, automatica: false, perfura: 3, raio: 0x40e8ff },
  lanca: { pente: 4, cadencia: 1.0, recarga: 2.8, dano: 1, espalha: 0.6, automatica: false, explosivo: true },
  // as duas armas muito boas das casas secretas (quem conta onde elas estão são duas pessoas da praça):
  // o Fuzil Relâmpago atira seguido e o raio amarelo atravessa até 3 pessoas; o Canhão de Plasma solta uma bola
  // verde que explode onde bate (6 m), sem tirar tanta vida de quem atira.
  relampago: { pente: 36, cadencia: 0.1, recarga: 1.8, dano: 1.6, espalha: 0.5, automatica: true, perfura: 3, raio: 0xffe040 },
  // a metralhadora que o pai dá depois do resgate da família: atira seguido, 60 balas, mais forte que a Re Gun
  metralhadora: { pente: 60, cadencia: 0.075, recarga: 2.6, dano: 1.2, espalha: 1.1, automatica: true },
  plasma: { pente: 8, cadencia: 0.6, recarga: 2.4, dano: 3, espalha: 0.3, automatica: false, explosivo: true, raio: 0x60ff90, raioExplosao: 6, danoExplosao: 25, nomeExplosao: 'canhão de plasma' },
};

// a Re Gun: o fuzil futurista; a origem é o punho, o cano para +z
const ESCALA_FUZIL = 0.85, ESCALA_PISTOLA = 0.5;
export function criarModeloReGun() {
  const g = new THREE.Group();
  const boca = new THREE.Object3D(); boca.position.set(0, 0.06, 0.752 * ESCALA_FUZIL); g.add(boca);
  const ejetor = new THREE.Object3D(); ejetor.position.set(0.03, 0.1, 0.07); g.add(ejetor);
  let real = null;
  carregarGLB('modelos/futuro/fuzil.glb').then((gltf) => {
    real = gltf.scene.clone(true); sombras(real);
    if (g.userData.semSombra) real.traverse((o) => { o.castShadow = false; });
    real.rotation.y = Math.PI / 2; real.scale.setScalar(ESCALA_FUZIL); // no arquivo o cano aponta para -x
    g.add(real);
  }).catch(() => {});
  function coice(v) { if (real) real.position.z = -v * 0.025; } // o fuzil todo dá um tranco para trás
  return { g, boca, ejetor, coice, comprida: true };
}

// as outras armas futuristas do mesmo pacote: no arquivo o cano aponta para -x e a origem é o punho
function criarModeloFuturo(arquivo, escala, bocaX, bocaY, comprida, cor = null, brilho = null) {
  const g = new THREE.Group();
  const boca = new THREE.Object3D(); boca.position.set(0, bocaY * escala, bocaX * escala); g.add(boca);
  const ejetor = new THREE.Object3D(); ejetor.position.set(0.03, 0.08, 0.05); g.add(ejetor);
  let real = null;
  carregarGLB(arquivo).then((gltf) => {
    real = gltf.scene.clone(true); sombras(real);
    if (g.userData.semSombra) real.traverse((o) => { o.castShadow = false; }); // as armas no chão: sem sombra (pesa)
    if (cor || brilho) real.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); if (cor) o.material.color.multiply(new THREE.Color(cor)); if (brilho) { o.material.emissive = new THREE.Color(brilho); o.material.emissiveIntensity = 0.6; } } });
    real.rotation.y = Math.PI / 2; real.scale.setScalar(escala); g.add(real);
  }).catch(() => {});
  function coice(v) { if (real) real.position.z = -v * 0.025; }
  return { g, boca, ejetor, coice, comprida };
}
// as armas novas usam os mesmos modelos do pacote, com outra cor e outro tamanho
export const criarModeloSmg = () => criarModeloFuturo('modelos/futuro/pistola.glb', 0.62, 0.34, 0.1, false, 0x9a7ad8);
export const criarModeloEscopeta = () => criarModeloFuturo('modelos/futuro/fuzil.glb', 0.72, 0.752, 0.07, true, 0xb08a5a);
export const criarModeloLaser = () => criarModeloFuturo('modelos/futuro/sniper.glb', 0.6, 1.277, 0.06, true, 0xa8d8e6, 0x05404c);
export const criarModeloLanca = () => criarModeloFuturo('modelos/futuro/fuzil.glb', 0.95, 0.752, 0.07, true, 0x7a8a50);
export const criarModeloRevolver = () => criarModeloFuturo('modelos/futuro/revolver.glb', 0.5, 0.452, 0.07, false);
export const criarModeloSniper = () => criarModeloFuturo('modelos/futuro/sniper.glb', 0.65, 1.277, 0.06, true);
export const criarModeloRelampago = () => criarModeloFuturo('modelos/futuro/fuzil.glb', 0.9, 0.752, 0.07, true, 0xffd060, 0x6a4a00);
export const criarModeloMetralhadora = () => criarModeloFuturo('modelos/futuro/fuzil.glb', 1.0, 0.752, 0.07, true, 0x4a4a50);
export const criarModeloPlasma = () => criarModeloFuturo('modelos/futuro/sniper.glb', 0.68, 1.277, 0.06, true, 0x90ffb0, 0x0a5a20);
export const MODELO_DA_ARMA = { relampago: criarModeloRelampago, plasma: criarModeloPlasma, revolver: criarModeloRevolver, sniper: criarModeloSniper, regun: () => criarModeloReGun(), smg: criarModeloSmg, escopeta: criarModeloEscopeta, laser: criarModeloLaser, lanca: criarModeloLanca, metralhadora: criarModeloFuzilTatico, };

const GIRO_PISTOLA = 0; // (se o cano ficar para trás, troque por Math.PI)
export function criarModeloPistola() {
  const g = new THREE.Group();     // a origem é o punho; o cano aponta para +z
  const aco = desgastar(new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.35, metalness: 0.92 }), { escala: 6 });
  const acoGasto = desgastar(new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 0.5, metalness: 0.88 }), { escala: 6 });
  const cabo = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 0.7 });
  const peca = (geo, m, x, y, z, r = 0) => { if (r) arredondar(geo, r); const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  const ferrolho = peca(new THREE.BoxGeometry(0.03, 0.032, 0.19, 2, 2, 4), aco, 0, 0.055, 0.06, 0.006);
  for (let i = 0; i < 6; i++) peca(new THREE.BoxGeometry(0.031, 0.022, 0.003), acoGasto, 0, 0.055, -0.02 + i * 0.007); // ranhuras
  peca(new THREE.BoxGeometry(0.026, 0.022, 0.16, 2, 2, 3), acoGasto, 0, 0.028, 0.055, 0.005);       // armação
  const punho = peca(new THREE.BoxGeometry(0.028, 0.1, 0.04, 2, 3, 2), cabo, 0, -0.025, -0.012, 0.008);
  punho.rotation.x = -0.25;
  const guarda = peca(new THREE.TorusGeometry(0.02, 0.004, 6, 16, Math.PI), acoGasto, 0, 0.018, 0.035);
  guarda.rotation.set(Math.PI, Math.PI / 2, 0);
  peca(new THREE.BoxGeometry(0.004, 0.018, 0.006), aco, 0, 0.012, 0.03).rotation.x = 0.3;           // gatilho
  const cano = peca(new THREE.CylinderGeometry(0.007, 0.007, 0.02, 12), aco, 0, 0.055, 0.158); cano.rotation.x = Math.PI / 2;
  peca(new THREE.BoxGeometry(0.006, 0.008, 0.006), aco, 0, 0.075, 0.145);                           // mira da frente
  for (const s of [-1, 1]) peca(new THREE.BoxGeometry(0.004, 0.008, 0.006), aco, s * 0.006, 0.075, -0.025); // mira de trás
  const boca = new THREE.Object3D(); boca.position.set(0, 0.055, 0.17); g.add(boca);
  const ejetor = new THREE.Object3D(); ejetor.position.set(0.018, 0.065, 0.06); g.add(ejetor);
  // A pistola futurista entra no lugar da de peças assim que o arquivo carrega.
  let real = null;
  // (01/01/2027) a pistola realista do pacote Sint3D (CC BY 4.0), com as texturas de metal e o cabo de madeira
  carregarGLB('modelos/armas/pistola-real.glb').then((gltf) => {
    const p = gltf.scene.clone(true); sombras(p);
    p.traverse((o) => { if (o.isMesh && o.material) o.material.envMapIntensity = 0.8; });
    p.rotation.y = GIRO_PISTOLA; p.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(p), sz = bb.getSize(new THREE.Vector3()), esc = 0.2 / sz.z;
    p.scale.multiplyScalar(esc); p.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(p), c = b2.getCenter(new THREE.Vector3());
    real = new THREE.Group(); p.position.set(-c.x, -b2.min.y - 0.005, -c.z + 0.055); real.add(p); // o cabo embaixo, o meio da arma onde a mão segura
    for (const o of [...g.children]) if (o.isMesh) o.visible = false;
    g.add(real);
    boca.position.set(0, (b2.max.y - b2.min.y) * 0.78, 0.055 + 0.1 + 0.005); ejetor.position.set(0.02, 0.07, 0.05);
  }).catch(() => {});
  function coice(v) {
    ferrolho.position.z = 0.06 - v * 0.03;
    if (real) real.position.z = -v * 0.02; // a pistola dá um tranco para trás no tiro
  }
  return { g, ferrolho, boca, ejetor, coice };
}

// textura do clarão (estrela brilhante)
function texturaClarao() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(0.25, 'rgba(255,200,90,0.9)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  x.globalCompositeOperation = 'lighter'; x.strokeStyle = 'rgba(255,230,160,0.8)'; x.lineWidth = 6;
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; x.beginPath(); x.moveTo(64, 64); x.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function criarArma(cena, camera, { acertaveis, acertar, som, aoAcertar, aoExplodir = () => {}, aoImpacto = () => {} }) {
  const modelos = { pistola: criarModeloPistola(), regun: criarModeloReGun(), revolver: criarModeloRevolver(), sniper: criarModeloSniper(), smg: criarModeloSmg(), escopeta: criarModeloEscopeta(), laser: criarModeloLaser(), lanca: criarModeloLanca(), relampago: criarModeloRelampago(), plasma: criarModeloPlasma(), metralhadora: criarModeloFuzilTatico() };
  modelos.pistola.g.scale.setScalar(1.35); // as luvas do personagem são grandes
  for (const m of Object.values(modelos)) cena.add(m.g);
  let tipo = 'pistola', modelo = modelos.pistola, A = ARMAS.pistola;
  const balasDe = {}; for (const k in ARMAS) balasDe[k] = ARMAS[k].pente;

  const clarao = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaClarao(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffffff }));
  clarao.scale.setScalar(0.25); clarao.visible = false; cena.add(clarao);
  const luzClarao = new THREE.PointLight(0xffb060, 0, 6, 2); cena.add(luzClarao);

  const rastros = [], capsulas = [], poeiras = [];
  const geoCapsula = new THREE.CylinderGeometry(0.0045, 0.0045, 0.018, 8);
  const matCapsula = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.3 });
  const matRastro = new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9 });
  const matPoeira = new THREE.MeshBasicMaterial({ color: 0x9a8670, transparent: true, opacity: 0.7, depthWrite: false });
  const geoPoeira = new THREE.SphereGeometry(0.06, 8, 6);
  const raycaster = new THREE.Raycaster();

  const estado = { balas: PENTE, espera: 0, recarregando: 0, coice: 0, pronta: 0, abertura: 0, pente: PENTE };
  let visivel = true; // sem a pistola na mão (outra coisa escolhida na barrinha), ela some

  // ---- atirar: o tiro sai do centro da tela, com um pouco de espalhamento
  function atirar(ctx) {
    if (estado.recarregando > 0 || estado.espera > 0) return false;
    if (estado.balas <= 0) { som('vazio'); estado.espera = 0.25; recarregar(); return false; }
    estado.balas--; estado.espera = A.cadencia; estado.coice = 1; estado.pronta = 1.2;
    const espalha = ((ctx.mirando ? 0.004 : 0.022) + ctx.velocidade * 0.006 + estado.abertura * 0.02) * A.espalha;
    estado.abertura = Math.min(1, estado.abertura + (A.automatica ? 0.18 : 0.35));
    const base = new THREE.Vector3(); camera.getWorldDirection(base);
    const lado = new THREE.Vector3().crossVectors(base, camera.up).normalize(), cima = new THREE.Vector3().crossVectors(lado, base).normalize();
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * espalha;
    base.addScaledVector(lado, Math.cos(a) * r).addScaledVector(cima, Math.sin(a) * r).normalize();
    const boca = modelo.boca.getWorldPosition(new THREE.Vector3());
    // a escopeta solta vários chumbos, cada um num ângulo um pouco diferente
    const n = A.chumbos || 1;
    for (let k = 0; k < n; k++) {
      const dir = base.clone();
      if (n > 1) { const a2 = Math.random() * Math.PI * 2, r2 = Math.sqrt(Math.random()) * A.abertoChumbos; dir.addScaledVector(lado, Math.cos(a2) * r2).addScaledVector(cima, Math.sin(a2) * r2).normalize(); }
      const ponto = umRaio(dir);
      // rastro saindo da ponta do cano (o laser é um raio azul que brilha e demora mais)
      const geo = new THREE.BufferGeometry().setFromPoints([boca, ponto]);
      const mat = matRastro.clone(); if (A.raio) { mat.color.set(A.raio).multiplyScalar(3); mat.opacity = 1; }
      const linha = new THREE.Line(geo, mat); cena.add(linha); rastros.push({ linha, t: A.raio ? 0.25 : 0.07 });
      if (A.explosivo) aoExplodir(ponto.clone().addScaledVector(dir, -0.4), A); // o lança-granadas e o plasma: explode onde bateu
    }
    // clarão saindo da ponta do cano
    clarao.position.copy(boca); clarao.material.rotation = Math.random() * 6; clarao.visible = true; clarao.userData.t = 0.05;
    luzClarao.position.copy(boca); luzClarao.intensity = 8; luzClarao.color.set(A.raio || 0xffb060);
    // cápsula voando para a direita
    const ej = modelo.ejetor.getWorldPosition(new THREE.Vector3());
    const q = modelo.g.getWorldQuaternion(new THREE.Quaternion());
    const c = new THREE.Mesh(geoCapsula, matCapsula); c.position.copy(ej); c.castShadow = true; cena.add(c);
    const vel = new THREE.Vector3(1.6 + Math.random(), 1.8 + Math.random(), -0.3).applyQuaternion(q);
    capsulas.push({ c, v: vel, giro: new THREE.Vector3(Math.random() * 20, Math.random() * 20, 0), vida: 4 });
    if (capsulas.length > 30) { const v = capsulas.shift(); cena.remove(v.c); }
    som('tiro');
    return true;
  }

  // um raio de bala: acerta a primeira coisa no caminho (o laser atravessa pessoas, até A.perfura delas)
  function umRaio(dir) {
    const alcance = A.alcance || 300;
    raycaster.set(camera.position, dir); raycaster.far = alcance;
    const tChao = dir.y < -1e-4 ? -camera.position.y / dir.y : Infinity;
    let atravessou = 0;
    const vistos = new Set();
    for (const hit of raycaster.intersectObjects(acertaveis, false)) {
      if (hit.distance >= tChao) break;
      if (vistos.has(hit.object)) continue; vistos.add(hit.object);
      const pg = hit.object.userData.pegavel; if (pg && pg.onde !== 'mundo') continue; // a coisa na mão ou já quebrada não para a bala
      const res = acertar(hit, dir, A.dano);
      if (res) { aoAcertar(res); som('acerto'); } else som('madeira');
      poeira(hit.point, 0x8a6a4a, 3);
      // (01/01/2027) o impacto: faíscas no metal, estilhaços no resto, fumaça e a marca do tiro (só no que não anda)
      {
        const n = hit.face ? hit.face.normal.clone() : dir.clone().negate();
        if (hit.face) { if (hit.object.isInstancedMesh && hit.instanceId != null) { const im = new THREE.Matrix4(); hit.object.getMatrixAt(hit.instanceId, im); n.transformDirection(im); } n.transformDirection(hit.object.matrixWorld); }
        if (n.dot(dir) > 0) n.negate();
        const mt = [].concat(hit.object.material)[0] || {};
        aoImpacto(hit.point, n, { metal: (mt.metalness ?? 0) > 0.5, cor: mt.color ? mt.color.getHex() : 0x9a9088, marca: !res && !pg && !hit.object.isSkinnedMesh });
      }
      if (res && A.perfura && ++atravessou < A.perfura) continue; // o laser segue em frente
      return hit.point;
    }
    if (tChao < alcance) { const p = camera.position.clone().addScaledVector(dir, tChao); poeira(p, 0x9a8670, 6); aoImpacto(p, new THREE.Vector3(0, 1, 0), { cor: 0x9a8670 }); return p; }
    return camera.position.clone().addScaledVector(dir, alcance);
  }

  function recarregar() {
    if (estado.recarregando > 0 || estado.balas === A.pente) return;
    estado.recarregando = A.recarga; som('recarga');
  }

  function poeira(p, cor, n) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geoPoeira, matPoeira.clone()); m.material.color.set(cor);
      m.position.copy(p); m.scale.setScalar(0.3 + Math.random() * 0.4); cena.add(m);
      poeiras.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.8 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5), t: 0.6 + Math.random() * 0.4 });
    }
  }

  // ---- todo quadro: posição da arma, efeitos e tempos
  // ctx = { maoD: Vector3 (mundo), mira: 0..1, primeira: bool, mirando, direcaoMao: Vector3 }
  const tmp = new THREE.Vector3(), alvoOlhar = new THREE.Vector3(), ultimaDir = new THREE.Vector3(), balanco = { x: 0, y: 0 }; let passos = 0;
  function atualizar(dt, ctx) {
    estado.espera -= dt; estado.pronta -= dt;
    estado.abertura = Math.max(0, estado.abertura - dt * 2.5);
    estado.coice = Math.max(0, estado.coice - dt * 9);
    if (estado.recarregando > 0) {
      estado.recarregando -= dt;
      if (estado.recarregando <= 0) { estado.balas = A.pente; som('engatilha'); }
    }
    const dirCam = camera.getWorldDirection(new THREE.Vector3());
    if (!ctx.primeira) ultimaDir.set(0, 0, 0);
    if (ctx.primeira) {
      // primeira pessoa: arma no canto da tela (no centro quando mira)
      const lado = new THREE.Vector3().crossVectors(dirCam, camera.up).normalize(), cima = new THREE.Vector3().crossVectors(lado, dirCam).normalize();
      const m = ctx.mira;
      modelo.g.scale.setScalar(1);
      modelo.g.position.copy(camera.position).addScaledVector(dirCam, (modelo.comprida ? 0.12 : 0.4) - estado.coice * 0.04)
        .addScaledVector(lado, 0.16 * (1 - m)).addScaledVector(cima, -0.15 + m * 0.06 - (estado.recarregando > 0 ? 0.08 : 0));
      // (01/01/2027) o balanço da arma: ela fica um pouco para trás quando a câmera gira (o mouse ou o dedo) e
      // balança com os passos
      const dq = ultimaDir.lengthSq() ? ultimaDir.clone().cross(dirCam) : tmp.set(0, 0, 0);
      balanco.x += (-dq.y * 9 - balanco.x) * Math.min(1, dt * 8); balanco.y += (dirCam.y - ultimaDir.y) * 6 - balanco.y * Math.min(1, dt * 8);
      balanco.x = THREE.MathUtils.clamp(balanco.x, -0.06, 0.06); balanco.y = THREE.MathUtils.clamp(balanco.y, -0.05, 0.05);
      ultimaDir.copy(dirCam);
      passos += (ctx.andando ? dt * (ctx.correndo ? 11 : 7.5) : 0);
      const amp = (ctx.andando ? 1 : 0) * (1 - m * 0.8);
      modelo.g.position.addScaledVector(lado, balanco.x * (1 - m * 0.7) + Math.sin(passos) * 0.007 * amp).addScaledVector(cima, balanco.y * (1 - m * 0.7) - Math.abs(Math.cos(passos)) * 0.006 * amp);
      if (modelo.tatico) { // o fuzil tático: embaixo à direita; mirando, o olho fica bem atrás da mira holográfica
        modelo.g.position.copy(camera.position).addScaledVector(dirCam, 0.4 - m * 0.16 - estado.coice * 0.04)
          .addScaledVector(lado, 0.17 * (1 - m) + balanco.x * (1 - m * 0.7) + Math.sin(passos) * 0.006 * amp)
          .addScaledVector(cima, -0.255 * (1 - m) - 0.125 * m + balanco.y * (1 - m * 0.7) - Math.abs(Math.cos(passos)) * 0.005 * amp - (estado.recarregando > 0 ? 0.08 : 0));
      }
      modelo.g.quaternion.copy(camera.quaternion); modelo.g.rotateY(Math.PI); // o modelo aponta para +z
      modelo.g.rotateZ(balanco.x * 2.5); modelo.g.rotateX(-balanco.y * 1.5);
      if (modelo.tatico) modelo.g.rotateY(0.05 * (1 - m)); // o fuzil aponta um pouco para o meio da tela (mostra o lado dele, como na foto)
      modelo.g.rotateX(-estado.coice * 0.25);
    } else {
      modelo.g.scale.setScalar(modelo.comprida ? 1 : 1.35);
      modelo.g.position.copy(ctx.maoD);
      // apontada: para onde a mira olha; solta: para a frente e um pouco para baixo, seguindo a mão
      const paraMira = ctx.alvoMira ? ctx.alvoMira.clone().sub(modelo.g.position).normalize() : dirCam;
      tmp.copy(ctx.direcaoMao).lerp(paraMira, ctx.mira).normalize();
      modelo.g.position.addScaledVector(tmp, 0.05); // o punho fica na palma, não no pulso
      alvoOlhar.copy(modelo.g.position).add(tmp);
      modelo.g.lookAt(alvoOlhar);
      modelo.g.rotateX(-estado.coice * 0.35);
      if (estado.recarregando > 0) modelo.g.rotateZ(Math.sin((1 - estado.recarregando / A.recarga) * Math.PI) * 0.9);
    }
    modelo.coice(estado.coice);
    for (const m of Object.values(modelos)) m.g.visible = visivel && m === modelo;

    // efeitos
    if (clarao.visible) { clarao.userData.t -= dt; if (clarao.userData.t <= 0) clarao.visible = false; }
    luzClarao.intensity = Math.max(0, luzClarao.intensity - dt * 160);
    for (let i = rastros.length - 1; i >= 0; i--) {
      const r = rastros[i]; r.t -= dt; r.linha.material.opacity = Math.max(0, r.t / 0.07) * 0.9;
      if (r.t <= 0) { cena.remove(r.linha); r.linha.geometry.dispose(); r.linha.material.dispose(); rastros.splice(i, 1); }
    }
    for (let i = capsulas.length - 1; i >= 0; i--) {
      const k = capsulas[i]; k.vida -= dt;
      if (k.vida <= 0) { cena.remove(k.c); capsulas.splice(i, 1); continue; }
      k.v.y -= 22 * dt; k.c.position.addScaledVector(k.v, dt);
      k.c.rotation.x += k.giro.x * dt; k.c.rotation.y += k.giro.y * dt;
      if (k.c.position.y < 0.005) {
        k.c.position.y = 0.005;
        if (k.v.y < -1) som('capsula', Math.min(1, -k.v.y / 6));
        k.v.y *= -0.4; k.v.x *= 0.6; k.v.z *= 0.6; k.giro.multiplyScalar(0.5);
      }
    }
    for (let i = poeiras.length - 1; i >= 0; i--) {
      const p = poeiras[i]; p.t -= dt;
      if (p.t <= 0) { cena.remove(p.m); p.m.material.dispose(); poeiras.splice(i, 1); continue; }
      p.v.y -= 2 * dt; p.m.position.addScaledVector(p.v, dt);
      p.m.scale.multiplyScalar(1 + dt * 1.8); p.m.material.opacity = p.t * 0.7;
    }
  }

  return {
    estado, atirar, recarregar, atualizar,
    get pronta() { return estado.pronta > 0 || estado.recarregando > 0; },
    get automatica() { return !!ARMAS[tipo].automatica; },
    get abertura() { return estado.abertura; },
    // qual arma está na mão: 'pistola' ou 'regun' (cada uma guarda as balas dela)
    get tipo() { return tipo; },
    set tipo(t) {
      if (t === tipo || !ARMAS[t]) return;
      balasDe[tipo] = estado.balas; tipo = t; modelo = modelos[t]; A = ARMAS[t];
      estado.balas = balasDe[t]; estado.recarregando = 0; estado.pente = A.pente; estado.espera = 0.3;
    },
    get automatica() { return A.automatica; },
    encher() { for (const k in ARMAS) balasDe[k] = ARMAS[k].pente; estado.balas = A.pente; estado.recarregando = 0; },
    // as balas de cada arma (para salvar o jogo e voltar com elas)
    balas() { balasDe[tipo] = estado.balas; return { ...balasDe }; },
    porBalas(b) { for (const k in b) if (ARMAS[k]) balasDe[k] = Math.max(0, Math.min(ARMAS[k].pente, b[k] | 0)); estado.balas = balasDe[tipo]; estado.recarregando = 0; },
    encherTipo(t) { if (!ARMAS[t]) return; balasDe[t] = ARMAS[t].pente; if (t === tipo) estado.balas = A.pente; },
    get visivel() { return visivel; },
    get comprida() { return !!modelo.comprida; },
    set visivel(v) { visivel = !!v; },
  };
}
