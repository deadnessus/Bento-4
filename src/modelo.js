// Personagem 3D realista (arquivo modelos/personagem.glb), com movimentos gravados de gente de verdade:
// parado, andar e correr (do Mixamo) e agachado e pulo (modelos/movimentos.json, da Universal Animation
// Library do Quaternius, domínio público CC0, adaptados ao esqueleto do Mixamo).
// Escada (subir e parado), queda e aterrissagem forte vêm do Mesh2Motion e da UAL 2; levar dano, da UAL 1;
// planar no ar, pendurado no paraquedas e subir para o andar no alto da escada (levantando), do Mesh2Motion
// (todos CC0, adaptados por ferramentas/adaptar-movimentos.mjs). Atirar no paraquedas: a mão esquerda continua
// segurando a corda (movimento do paraquedas) e o braço direito desce e mira sozinho (IK de um braço).
// Andar de costas usa o andar ao contrário; andar de lado gira o quadril para o lado e o tronco de volta.
// O modelo é o "Vanguard" do Mixamo (Adobe), o mesmo usado nos exemplos do Three.js.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three-extras.min.js';

const ALTURA = 1.8;
// velocidade (m/s) em que cada movimento gravado fica com os pés "grudados" no chão
const VEL_ANDAR = 1.55, VEL_CORRER = 5.4;

// opcoes (para outro personagem do Mixamo usar os mesmos movimentos do jogador):
//   clipsBase: os movimentos Idle, Walk e Run do jogador; quadrilFonte: o quadril do jogador parado (para a escala)
export function carregarModelo(url, urlMovimentos, opcoes = {}) {
  const extras = urlMovimentos
    ? fetch(urlMovimentos).then((r) => (r.ok ? r.json() : [])).catch(() => [])
    : Promise.resolve([]);
  return new Promise((ok, erro) => {
    new GLTFLoader().load(url, async (gltf) => {
      const cena = gltf.scene;
      cena.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          o.frustumCulled = false; // a malha com esqueleto pode sumir errado nas bordas da tela
          if (o.material) { o.material.envMapIntensity = 1; o.material.roughness = 0.85; o.material.metalness = Math.min(o.material.metalness ?? 0, 0.25); o.material.metalnessMap = null; o.material.needsUpdate = true; } // (01/01/2027: "o personagem está preto": metal puro fica preto quando o reflexo do céu não chega (no iPad); quase sem metal, a cor aparece sempre)
        }
      });
      // ajusta a altura para 1,8 m e põe os pés no chão
      const caixa = new THREE.Box3().setFromObject(cena);
      const alt = caixa.max.y - caixa.min.y;
      const esc = ALTURA / alt;
      cena.scale.setScalar(esc);
      cena.position.y = -caixa.min.y * esc;
      const suporte = new THREE.Group();
      suporte.add(cena);
      suporte.rotation.y = Math.PI; // o modelo vem olhando para -z; o jogo usa +z como frente

      const mixer = new THREE.AnimationMixer(cena);
      const acoes = {}, st = novoEstado();
      // o quadril parado: outro personagem pode ter o esqueleto em outra escala, e o "subir e descer" do quadril
      // nos movimentos precisa acompanhar
      const quadrilRest = cena.getObjectByName('mixamorigHips').position.clone();
      const fator = opcoes.quadrilFonte ? quadrilRest.length() / opcoes.quadrilFonte.length() : 1;
      const ajustar = (c) => {
        if (Math.abs(fator - 1) < 0.01) return c;
        c = c.clone();
        for (const t of c.tracks) if (t.name === 'mixamorigHips.position') { t.values = t.values.slice(); for (let i = 0; i < t.values.length; i++) t.values[i] *= fator; }
        return c;
      };
      const base = opcoes.clipsBase || gltf.animations;
      for (const clip of base) acoes[clip.name] = mixer.clipAction(ajustar(clip));
      // movimentos extras (agachado e pulo)
      const raizes = {}; // movimentos que tiram o corpo do lugar: quanto ele já subiu e andou (0 a 1) a cada instante
      for (const j of await extras) { const c = ajustar(THREE.AnimationClip.parse(j)); acoes[c.name] = mixer.clipAction(c); if (j.raiz) raizes[c.name] = j.raiz; }
      // andar e correr de costas: o mesmo movimento, tocado ao contrário
      const walk = base.find((c) => c.name === 'Walk');
      if (walk) { const c = ajustar(walk).clone(); c.name = 'WalkCostas'; acoes.WalkCostas = mixer.clipAction(c); }
      const agw = acoes.AgachadoAndando;
      if (agw) { const c = agw.getClip().clone(); c.name = 'AgachadoCostas'; acoes.AgachadoCostas = mixer.clipAction(c); }
      for (const [nome, a] of Object.entries(acoes)) {
        if (nome === 'TPose') continue;
        a.play(); a.setEffectiveWeight(nome === 'Idle' ? 1 : 0);
        if (!['Idle', 'AgachadoParado'].includes(nome)) a.timeScale = 0; // o tempo destes é controlado aqui
      }

      const osso = (n) => cena.getObjectByName('mixamorig' + n);
      const ossos = {
        quadril: osso('Hips'), coluna: osso('Spine'), coluna1: osso('Spine1'), coluna2: osso('Spine2'), cabeca: osso('Head'),
        coxaE: osso('LeftUpLeg'), coxaD: osso('RightUpLeg'), canelaE: osso('LeftLeg'), canelaD: osso('RightLeg'),
        bracoE: osso('LeftArm'), bracoD: osso('RightArm'), antebracoE: osso('LeftForeArm'), antebracoD: osso('RightForeArm'),
        maoE: osso('LeftHand'), maoD: osso('RightHand'), pescoco: osso('Neck'),
      };
      // comprimento dos braços (para a pose de segurar a arma)
      suporte.updateMatrixWorld(true);
      const wp = (o) => o.getWorldPosition(new THREE.Vector3());
      // onde fica uma mochila nas costas: calculado com o corpo parado e, depois, seguindo o osso do peito
      const peito = ossos.coluna2, qRest = peito.getWorldQuaternion(new THREE.Quaternion()).invert();
      const offCostas = new THREE.Vector3(0, 0.02, -0.13).applyQuaternion(qRest); // atrás do peito (o corpo olha para +z)
      const _qc = new THREE.Quaternion(), _pc = new THREE.Vector3(), costas = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
      const comp = {
        a: wp(ossos.bracoD).distanceTo(wp(ossos.antebracoD)), b: wp(ossos.antebracoD).distanceTo(wp(ossos.maoD)),
      };
      const api = {
        raiz: suporte, mixer, acoes, ossos, escala: esc, clipsBase: gltf.animations, quadrilRest,
        atualizar: (dt, s) => { atualizar(dt, s, mixer, acoes, ossos, st); poseArma(s, ossos, comp, suporte, st); poseCarregar(s, ossos, comp, suporte, st); poseLeme(s, ossos, comp, suporte, st); trancoNoCarro(s, ossos); morteNoCarro(s, ossos, comp, suporte); },
        // onde está a mão direita (e para onde ela aponta), no mundo
        maoD: () => wp(ossos.maoD),
        maoE: () => wp(ossos.maoE),
        // quanto o corpo já subiu e já andou para a frente (0 a 1) no instante t do movimento
        avanco: (nome, t) => {
          const r = raizes[nome]; if (!r) return null;
          const T = r.tempos; let i = 0; while (i < T.length - 2 && T[i + 1] < t) i++;
          const k = Math.max(0, Math.min(1, (t - T[i]) / ((T[i + 1] - T[i]) || 1)));
          return { sobe: r.sobe[i] + (r.sobe[i + 1] - r.sobe[i]) * k, frente: r.frente[i] + (r.frente[i + 1] - r.frente[i]) * k };
        },
        costas: () => {
          peito.getWorldQuaternion(_qc); peito.getWorldPosition(_pc);
          costas.quat.copy(_qc).multiply(qRest);
          costas.pos.copy(offCostas).applyQuaternion(_qc).add(_pc);
          return costas;
        },
        direcaoMao: () => {
          const m = wp(ossos.maoD), f = ossos.maoD.children[0] ? wp(ossos.maoD.children[0]) : wp(ossos.antebracoD).sub(m).negate().add(m);
          return f.sub(m).normalize();
        },
        direcaoMaoE: () => {
          const m = wp(ossos.maoE), f = ossos.maoE.children[0] ? wp(ossos.maoE.children[0]) : wp(ossos.antebracoE).sub(m).negate().add(m);
          return f.sub(m).normalize();
        },
      };
      ok(api);
    }, undefined, erro);
  });
}

// s = { vel, angMov (direção do movimento em relação à frente do corpo, rad), noChao, agachado (0..1),
//       correndo, mirando, olharCima, arremesso (0..1), giro (rad/s) }
// "st" guarda valores que mudam aos poucos, para nada dar tranco.
// (um "st" para cada personagem: o jogador e o inimigo)
const novoEstado = () => ({ fase: 0, faseAg: 0, ar: 0, incl: 0, costas: 0, quadril: 0, noChao: true, tAr: 0, pouso: 9, forcaPouso: 0, queda: 0, faseEsc: 0, mexendoEsc: 0, planar: 0, pq: 0, sair: 0, pesoArma: 0, pesoUmaMao: 0 });
// estes movimentos recebem o peso na hora (os outros chegam ao peso aos poucos)
const DIRETOS = /^(Pulo|Escada|Queda|Aterrissagem|Dano|Desequilibrio|Planar|Paraquedas|Pendurado|Morte|Deslizar|Mortal|Dirigir|AbrirPorta|FecharPorta|Nadar|JogarBola|Rolar|Pegar|Levantar)/; // EscadaSair também começa com Escada
// quantos segundos do movimento de subir escada correspondem a 1 metro subido (3 passos de ~0,76 m no arquivo)
const ESCADA_S_POR_M = 1.57;
const chegar = (atual, alvo, rapidez, dt) => atual + (alvo - atual) * (1 - Math.exp(-rapidez * dt));
const PASSO_AGACHADO = 1.5; // metros de um ciclo do andar agachado
const UP = new THREE.Vector3(0, 1, 0);
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _eixo = new THREE.Vector3();
// gira um osso em volta do "para cima" do mundo
function girarMundo(osso, ang) {
  if (!osso || Math.abs(ang) < 1e-4) return;
  osso.parent.getWorldQuaternion(_qa);
  _eixo.copy(UP).applyQuaternion(_qa.invert());
  osso.quaternion.premultiply(_qb.setFromAxisAngle(_eixo, ang));
}
const embrulhar = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function atualizar(dt, s, mixer, acoes, ossos, st) {
  const v = s.vel;
  const A = acoes;
  const temAg = !!(A.AgachadoParado && A.AgachadoAndando), temPulo = !!(A.PuloNoAr && A.PuloComeco);

  // ---- direção: frente, costas ou lado
  // Para trás (mais de ~100°) usa o andar ao contrário; para o lado, gira o quadril até 75° e o tronco volta.
  const ang = v > 0.25 ? embrulhar(s.angMov || 0) : (st.costas > 0.5 ? Math.PI : 0);
  const paraTras = Math.abs(ang) > 1.75;
  st.costas = chegar(st.costas, paraTras ? 1 : 0, 7, dt);
  let giroQuadril = paraTras ? embrulhar(ang - Math.PI) : ang;
  giroQuadril = Math.max(-1.3, Math.min(1.3, giroQuadril)) * Math.min(1, v / 0.6);
  st.quadril = chegar(st.quadril, giroQuadril, 8, dt);

  // ---- quanto de cada movimento
  const ag = temAg ? Math.max(0, Math.min(1, s.agachado)) : 0;
  const mov = Math.min(1, v / 1.0);                                          // 0 parado ... 1 em movimento
  const tCorrer = Math.min(1, Math.max(0, (v - 2.2) / (VEL_CORRER - 2.2))) * (1 - st.costas); // de costas não corre
  const emPe = 1 - ag;
  const alvo = {
    Idle: emPe * (1 - mov),
    Walk: emPe * mov * (1 - tCorrer) * (1 - st.costas),
    WalkCostas: emPe * mov * st.costas,
    Run: emPe * mov * tCorrer,
    AgachadoParado: ag * (1 - mov),
    AgachadoAndando: ag * mov * (1 - st.costas),
    AgachadoCostas: ag * mov * st.costas,
  };

  // ---- pulo: começo (já saindo do chão), no ar e aterrissagem
  if (s.noChao !== st.noChao) {
    if (!s.noChao) st.tAr = 0;
    else if (st.tAr > 0.25) { st.pouso = 0; st.forcaPouso = Math.min(1, st.tAr / 0.7) * (1 - Math.min(1, v / 6) * 0.6); }
    st.noChao = s.noChao;
  }
  if (!s.noChao) st.tAr += dt; else st.pouso += dt;
  st.ar = chegar(st.ar, s.noChao ? 0 : 1, s.noChao ? 14 : 9, dt);
  if (temPulo) {
    const dS = A.PuloComeco.getClip().duration, dL = A.PuloNoAr.getClip().duration;
    const inicio = dS * 0.5;                          // pula a parte de preparar o pulo (o jogo já saiu do chão)
    const tS = inicio + st.tAr;
    const mistura = Math.min(1, Math.max(0, (tS - dS + 0.2) / 0.2)); // do começo para o "no ar"
    A.PuloComeco.time = Math.min(tS, dS - 0.001);
    A.PuloNoAr.time = (Math.max(0, tS - dS + 0.2) * 0.9) % dL;
    alvo.PuloComeco = st.ar * (1 - mistura); alvo.PuloNoAr = st.ar * mistura;
    // pulo correndo: um salto de passada longa (Mesh2Motion "Run Jump") no lugar do pulo parado
    if (s.puloCorrendo && A.PuloCorrendo) {
      A.PuloCorrendo.time = Math.min(0.9, st.tAr * 1.4);
      alvo.PuloCorrendo = st.ar; alvo.PuloComeco = 0; alvo.PuloNoAr = 0;
    }
    for (const k of Object.keys(alvo)) if (!k.startsWith('Pulo')) alvo[k] *= 1 - st.ar;
    // aterrissagem: dobra os joelhos ao cair e volta
    if (A.PuloChao) {
      const dP = A.PuloChao.getClip().duration, tP = st.pouso * 1.3;
      const env = tP < dP ? Math.sin(Math.min(1, tP / (dP * 0.15)) * Math.PI / 2) * (1 - Math.max(0, (tP - dP * 0.35) / (dP * 0.65))) : 0;
      A.PuloChao.time = Math.min(tP, dP - 0.001);
      const w = env * st.forcaPouso * (1 - st.ar);
      for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
      alvo.PuloChao = w;
    }
  }
  // ---- queda alta: troca o "no ar" pelo movimento de queda (braços para cima)
  st.queda = chegar(st.queda, s.caindo && !s.noChao ? 1 : 0, 5, dt);
  if (A.Queda && st.queda > 0.001) {
    A.Queda.time = (A.Queda.time + dt) % A.Queda.getClip().duration;
    const w = st.queda * st.ar;
    for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
    alvo.Queda = w;
  }
  // ---- com o paraquedas nas costas, cai planando (deitado, braços para a frente) em vez de cair de braços para cima
  st.planar = chegar(st.planar, s.planar && s.caindo && !s.noChao ? 1 : 0, 4, dt);
  if (A.Planar && st.planar > 0.001) {
    A.Planar.time = (A.Planar.time + dt) % A.Planar.getClip().duration;
    const w = st.planar * st.ar;
    for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
    alvo.Planar = w;
  }
  // ---- paraquedas aberto: pendurado, segurando as cordas com os braços para cima
  st.pq = chegar(st.pq, s.paraquedas || 0, 6, dt);
  // (desde 28/12/2026: "Pendurado", feito com poses-chave pela skill movimentos-humanos, ferramentas/receita-pendurado.json:
  // o corpo em pé, as mãos nas cordas e as pernas juntas balançando de leve, como um paraquedista de verdade;
  // o "Glide" de antes deixava o corpo deitado para a frente, como se voasse)
  const PQ = A.Pendurado ? 'Pendurado' : 'Paraquedas';
  if (A[PQ] && st.pq > 0.001) {
    A[PQ].time = (A[PQ].time + dt) % A[PQ].getClip().duration;
    const w = st.pq;
    for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
    alvo[PQ] = w;
  }
  // ---- aterrissagem forte (cair de mais de 3 m): agacha com a mão no chão e levanta
  if (A.AterrissagemForte && s.pousoForte >= 0) {
    const d = A.AterrissagemForte.getClip().duration, t = s.pousoForte;
    A.AterrissagemForte.time = Math.min(t, d - 0.001);
    const w = Math.max(0, Math.min(1, t / 0.06) * (1 - Math.max(0, (t - (d - 0.35)) / 0.35)));
    for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
    alvo.AterrissagemForte = w;
  }
  // ---- escada de mão: subindo (o passo acompanha a velocidade) ou parado segurando
  if (A.EscadaSubir && s.escada && s.escada.peso > 0.001) {
    const w = s.escada.peso, vy = s.escada.vel || 0, d = A.EscadaSubir.getClip().duration;
    st.faseEsc = (((st.faseEsc + vy * dt * ESCADA_S_POR_M / d) % 1) + 1) % 1; // descendo, toca ao contrário
    A.EscadaSubir.time = st.faseEsc * d;
    st.mexendoEsc = chegar(st.mexendoEsc, Math.abs(vy) > 0.05 ? 1 : 0, 8, dt);
    for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
    if (A.EscadaParado) {
      A.EscadaParado.time = (A.EscadaParado.time + dt) % A.EscadaParado.getClip().duration;
      alvo.EscadaSubir = w * st.mexendoEsc; alvo.EscadaParado = w * (1 - st.mexendoEsc);
    } else alvo.EscadaSubir = w;
  }
  // ---- no alto da escada: sobe para o andar, apoia o joelho e se levanta (o jogo move o corpo junto)
  if (A.EscadaSair && s.saindo && s.saindo.peso > 0.001) {
    A.EscadaSair.time = Math.min(s.saindo.t, A.EscadaSair.getClip().duration - 0.001);
    const w = s.saindo.peso;
    for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
    alvo.EscadaSair = w;
  }
  // ---- movimentos que o jogo controla quadro a quadro (deslizar de joelhos e o mortal para trás):
  //      cada um com o instante do movimento e o peso; tomam o lugar do resto
  if (s.especiais) {
    const es = s.especiais.filter((e) => A[e.nome] && e.peso > 0.001);
    const total = Math.min(1, es.reduce((t, e) => t + e.peso, 0));
    if (total > 0) for (const k of Object.keys(alvo)) alvo[k] *= 1 - total;
    for (const e of es) {
      const d = A[e.nome].getClip().duration;
      A[e.nome].time = e.repetir ? e.t % d : Math.max(0, Math.min(e.t, d - 0.001));
      alvo[e.nome] = (alvo[e.nome] || 0) + e.peso;
    }
  }
  // ---- levar dano (tiro, pancada): um tranco rápido por cima do que estiver fazendo
  if (A.Dano && s.dano >= 0) {
    const d = A.Dano.getClip().duration, t = s.dano * 0.6; // um pouco mais devagar que o original
    if (t < d) {
      A.Dano.time = t;
      const w = Math.sin(Math.PI * t / d) * 0.75;
      for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
      alvo.Dano = w;
    }
  }
  // ---- levou um tiro: perde o equilíbrio (criado com poses-chave: ferramentas/receita-desequilibrio.json, feito com
  // o editar.mjs da skill movimentos-humanos): o tronco vai para trás, os braços abrem, recua dois passos e se firma
  if (A.Desequilibrio && s.desequilibrio >= 0) {
    const d = A.Desequilibrio.getClip().duration, t = s.desequilibrio * 0.95;
    if (t < d) {
      A.Desequilibrio.time = t;
      const w = Math.min(1, t / 0.08, (d - t) / 0.2) * 0.9;
      for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
      alvo.Desequilibrio = (alvo.Desequilibrio || 0) + w;
      if (alvo.Dano) alvo.Dano *= 1 - w;
    }
  }
  // ---- caiu (o inimigo, quando a vida acaba): por cima de tudo
  if (A.Morte && s.morte >= 0) {
    A.Morte.time = Math.min(s.morte, A.Morte.getClip().duration - 0.001);
    const w = Math.min(1, s.morte / 0.12);
    for (const k of Object.keys(alvo)) alvo[k] *= 1 - w;
    alvo.Morte = w;
  }
  // aplica os pesos (sempre somando 1, para nunca aparecer a pose "T")
  let soma = 0; for (const k of Object.keys(alvo)) if (A[k]) soma += alvo[k];
  for (const [k, a] of Object.entries(A)) {
    if (k === 'TPose') continue;
    const w = soma > 0 && alvo[k] ? alvo[k] / soma : 0;
    a.setEffectiveWeight(DIRETOS.test(k) ? w : chegar(a.getEffectiveWeight(), w, 10, dt));
  }

  // ---- passos sincronizados: andar, correr e andar de costas usam a mesma "fase" do passo
  if (A.Walk && A.Run) {
    const dA = A.Walk.getClip().duration, dC = A.Run.getClip().duration;
    const passoA = VEL_ANDAR * dA, passoC = VEL_CORRER * dC;          // distância de um ciclo de passos
    const passo = passoA + (passoC - passoA) * tCorrer;
    const minimo = (1 - tCorrer) / dA * 0.6 + tCorrer / dC * 0.6;      // nunca fica em câmera lenta demais
    st.fase = (st.fase + Math.max(minimo, v / passo) * dt) % 1;
    A.Walk.time = st.fase * dA; A.Run.time = st.fase * dC;
    if (A.WalkCostas) A.WalkCostas.time = (1 - st.fase) * dA;
  }
  if (A.AgachadoAndando) {
    const d = A.AgachadoAndando.getClip().duration;
    st.faseAg = (st.faseAg + Math.max(0.3 / d, v / PASSO_AGACHADO) * dt) % 1;
    A.AgachadoAndando.time = st.faseAg * d;
    if (A.AgachadoCostas) A.AgachadoCostas.time = (1 - st.faseAg) * d;
  }
  mixer.update(dt);

  // ---- ajustes por cima do movimento gravado (dobrando ossos)
  if (!temAg && s.agachado > 0.01 && ossos.quadril) { // sem o arquivo extra: agacha dobrando os ossos
    const a = s.agachado;
    ossos.quadril.position.z -= 38 * a;
    for (const c of [ossos.coxaE, ossos.coxaD]) if (c) c.rotation.x -= 1.15 * a;
    for (const c of [ossos.canelaE, ossos.canelaD]) if (c) c.rotation.x += 1.7 * a;
    if (ossos.coluna) ossos.coluna.rotation.x += 0.45 * a;
  }
  if (!temPulo && st.ar > 0.01) {
    const a = st.ar;
    if (ossos.coxaE) ossos.coxaE.rotation.x -= 0.6 * a; if (ossos.canelaE) ossos.canelaE.rotation.x += 0.9 * a;
    if (ossos.coxaD) ossos.coxaD.rotation.x -= 0.2 * a; if (ossos.canelaD) ossos.canelaD.rotation.x += 0.45 * a;
  }
  // andar de lado: o quadril e as pernas viram para onde anda, e o tronco volta para a frente
  const q = st.quadril * (1 - st.ar * 0.5);
  girarMundo(ossos.quadril, q);
  girarMundo(ossos.coluna, -q * 0.4);
  girarMundo(ossos.coluna1, -q * 0.3);
  girarMundo(ossos.coluna2, -q * 0.3);
  // inclina o corpo para dentro da curva (mais quando corre)
  st.incl = chegar(st.incl, Math.max(-0.22, Math.min(0.22, -(s.giro || 0) * v * 0.035)), 6, dt);
  if (ossos.quadril) ossos.quadril.rotation.y += st.incl;
  if (ossos.coluna) ossos.coluna.rotation.z -= st.incl * 0.6;
  // a cabeça e o peito acompanham para onde a câmera olha
  if (ossos.coluna2) ossos.coluna2.rotation.x -= s.olharCima * 0.35;
  if (ossos.cabeca) ossos.cabeca.rotation.x -= s.olharCima * 0.4;
  // braço direito: jogar a bola, entrando e saindo devagar
  if (ossos.bracoD && s.arremesso > 0) {
    const p = 1 - s.arremesso / 0.3;                 // 0 começo ... 1 fim do arremesso
    const env = Math.sin(p * Math.PI);
    ossos.bracoD.rotation.z += 1.1 * env;
    ossos.bracoD.rotation.x -= 2.0 * env * (1.2 - p);
  }
}

// ---------- pose de segurar a pistola com as duas mãos (IK de dois ossos)
// Os braços se dobram sozinhos para as mãos chegarem num ponto à frente do peito, na direção da mira.
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const wpos = (o, alvo = new THREE.Vector3()) => o.getWorldPosition(alvo);

// gira o osso (no mundo) para que a direção até o filho aponte para "dir"
function apontar(osso, filho, dir, peso) {
  const a = wpos(osso), b = wpos(filho);
  const atual = b.sub(a).normalize();
  const giro = _q.setFromUnitVectors(atual, dir);
  const mundo = osso.getWorldQuaternion(new THREE.Quaternion());
  const novoMundo = giro.multiply(mundo);
  const paiInv = osso.parent.getWorldQuaternion(_q2).invert();
  const local = paiInv.multiply(novoMundo);
  osso.quaternion.slerp(local, peso);
  osso.updateMatrixWorld(true);
}
function ik(ombro, cotovelo, mao, alvo, polo, a, b, peso) {
  const S = wpos(ombro);
  const dist = Math.min(alvo.distanceTo(S), (a + b) * 0.999);
  const dir = alvo.clone().sub(S).normalize();
  const cosA = Math.max(-1, Math.min(1, (a * a + dist * dist - b * b) / (2 * a * dist)));
  const n = polo.clone().sub(S); n.addScaledVector(dir, -n.dot(dir)).normalize();
  const E = S.clone().addScaledVector(dir, a * cosA).addScaledVector(n, a * Math.sqrt(1 - cosA * cosA));
  apontar(ombro, cotovelo, E.clone().sub(S).normalize(), peso);
  const fim = S.clone().addScaledVector(dir, dist);
  apontar(cotovelo, mao, fim.sub(wpos(cotovelo)).normalize(), peso);
}

function poseArma(s, ossos, comp, suporte, st) {
  st.pesoArma += ((s.segurarArma || 0) - st.pesoArma) * (1 - Math.exp(-12 * (s.dt || 0.016)));
  st.pesoUmaMao += ((s.umaMao ? 1 : 0) - st.pesoUmaMao) * (1 - Math.exp(-10 * (s.dt || 0.016)));
  const pesoArma = st.pesoArma;
  if (pesoArma < 0.01 || !s.alvoMira || !ossos.maoD) { if (ossos.maoD) fecharDireita(ossos); return; }
  suporte.updateMatrixWorld(true);
  if (st.pesoUmaMao > 0.5) { poseUmaMao(s, ossos, comp, pesoArma); return; }
  const peito = wpos(ossos.pescoco).lerp(wpos(ossos.coluna2), 0.6);
  const dir = s.alvoMira.clone().sub(peito).normalize();
  const direita = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
  // ponto das mãos: à frente do peito, um pouco à direita e abaixo dos olhos
  const maos = peito.clone().addScaledVector(dir, (comp.a + comp.b) * 0.78).addScaledVector(direita, 0.06);
  maos.y -= 0.02;
  const baixo = new THREE.Vector3(0, -1, 0);
  const poloD = wpos(ossos.bracoD).addScaledVector(baixo, 0.4).addScaledVector(direita, 0.35).addScaledVector(dir, -0.1);
  const poloE = wpos(ossos.bracoE).addScaledVector(baixo, 0.4).addScaledVector(direita, -0.35).addScaledVector(dir, -0.1);
  ik(ossos.bracoD, ossos.antebracoD, ossos.maoD, maos, poloD, comp.a, comp.b, pesoArma);
  const apoio = maos.clone().addScaledVector(direita, -0.05).addScaledVector(dir, 0.01); apoio.y -= 0.025; // mão esquerda segura por baixo
  ik(ossos.bracoE, ossos.antebracoE, ossos.maoE, apoio, poloE, comp.a, comp.b, pesoArma);
  fecharDedos(ossos, pesoArma);
}

// no paraquedas: a mão esquerda continua na corda; o braço direito desce e estica na direção da mira.
// No carro, a outra mão fica no volante. Com "armaEsquerda" (atirando pela janela da esquerda), é ao contrário:
// o braço esquerdo estica para fora da janela e a mão direita segura o volante.
function poseUmaMao(s, ossos, comp, pesoArma) {
  const E = !!s.armaEsquerda;
  const [braco, antebraco, mao] = E ? [ossos.bracoE, ossos.antebracoE, ossos.maoE] : [ossos.bracoD, ossos.antebracoD, ossos.maoD];
  const [braco2, antebraco2, mao2] = E ? [ossos.bracoD, ossos.antebracoD, ossos.maoD] : [ossos.bracoE, ossos.antebracoE, ossos.maoE];
  const ombro = wpos(braco);
  const dir = s.alvoMira.clone().sub(ombro).normalize();
  let alvoMao = ombro.clone().addScaledVector(dir, (comp.a + comp.b) * 0.93);
  if (s.maoFora) { // pela janela do carro: a mão vai para fora (até onde o braço alcança)
    const d = s.maoFora.clone().sub(ombro), L = (comp.a + comp.b) * 0.98;
    alvoMao = d.length() > L ? ombro.clone().addScaledVector(d.normalize(), L) : s.maoFora.clone();
  }
  alvoMao.y += (s.coice || 0) * 0.06;                   // o tiro joga a mão um pouco para cima
  const direita = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
  const polo = ombro.clone().addScaledVector(direita, E ? -0.3 : 0.3); polo.y -= 0.45;
  ik(braco, antebraco, mao, alvoMao, polo, comp.a, comp.b, pesoArma);
  if (E) fecharEsquerda(ossos); else fecharDireita(ossos);
  // no carro: a outra mão continua no volante, mesmo com o corpo inclinado para a janela
  if (s.maoEAlvo) {
    const ombro2 = wpos(braco2);
    const polo2 = ombro2.clone().addScaledVector(direita, E ? 0.25 : -0.25); polo2.y -= 0.45;
    ik(braco2, antebraco2, mao2, s.maoEAlvo, polo2, comp.a, comp.b, pesoArma);
  }
}

// no barco: a mão esquerda segura a manivela do motor (sem a arma; com a arma, quem cuida é o poseUmaMao)
// ---------- carregar uma coisa grande com as duas mãos, na frente do corpo
// s.carregar = { meia (metade da largura entre as mãos), fundo (metade da fundura da coisa), empurra (0 a 1: tacando) }
function poseCarregar(s, ossos, comp, suporte, st) {
  st.pesoCarregar = (st.pesoCarregar || 0) + ((s.carregar ? 1 : 0) - (st.pesoCarregar || 0)) * (1 - Math.exp(-10 * (s.dt || 0.016)));
  if (s.carregar) st.carregarUlt = s.carregar;
  const c = st.carregarUlt;
  if (st.pesoCarregar < 0.01 || !c || !ossos.bracoE || !ossos.antebracoE) return;
  suporte.updateMatrixWorld(true);
  const oE = wpos(ossos.bracoE), oD = wpos(ossos.bracoD);
  const esq = oE.clone().sub(oD).setY(0).normalize();
  const frente = new THREE.Vector3().crossVectors(esq, new THREE.Vector3(0, 1, 0));
  const emp = c.empurra || 0;
  // o meio da coisa: na frente da barriga; tacando, os braços esticam para a frente e para cima
  const centro = oE.clone().add(oD).multiplyScalar(0.5).addScaledVector(frente, Math.min(0.42, 0.2 + c.fundo * 0.7) + 0.22 * emp);
  centro.y -= 0.3 - 0.3 * emp;
  const aE = centro.clone().addScaledVector(esq, c.meia), aD = centro.clone().addScaledVector(esq, -c.meia);
  const poloE = oE.clone().addScaledVector(esq, 0.35).addScaledVector(frente, -0.15); poloE.y -= 0.4; // cotovelos para fora e para baixo
  const poloD = oD.clone().addScaledVector(esq, -0.35).addScaledVector(frente, -0.15); poloD.y -= 0.4;
  ik(ossos.bracoE, ossos.antebracoE, ossos.maoE, aE, poloE, comp.a, comp.b, st.pesoCarregar);
  ik(ossos.bracoD, ossos.antebracoD, ossos.maoD, aD, poloD, comp.a, comp.b, st.pesoCarregar);
}

function poseLeme(s, ossos, comp, suporte, st) {
  if (!s.maoLeme || !ossos.bracoE || st.pesoArma > 0.5) return;
  suporte.updateMatrixWorld(true);
  const ombro = wpos(ossos.bracoE);
  const esq = ombro.clone().sub(wpos(ossos.bracoD)).setY(0).normalize();
  const frente = new THREE.Vector3().crossVectors(esq, new THREE.Vector3(0, 1, 0));
  // o cotovelo fica para baixo, um pouco para fora e para trás
  const polo = ombro.clone().addScaledVector(esq, 0.3).addScaledVector(frente, -0.2); polo.y -= 0.45;
  ik(ossos.bracoE, ossos.antebracoE, ossos.maoE, s.maoLeme, polo, comp.a, comp.b, 1 - st.pesoArma);
  fecharEsquerda(ossos);
}

// arma na mão esquerda: só a mão esquerda fica fechada
function fecharEsquerda(ossos) {
  if (!ossos.dedosE) { ossos.dedosE = []; ossos.maoE.traverse((o) => { if (/Hand(Index|Middle|Ring|Pinky|Thumb)[123]$/.test(o.name)) ossos.dedosE.push(o); }); }
  for (const d of ossos.dedosE) d.rotation.z += /Thumb/.test(d.name) ? 0.35 : 1.2;
}

// fecha os dedos (para segurar a arma)
function fecharDedos(ossos, peso) {
  if (!ossos.dedos) { ossos.dedos = []; ossos.coluna2.traverse((o) => { if (/Hand(Index|Middle|Ring|Pinky|Thumb)[123]$/.test(o.name)) ossos.dedos.push(o); }); }
  for (const d of ossos.dedos) d.rotation.z += (/Thumb/.test(d.name) ? 0.35 : 1.2) * peso;
}

// arma solta na mão direita: só a mão direita fica fechada
function fecharDireita(ossos) {
  if (!ossos.dedosD) { ossos.dedosD = []; ossos.maoD.traverse((o) => { if (/Hand(Index|Middle|Ring|Pinky|Thumb)[123]$/.test(o.name)) ossos.dedosD.push(o); }); }
  for (const d of ossos.dedosD) d.rotation.z += /Thumb/.test(d.name) ? 0.35 : 1.2;
}

// ---------- morreu dentro do carro: solta o volante, as mãos caem no colo e o corpo tomba para a frente
function morteNoCarro(s, ossos, comp, suporte) {
  if (!(s.morteCarro >= 0) || !ossos.quadril) return;
  const t = Math.min(1, s.morteCarro / 0.7), w = t * t * (3 - 2 * t); // começa devagar e para devagar
  // o tronco e a cabeça caem para a frente e um pouco para o lado
  if (ossos.coluna) ossos.coluna.rotation.x += 0.35 * w;
  if (ossos.coluna2) { ossos.coluna2.rotation.x += 0.3 * w; ossos.coluna2.rotation.z += 0.12 * w; }
  if (ossos.pescoco) ossos.pescoco.rotation.x += 0.25 * w;
  if (ossos.cabeca) { ossos.cabeca.rotation.x += 0.5 * w; ossos.cabeca.rotation.z += 0.35 * w; }
  suporte.updateMatrixWorld(true);
  // as mãos largam o volante e caem sobre as coxas
  const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(suporte.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
  const esq = new THREE.Vector3(frente.z, 0, -frente.x);
  const quadril = wpos(ossos.quadril);
  for (const [lado, braco, antebraco, mao] of [[1, ossos.bracoE, ossos.antebracoE, ossos.maoE], [-1, ossos.bracoD, ossos.antebracoD, ossos.maoD]]) {
    const alvo = quadril.clone().addScaledVector(frente, 0.3).addScaledVector(esq, 0.17 * lado); alvo.y += 0.08;
    const polo = wpos(braco).addScaledVector(esq, 0.3 * lado).addScaledVector(frente, -0.2); polo.y -= 0.3;
    ik(braco, antebraco, mao, alvo, polo, comp.a, comp.b, w);
  }
}

// ---------- batida no carro: o tronco e a cabeça vão para a frente e voltam (sem sair do banco)
function trancoNoCarro(s, ossos) {
  const T = s.trancoCarro; if (!T) return;
  const w = Math.sin(Math.PI * Math.min(1, T.t / 0.6)) * T.forca;
  if (ossos.coluna2) ossos.coluna2.rotation.x += 0.3 * w;
  if (ossos.cabeca) ossos.cabeca.rotation.x += 0.35 * w;
}
