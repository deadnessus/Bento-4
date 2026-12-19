// O mundo de teste: só um chão plano e enorme, sem nada em cima.
// "solidos" fica vazio por enquanto; quando o mundo ganhar coisas, elas entram aqui para a física.
import * as THREE from 'three';
import { texTerra } from './texturas.js';

export const solidos = [];        // { min: Vector3, max: Vector3 }
export const malhasSolidas = [];  // para a câmera não entrar nas paredes
export const lugaresCaixas = [];  // onde ficariam caixas de itens (nenhuma por enquanto)

export function criarMundo(cena) {
  const t = texTerra();
  for (const k in t) t[k].repeat.set(400, 400);
  const mat = new THREE.MeshStandardMaterial({ ...t, roughness: 1, normalScale: new THREE.Vector2(1.4, 1.4) });
  // variação grande de cor pelo chão (manchas mais claras e mais escuras), para não se ver a textura repetindo
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vPosMundo;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vPosMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vPosMundo;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float rn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += rn(p) * a; p *= 2.03; a *= 0.5; } return s; }
      ` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float grande = fbm(vPosMundo.xz * 0.018);
        float medio = fbm(vPosMundo.xz * 0.09 + 7.0);
        diffuseColor.rgb *= mix(0.78, 1.18, grande) * mix(0.9, 1.08, medio);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.95, 0.9), smoothstep(0.55, 0.7, medio));`);
  };
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), mat);
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);
  return {};
}
