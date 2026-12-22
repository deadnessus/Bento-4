// Um soldado de hoje em dia (farda camuflada, capacete, óculos escuros e colete), só de enfeite: fica parado,
// respirando, e não faz nada. Não ataca, não leva tiro (a bala passa) e só serve de "parede" para quem esbarra nele.
// O modelo é o "Military_Male_03" dos Microsoft Rocketbox Avatars (licença MIT), com o movimento
// "m_idle_breathe_01" do mesmo pacote (modelos/soldado.glb; veja modelos/LEIA.txt).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three-extras.min.js';

export const PESSOA = { x: 6, z: 12.5 };

export function criarPessoa(cena, solidos) {
  const P = PESSOA;
  // a caixa para esbarrar (fica no lugar mesmo antes de o modelo carregar)
  solidos.push({ min: new THREE.Vector3(P.x - 0.25, 0, P.z - 0.25), max: new THREE.Vector3(P.x + 0.25, 1.7, P.z + 0.25) });
  let mixer = null;
  return {
    carregar() {
      return new GLTFLoader().loadAsync('modelos/soldado.glb').then((gltf) => {
        const g = gltf.scene;
        g.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true; o.receiveShadow = true;
          o.frustumCulled = false; // a malha com esqueleto pode sumir errado nas bordas da tela
        });
        const caixa = new THREE.Box3().setFromObject(g);
        const ponto = new THREE.Group(); ponto.add(g);
        g.position.y = -caixa.min.y;                   // os pés no chão
        ponto.position.set(P.x, 0, P.z);
        // o modelo olha para +z; vira para onde o jogador começa
        ponto.rotation.y = Math.atan2(0 - P.x, 10 - P.z);
        cena.add(ponto);
        mixer = new THREE.AnimationMixer(g);
        const parada = gltf.animations.find((a) => a.name === 'Parada') || gltf.animations[0];
        if (parada) { const a = mixer.clipAction(parada); a.play(); a.time = Math.random() * parada.duration; }
      });
    },
    atualizar(dt) { if (mixer) mixer.update(dt); },
  };
}
