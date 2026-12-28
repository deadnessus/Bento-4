// Pistola: modelo feito de peças arredondadas, tiro "na hora" (do centro da tela para onde a mira aponta),
// clarão na ponta, rastro da bala, cápsula voando, coice na câmera, recarga e marcas no chão.
import * as THREE from 'three';
import { arredondar } from './personagem.js';
import { GLTFLoader } from '../vendor/three-extras.min.js';

// Modelos realistas do Poly Haven (CC0): a pistola "Service Pistol" (Mateusz Sadek) e a granada
// "Stick Grenade" (singaii). Ficam em modelos/pistola.glb e modelos/granada.glb.
const cacheGLB = {};
export function carregarGLB(url) {
  if (!cacheGLB[url]) cacheGLB[url] = fetch(url).then((r) => r.arrayBuffer())
    .then((buf) => new Promise((ok, erro) => new GLTFLoader().parse(buf, '', ok, erro)));
  return cacheGLB[url];
}
function sombras(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; } }); }

// A granada de cabo: a cabeça (a lata com o explosivo) fica em +y; a origem fica no meio do cabo,
// perto do centro de peso, para ela girar certo no ar.
export function criarModeloGranada() {
  const g = new THREE.Group();
  carregarGLB('modelos/granada.glb').then((gltf) => {
    const m = gltf.scene.clone(true); sombras(m);
    m.position.y = -0.06; g.add(m);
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
};

// a Re Gun: o fuzil "Bolt Action Rifle 7.62" do Poly Haven (CC0), sem a luneta; a origem é o punho, o cano para +z
export function criarModeloReGun() {
  const g = new THREE.Group();
  const boca = new THREE.Object3D(); boca.position.set(0, 0.07, 0.88); g.add(boca);
  const ejetor = new THREE.Object3D(); ejetor.position.set(0.03, 0.1, 0.07); g.add(ejetor);
  let ferrolho = null;
  carregarGLB('modelos/regun.glb').then((gltf) => {
    const real = gltf.scene.clone(true); sombras(real);
    for (const n of ['bolt_action_rifle_7_62_scope', 'bolt_action_rifle_7_62_bullet_54mm']) real.getObjectByName(n)?.removeFromParent();
    real.rotation.y = -Math.PI / 2; real.position.set(0, 0.05, 0.29); // no arquivo o cano aponta para +x e o gatilho fica em x = -0,29
    ferrolho = real.getObjectByName('bolt_action_rifle_7_62_bolt_a');
    g.add(real);
  }).catch(() => {});
  function coice(v) { if (ferrolho) ferrolho.position.x = -v * 0.03; }
  return { g, boca, ejetor, coice, comprida: true };
}

export function criarModeloPistola() {
  const g = new THREE.Group();     // a origem é o punho; o cano aponta para +z
  const aco = new THREE.MeshStandardMaterial({ color: 0x2b2c2e, roughness: 0.35, metalness: 0.9 });
  const acoGasto = new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 0.5, metalness: 0.85 });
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
  // A pistola realista entra no lugar da de peças assim que o arquivo carrega.
  // No arquivo o cano aponta para +x; aqui ele vai para +z, com o punho na origem.
  let ferrolhoReal = null;
  carregarGLB('modelos/pistola.glb').then((gltf) => {
    const real = gltf.scene.clone(true); sombras(real);
    real.getObjectByName('service_pistol_magazine_loaded')?.removeFromParent(); // o pente já fica dentro do punho
    real.rotation.y = -Math.PI / 2; real.position.z = 0.02;
    ferrolhoReal = real.getObjectByName('service_pistol_slide_a');
    for (const o of [...g.children]) if (o.isMesh) o.visible = false;
    g.add(real);
    boca.position.set(0, 0.062, 0.198); ejetor.position.set(0.02, 0.07, 0.09);
  }).catch(() => {});
  function coice(v) {
    ferrolho.position.z = 0.06 - v * 0.03;
    if (ferrolhoReal) ferrolhoReal.position.x = 0.0302 - v * 0.025; // o ferrolho corre para trás no tiro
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

export function criarArma(cena, camera, { acertaveis, acertar, som, aoAcertar }) {
  const modelos = { pistola: criarModeloPistola(), regun: criarModeloReGun() };
  modelos.pistola.g.scale.setScalar(1.35); // as luvas do personagem são grandes
  for (const m of Object.values(modelos)) cena.add(m.g);
  let tipo = 'pistola', modelo = modelos.pistola, A = ARMAS.pistola;
  const balasDe = { pistola: PENTE, regun: ARMAS.regun.pente };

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
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const lado = new THREE.Vector3().crossVectors(dir, camera.up).normalize(), cima = new THREE.Vector3().crossVectors(lado, dir).normalize();
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * espalha;
    dir.addScaledVector(lado, Math.cos(a) * r).addScaledVector(cima, Math.sin(a) * r).normalize();

    raycaster.set(camera.position, dir); raycaster.far = 300;
    let ponto = null, hit = raycaster.intersectObjects(acertaveis, false)[0];
    // o chão (plano y = 0)
    let tChao = dir.y < -1e-4 ? -camera.position.y / dir.y : Infinity;
    if (hit && hit.distance < tChao) {
      ponto = hit.point;
      const res = acertar(hit, dir, A.dano);
      if (res) { aoAcertar(res); som('acerto'); } else som('madeira');
      poeira(ponto, 0x8a6a4a, 3);
    } else if (tChao < 300) {
      ponto = camera.position.clone().addScaledVector(dir, tChao);
      poeira(ponto, 0x9a8670, 6);
    } else ponto = camera.position.clone().addScaledVector(dir, 300);

    // clarão e rastro da bala saindo da ponta do cano
    const boca = modelo.boca.getWorldPosition(new THREE.Vector3());
    clarao.position.copy(boca); clarao.material.rotation = Math.random() * 6; clarao.visible = true; clarao.userData.t = 0.05;
    luzClarao.position.copy(boca); luzClarao.intensity = 8;
    const geo = new THREE.BufferGeometry().setFromPoints([boca, ponto]);
    const linha = new THREE.Line(geo, matRastro.clone()); cena.add(linha); rastros.push({ linha, t: 0.07 });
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
  const tmp = new THREE.Vector3(), alvoOlhar = new THREE.Vector3();
  function atualizar(dt, ctx) {
    estado.espera -= dt; estado.pronta -= dt;
    estado.abertura = Math.max(0, estado.abertura - dt * 2.5);
    estado.coice = Math.max(0, estado.coice - dt * 9);
    if (estado.recarregando > 0) {
      estado.recarregando -= dt;
      if (estado.recarregando <= 0) { estado.balas = A.pente; som('engatilha'); }
    }
    const dirCam = camera.getWorldDirection(new THREE.Vector3());
    if (ctx.primeira) {
      // primeira pessoa: arma no canto da tela (no centro quando mira)
      const lado = new THREE.Vector3().crossVectors(dirCam, camera.up).normalize(), cima = new THREE.Vector3().crossVectors(lado, dirCam).normalize();
      const m = ctx.mira;
      modelo.g.scale.setScalar(1);
      modelo.g.position.copy(camera.position).addScaledVector(dirCam, (modelo.comprida ? 0.12 : 0.4) - estado.coice * 0.04)
        .addScaledVector(lado, 0.16 * (1 - m)).addScaledVector(cima, -0.15 + m * 0.06 - (estado.recarregando > 0 ? 0.08 : 0));
      modelo.g.quaternion.copy(camera.quaternion); modelo.g.rotateY(Math.PI); // o modelo aponta para +z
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
    get abertura() { return estado.abertura; },
    // qual arma está na mão: 'pistola' ou 'regun' (cada uma guarda as balas dela)
    get tipo() { return tipo; },
    set tipo(t) {
      if (t === tipo || !ARMAS[t]) return;
      balasDe[tipo] = estado.balas; tipo = t; modelo = modelos[t]; A = ARMAS[t];
      estado.balas = balasDe[t]; estado.recarregando = 0; estado.pente = A.pente; estado.espera = 0.3;
    },
    get automatica() { return A.automatica; },
    encher() { balasDe.pistola = PENTE; balasDe.regun = ARMAS.regun.pente; estado.balas = A.pente; estado.recarregando = 0; },
    get visivel() { return visivel; },
    set visivel(v) { visivel = !!v; },
  };
}
