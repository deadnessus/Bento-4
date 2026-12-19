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

// s = { vel, noChao, agachado (0..1), correndo, mirando, olharCima, arremesso (0..1) }
function atualizar(dt, s, mixer, acoes, ossos) {
  const v = s.vel;
  // mistura dos movimentos conforme a velocidade
  let pParado = 0, pAndar = 0, pCorrer = 0;
  if (v < 0.15) pParado = 1;
  else if (v < VEL_ANDAR * 1.6) { const t = Math.min(1, v / 0.9); pParado = 1 - t; pAndar = t; }
  else { const t = Math.min(1, (v - VEL_ANDAR * 1.6) / (VEL_CORRER - VEL_ANDAR * 1.6)); pAndar = 1 - t; pCorrer = t; }
  const suave = 1 - Math.exp(-10 * dt);
  for (const [nome, alvo] of [['Idle', pParado], ['Walk', pAndar], ['Run', pCorrer]]) {
    const a = acoes[nome]; if (!a) continue;
    a.setEffectiveWeight(a.getEffectiveWeight() + (alvo - a.getEffectiveWeight()) * suave);
  }
  // andar e correr no ritmo certo (pés não escorregam)
  const ritmo = Math.max(0.5, Math.min(1.8, v / (pCorrer > 0.5 ? VEL_CORRER : VEL_ANDAR)));
  if (acoes.Walk) acoes.Walk.timeScale = ritmo;
  if (acoes.Run) acoes.Run.timeScale = Math.max(0.6, Math.min(1.5, v / VEL_CORRER));
  // agachado e no ar o movimento fica mais lento
  mixer.update(dt * (s.agachado > 0.5 ? 0.7 : 1) * (s.noChao ? 1 : 0.35));

  // ---- ajustes por cima do movimento gravado (dobrando ossos)
  const ag = s.agachado;
  if (ag > 0.01 && ossos.quadril) {
    ossos.quadril.position.z -= 38 * ag;               // desce o quadril (o esqueleto do Mixamo usa centímetros)
    for (const c of [ossos.coxaE, ossos.coxaD]) if (c) c.rotation.x -= 1.15 * ag;
    for (const c of [ossos.canelaE, ossos.canelaD]) if (c) c.rotation.x += 1.7 * ag;
    if (ossos.coluna) ossos.coluna.rotation.x += 0.45 * ag;
  }
  if (!s.noChao) { // encolhe as pernas no pulo
    if (ossos.coxaE) ossos.coxaE.rotation.x -= 0.7; if (ossos.canelaE) ossos.canelaE.rotation.x += 1.0;
    if (ossos.coxaD) ossos.coxaD.rotation.x -= 0.25; if (ossos.canelaD) ossos.canelaD.rotation.x += 0.5;
  }
  // a cabeça e o peito acompanham para onde a câmera olha
  if (ossos.coluna2) ossos.coluna2.rotation.x -= s.olharCima * 0.35;
  if (ossos.cabeca) ossos.cabeca.rotation.x -= s.olharCima * 0.4;
  // braço direito: mirar (aponta para frente) e jogar a bola
  if (ossos.bracoD) {
    if (s.arremesso > 0) { ossos.bracoD.rotation.z += 1.2; ossos.bracoD.rotation.x -= 1.5 - (0.3 - s.arremesso) * 5; }
    else if (s.mirando) { ossos.bracoD.rotation.x -= 1.3 + s.olharCima; ossos.bracoD.rotation.z += 0.4; }
  }
}
