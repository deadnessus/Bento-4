// Personagem 3D realista (arquivo modelos/personagem.glb), com movimentos gravados de gente de verdade:
// parado, andar e correr. Agachar e pular são feitos aqui, dobrando os ossos do esqueleto.
// O modelo é o "Vanguard" do Mixamo (Adobe), o mesmo usado nos exemplos do Three.js.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three-extras.min.js';

const ALTURA = 1.8;
// velocidade (m/s) em que cada movimento gravado fica com os pés "grudados" no chão
const VEL_ANDAR = 1.55, VEL_CORRER = 5.4;

export function carregarModelo(url) {
  return new Promise((ok, erro) => {
    new GLTFLoader().load(url, (gltf) => {
      const cena = gltf.scene;
      cena.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          o.frustumCulled = false; // a malha com esqueleto pode sumir errado nas bordas da tela
          if (o.material) { o.material.envMapIntensity = 1; o.material.roughness = 0.85; }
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
      const acoes = {};
      for (const clip of gltf.animations) acoes[clip.name] = mixer.clipAction(clip);
      for (const nome of ['Idle', 'Walk', 'Run']) { const a = acoes[nome]; if (a) { a.play(); a.setEffectiveWeight(nome === 'Idle' ? 1 : 0); } }

      const osso = (n) => cena.getObjectByName('mixamorig' + n);
      const ossos = {
        quadril: osso('Hips'), coluna: osso('Spine'), coluna2: osso('Spine2'), cabeca: osso('Head'),
        coxaE: osso('LeftUpLeg'), coxaD: osso('RightUpLeg'), canelaE: osso('LeftLeg'), canelaD: osso('RightLeg'),
        bracoE: osso('LeftArm'), bracoD: osso('RightArm'), antebracoD: osso('RightForeArm'),
      };
      ok({ raiz: suporte, mixer, acoes, ossos, escala: esc, atualizar: (dt, s) => atualizar(dt, s, mixer, acoes, ossos, esc) });
    }, undefined, erro);
  });
}

// s = { vel, noChao, agachado (0..1), correndo, mirando, olharCima, arremesso (0..1), giro (rad/s) }
// "st" guarda valores que mudam aos poucos, para nada dar tranco.
const st = { fase: 0, ar: 0, mira: 0, incl: 0, ritmoAr: 1 };
const chegar = (atual, alvo, rapidez, dt) => atual + (alvo - atual) * (1 - Math.exp(-rapidez * dt));

function atualizar(dt, s, mixer, acoes, ossos) {
  const v = s.vel;
  const andar = acoes.Walk, correr = acoes.Run, parado = acoes.Idle;
  // quanto de cada movimento (parado / andar / correr), conforme a velocidade
  const mov = Math.min(1, v / 1.0);                                        // 0 parado ... 1 em movimento
  const tCorrer = Math.min(1, Math.max(0, (v - 2.2) / (VEL_CORRER - 2.2))); // 0 andando ... 1 correndo
  const pesos = [[parado, 1 - mov], [andar, mov * (1 - tCorrer)], [correr, mov * tCorrer]];
  for (const [a, alvo] of pesos) if (a) a.setEffectiveWeight(chegar(a.getEffectiveWeight(), alvo, 6, dt));

  // passos sincronizados: andar e correr usam a mesma "fase" do passo, então a troca não embaralha as pernas
  if (andar && correr) {
    const dA = andar.getClip().duration, dC = correr.getClip().duration;
    const passoA = VEL_ANDAR * dA, passoC = VEL_CORRER * dC;          // distância de um ciclo de passos
    const passo = passoA + (passoC - passoA) * tCorrer;
    const minimo = (1 - tCorrer) / dA * 0.6 + tCorrer / dC * 0.6;      // nunca fica em câmera lenta demais
    st.fase = (st.fase + Math.max(minimo, v / passo) * dt * (s.agachado > 0.5 ? 0.8 : 1)) % 1;
    andar.timeScale = 0; correr.timeScale = 0;
    andar.time = st.fase * dA; correr.time = st.fase * dC;
  }
  // no ar o movimento quase para (de forma suave)
  st.ar = chegar(st.ar, s.noChao ? 0 : 1, s.noChao ? 14 : 7, dt);
  mixer.update(dt * (1 - st.ar * 0.7));

  // ---- ajustes por cima do movimento gravado (dobrando ossos)
  const ag = s.agachado;
  if (ag > 0.01 && ossos.quadril) {
    ossos.quadril.position.z -= 38 * ag;               // desce o quadril (o esqueleto do Mixamo usa centímetros)
    for (const c of [ossos.coxaE, ossos.coxaD]) if (c) c.rotation.x -= 1.15 * ag;
    for (const c of [ossos.canelaE, ossos.canelaD]) if (c) c.rotation.x += 1.7 * ag;
    if (ossos.coluna) ossos.coluna.rotation.x += 0.45 * ag;
  }
  if (st.ar > 0.01) { // encolhe as pernas no pulo, aos poucos
    const a = st.ar;
    if (ossos.coxaE) ossos.coxaE.rotation.x -= 0.6 * a; if (ossos.canelaE) ossos.canelaE.rotation.x += 0.9 * a;
    if (ossos.coxaD) ossos.coxaD.rotation.x -= 0.2 * a; if (ossos.canelaD) ossos.canelaD.rotation.x += 0.45 * a;
  }
  // inclina o corpo para dentro da curva (mais quando corre)
  st.incl = chegar(st.incl, Math.max(-0.22, Math.min(0.22, -(s.giro || 0) * v * 0.035)), 6, dt);
  if (ossos.quadril) ossos.quadril.rotation.y += st.incl;
  if (ossos.coluna) ossos.coluna.rotation.z -= st.incl * 0.6;
  // a cabeça e o peito acompanham para onde a câmera olha
  if (ossos.coluna2) ossos.coluna2.rotation.x -= s.olharCima * 0.35;
  if (ossos.cabeca) ossos.cabeca.rotation.x -= s.olharCima * 0.4;
  // braço direito: mirar e jogar a bola, entrando e saindo devagar
  st.mira = chegar(st.mira, s.mirando ? 1 : 0, 10, dt);
  if (ossos.bracoD) {
    ossos.bracoD.rotation.x -= (1.3 + s.olharCima) * st.mira; ossos.bracoD.rotation.z += 0.4 * st.mira;
    if (s.arremesso > 0) {
      const p = 1 - s.arremesso / 0.3;                 // 0 começo ... 1 fim do arremesso
      const env = Math.sin(p * Math.PI);
      ossos.bracoD.rotation.z += 1.1 * env;
      ossos.bracoD.rotation.x -= 2.0 * env * (1.2 - p);
    }
  }
}
