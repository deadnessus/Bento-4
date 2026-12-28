// Reflexo planar: a superfície (a água do lago) mostra o mundo espelhado de verdade.
// Antes de desenhar a superfície, o jogo desenha o mundo mais uma vez numa imagem, visto de uma câmera
// espelhada abaixo do plano (como o "Reflector" dos exemplos do three.js). Depois o material mistura
// essa imagem na superfície: mais reflexo quando se olha de lado (como na água de verdade), menos quando
// se olha de cima, com uma ondulação leve.
// Para não pesar: a imagem é menor que a tela, só é feita quando a superfície aparece na tela e a câmera
// está a menos de 220 m, uma vez por quadro, sem refazer as sombras, e desliga na qualidade "baixo".
import * as THREE from 'three';

/**
 * Liga o reflexo planar numa malha plana e horizontal (virada para cima).
 * @param {THREE.Mesh} malha   a superfície (a água)
 * @param {object} op          resolucao (lado da imagem, em pixels), forca (0 a 1), ligado() (pode desligar)
 */
export function reflexoPlanar(malha, { resolucao = 512, forca = 0.85, ligado = () => true, seguirCamera = false } = {}) {
  const alvo = new THREE.WebGLRenderTarget(resolucao, resolucao, { type: THREE.HalfFloatType }); // guarda o céu claro sem cortar
  const camEspelho = new THREE.PerspectiveCamera();
  const matTextura = new THREE.Matrix4();
  const normal = new THREE.Vector3(0, 1, 0), ponto = new THREE.Vector3(), camPos = new THREE.Vector3();
  const olhar = new THREE.Vector3(), alvoOlhar = new THREE.Vector3(), rot = new THREE.Matrix4();
  const plano = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4();
  const unis = { tReflexo: { value: alvo.texture }, matReflexo: { value: matTextura }, forcaReflexo: { value: 0 }, tempoReflexo: { value: 0 } };
  let desenhando = false, ultimo = -1;

  // ---- o material da superfície ganha o reflexo
  const mat = malha.material;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, unis);
    sh.vertexShader = 'uniform mat4 matReflexo;\nvarying vec4 vReflexo;\nvarying vec3 vPosReflexo;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vec4 rpMundo = modelMatrix * vec4(transformed, 1.0);\n  vReflexo = matReflexo * rpMundo;\n  vPosReflexo = rpMundo.xyz;');
    sh.fragmentShader = 'uniform sampler2D tReflexo;\nuniform float forcaReflexo;\nuniform float tempoReflexo;\nvarying vec4 vReflexo;\nvarying vec3 vPosReflexo;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      if (forcaReflexo > 0.0) {
        vec4 rc = vReflexo;
        // ondulação leve: o reflexo treme um pouco, como água parada com vento fraco
        rc.xy += vec2(sin(vPosReflexo.x * 1.7 + tempoReflexo * 1.3) + sin(vPosReflexo.z * 3.1 - tempoReflexo * 0.9),
                      cos(vPosReflexo.z * 1.9 + tempoReflexo * 1.1) + cos(vPosReflexo.x * 2.7 + tempoReflexo * 0.7)) * 0.002 * rc.w;
        rc.xy += normal.xy * 0.05 * rc.w; // o mapa de normais entorta o reflexo nas ondinhas
        vec3 refl = texture2DProj(tReflexo, rc).rgb;
        refl = min(refl, vec3(1.3)); // o sol refletido brilha, mas sem ofuscar a tela toda
        // mais reflexo olhando de lado (Fresnel), menos olhando de cima
        float fr = 0.2 + 0.8 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
        outgoingLight = mix(outgoingLight, refl, fr * forcaReflexo);
        diffuseColor.a = mix(diffuseColor.a, 1.0, fr * 0.7 * forcaReflexo);
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'reflexo-planar';
  mat.needsUpdate = true;

  // ---- antes de desenhar a superfície: desenha o mundo espelhado
  malha.onBeforeRender = (renderer, cena, camera) => {
    if (desenhando) return;
    const agora = performance.now();
    unis.tempoReflexo.value = agora / 1000;
    if (mat.normalMap) mat.normalMap.offset.set(agora * 0.000012, agora * 0.000007); // as ondinhas andam devagar
    malha.getWorldPosition(ponto);
    camPos.setFromMatrixPosition(camera.matrixWorld);
    if (seguirCamera) { ponto.x = camPos.x; ponto.z = camPos.z; } // o mar é enorme: o ponto do plano fica embaixo da câmera
    const ok = ligado(camPos) && camPos.y > ponto.y + 0.05 && camPos.distanceTo(ponto) < 220;
    unis.forcaReflexo.value = ok ? forca : 0;
    if (!ok || agora - ultimo < 8) return; // uma vez por quadro (os efeitos desenham a cena mais de uma vez)
    ultimo = agora;

    // a câmera espelhada (abaixo do plano, olhando para o espelho do ponto para onde a câmera olha)
    olhar.subVectors(ponto, camPos).reflect(normal).negate().add(ponto);
    rot.extractRotation(camera.matrixWorld);
    alvoOlhar.set(0, 0, -1).applyMatrix4(rot).add(camPos);
    alvoOlhar.subVectors(ponto, alvoOlhar).reflect(normal).negate().add(ponto);
    camEspelho.position.copy(olhar);
    camEspelho.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
    camEspelho.lookAt(alvoOlhar);
    camEspelho.far = camera.far; camEspelho.near = camera.near;
    camEspelho.updateMatrixWorld();
    camEspelho.projectionMatrix.copy(camera.projectionMatrix);

    // a matriz que leva um ponto do mundo para a imagem do reflexo
    matTextura.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    matTextura.multiply(camEspelho.projectionMatrix).multiply(camEspelho.matrixWorldInverse);

    // corta tudo que está abaixo da água (plano de corte oblíquo na projeção)
    plano.setFromNormalAndCoplanarPoint(normal, ponto).applyMatrix4(camEspelho.matrixWorldInverse);
    clip.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant);
    const pm = camEspelho.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + pm[8]) / pm[0], (Math.sign(clip.y) + pm[9]) / pm[5], -1, (1 + pm[10]) / pm[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    pm[2] = clip.x; pm[6] = clip.y; pm[10] = clip.z + 1 - 0.003; pm[14] = clip.w;

    // desenha (sem a própria superfície e sem refazer as sombras)
    desenhando = true;
    const antesAlvo = renderer.getRenderTarget(), antesSombra = renderer.shadowMap.autoUpdate, antesXr = renderer.xr.enabled;
    malha.visible = false; renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false;
    renderer.setRenderTarget(alvo);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(cena, camEspelho);
    renderer.setRenderTarget(antesAlvo);
    malha.visible = true; renderer.shadowMap.autoUpdate = antesSombra; renderer.xr.enabled = antesXr;
    desenhando = false;
  };
  return { alvo, camEspelho };
}
