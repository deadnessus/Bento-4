// O vento (30/12/2026, pedido do dono): o capim, as plantas, os galhos secos e as folhas dos coqueiros balançam.
// O movimento é feito na placa de vídeo: cada ponto da planta anda um pouco para o lado, mais quanto mais alto
// ele está (a base fica presa no chão), com duas ondas misturadas e um ruído pela posição de cada planta, para
// elas não balançarem todas juntas. Não custa nada para o processador.
import * as THREE from 'three';

/** O relógio do vento (somado a cada quadro pelo jogo) e a direção dele. */
export const VENTO = { tempo: { value: 0 }, direcao: new THREE.Vector2(0.8, 0.6).normalize() };

/** Faz o material balançar com o vento. forca: quanto anda, por metro de altura do ponto (na medida do modelo). */
export function balancar(mat, forca = 0.1) {
  const antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (antes) antes(sh, r);
    sh.uniforms.ventoTempo = VENTO.tempo;
    sh.uniforms.ventoDir = { value: VENTO.direcao };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float ventoTempo;\nuniform vec2 ventoDir;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 vPivo = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          #ifdef USE_INSTANCING
            vPivo += instanceMatrix[3].xyz;
          #endif
          float fase = vPivo.x * 0.37 + vPivo.z * 0.23;
          float rajada = 0.6 + 0.4 * sin(ventoTempo * 0.45 + vPivo.x * 0.02);           // o vento vem em rajadas
          float onda = sin(ventoTempo * 1.9 + fase) * 0.65 + sin(ventoTempo * 3.7 + fase * 1.7) * 0.25;
          float alto = max(position.y, 0.0);
          float k = (onda + 0.55) * rajada * alto * ${forca.toFixed(4)};
          transformed.x += ventoDir.x * k;
          transformed.z += ventoDir.y * k;
          transformed.x += sin(ventoTempo * 5.3 + fase * 3.1 + position.x * 4.0) * alto * ${(forca * 0.12).toFixed(4)}; // o tremor das folhas
        }`);
  };
  const chave = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => chave() + '|vento' + forca;
  mat.needsUpdate = true;
  return mat;
}
