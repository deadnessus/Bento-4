// Efeitos de lente, depois de desenhar a cena (entram na fila de efeitos de src/graficos.js):
// - Profundidade de campo: o que está a mais do dobro da distância do ponto da mira fica desfocado, como numa câmera
//   de verdade. O foco segue sozinho a distância do que está no meio da tela (o centro da mira).
//   O que está perto (o personagem, as mãos) nunca desfoca.
// - Desfoque de movimento: quando a câmera gira rápido, a imagem borra na direção do giro.
//   Usa a distância de cada ponto e a câmera do quadro anterior para saber quanto cada ponto andou na tela.
//   Perto da câmera não borra (o personagem anda junto com ela).
// Para os dois, um passo copia a distância de cada ponto (a profundidade) para uma imagem só dele, logo
// depois de desenhar a cena.
import * as THREE from 'three';
import { ShaderPass } from '../vendor/three-extras.min.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';

export function criarLente(camera) {
  const CONFIG = { foco: true, movimento: true, forcaFoco: 0.35, forcaMovimento: 1 }; // (01/01/2027) o fundo quase nítido, como na foto de referência
  const prof = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false });
  prof.texture.minFilter = prof.texture.magFilter = THREE.NearestFilter;

  // ---- passo 1: copia a profundidade (distância até a câmera, em metros) para a imagem "prof"
  const matProf = new THREE.ShaderMaterial({
    uniforms: { tProfundidade: { value: null }, perto: { value: 0.1 }, longe: { value: 1000 } },
    vertexShader: VERT,
    fragmentShader: `#include <packing>
      uniform sampler2D tProfundidade; uniform float perto, longe; varying vec2 vUv;
      void main(){ float d = texture2D(tProfundidade, vUv).x; gl_FragColor = vec4(-perspectiveDepthToViewZ(d, perto, longe), 0.0, 0.0, 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  const cenaQuad = new THREE.Scene(), camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  cenaQuad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matProf));
  const passeProf = {
    enabled: true, needsSwap: false, clear: false, renderToScreen: false, isPass: true,
    setSize(w, h) { prof.setSize(w, h); },
    render(renderer, escrever, ler) {
      if (!ler.depthTexture) return;
      matProf.uniforms.tProfundidade.value = ler.depthTexture;
      matProf.uniforms.perto.value = camera.near; matProf.uniforms.longe.value = camera.far;
      const antes = renderer.getRenderTarget();
      renderer.setRenderTarget(prof); renderer.render(cenaQuad, camQuad); renderer.setRenderTarget(antes);
    },
    dispose() { prof.dispose(); },
  };

  // ---- passo 2: profundidade de campo (desfoca o que está longe do foco)
  const foco = new ShaderPass({
    defines: { AMOSTRAS: 16 },
    uniforms: { tDiffuse: { value: null }, tProf: { value: prof.texture }, pixel: { value: new THREE.Vector2(1, 1) },
      forca: { value: 1 }, raioMax: { value: 7 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tDiffuse, tProf; uniform vec2 pixel; uniform float forca, raioMax; varying vec2 vUv;
      // desfoque: começa no dobro da distância do foco (nunca a menos de 15 m) e cresce devagar
      // (02/01/2027, a direção de arte do dono) e o que está muito perto da câmera (a traseira da arma, o painel do carro) também
      float borrao(float z, float f) { float ini = max(f * 2.0, 15.0); float longe = clamp((z - ini) / (f * 4.0 + 40.0), 0.0, 1.0); float perto = clamp((0.42 - z) / 0.3, 0.0, 1.0) * 0.55; return max(longe, perto); }
      void main(){
        // o foco: a distância do que está no meio da tela (a média de 5 pontos em volta da mira)
        float f = 0.0;
        f += texture2D(tProf, vec2(0.5)).r; f += texture2D(tProf, vec2(0.49, 0.5)).r; f += texture2D(tProf, vec2(0.51, 0.5)).r;
        f += texture2D(tProf, vec2(0.5, 0.49)).r; f += texture2D(tProf, vec2(0.5, 0.51)).r; f = min(f / 5.0, 400.0);
        float z = texture2D(tProf, vUv).r;
        float r = borrao(z, f) * raioMax * forca;
        vec4 base = texture2D(tDiffuse, vUv);
        if (r < 0.5) { gl_FragColor = base; return; }
        vec3 soma = base.rgb; float peso = 1.0;
        for (int i = 0; i < AMOSTRAS; i++) {
          // pontos num disco (espiral de Vogel)
          float k = float(i) + 0.5, ang = k * 2.39996, raio = sqrt(k / float(AMOSTRAS)) * r;
          vec2 uv = vUv + vec2(cos(ang), sin(ang)) * raio * pixel;
          float zv = texture2D(tProf, uv).r;
          // um vizinho que está mais perto (e nítido) não espalha a cor dele no fundo borrado
          float w = zv < z ? borrao(zv, f) : 1.0;
          soma += texture2D(tDiffuse, uv).rgb * w; peso += w;
        }
        gl_FragColor = vec4(soma / peso, base.a);
      }`,
  });

  // ---- passo 3: desfoque de movimento (pelo quanto cada ponto andou na tela desde o quadro anterior)
  const movimento = new ShaderPass({
    defines: { AMOSTRAS: 8 },
    uniforms: { tDiffuse: { value: null }, tProf: { value: prof.texture }, forca: { value: 0 },
      projInv: { value: new THREE.Matrix4() }, camMundo: { value: new THREE.Matrix4() }, anterior: { value: new THREE.Matrix4() } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tDiffuse, tProf; uniform float forca; uniform mat4 projInv, camMundo, anterior; varying vec2 vUv;
      void main(){
        vec4 base = texture2D(tDiffuse, vUv);
        float z = texture2D(tProf, vUv).r;
        if (forca <= 0.0 || z < 4.0) { gl_FragColor = base; return; }
        // de onde veio este ponto: posição no mundo agora -> na tela do quadro anterior
        vec4 v = projInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dirV = normalize(v.xyz / v.w);
        vec3 pV = dirV * (z / max(-dirV.z, 0.0001));
        vec4 pm = camMundo * vec4(pV, 1.0);
        vec4 a = anterior * pm; vec2 uvAntes = a.xy / a.w * 0.5 + 0.5;
        vec2 vel = (vUv - uvAntes) * forca * smoothstep(4.0, 10.0, z);
        float l = length(vel); if (l > 0.05) vel *= 0.05 / l;   // no máximo 5% da tela
        if (l < 0.0015) { gl_FragColor = base; return; }
        vec3 soma = base.rgb;
        for (int i = 1; i < AMOSTRAS; i++) soma += texture2D(tDiffuse, vUv - vel * (float(i) / float(AMOSTRAS - 1) - 0.5)).rgb;
        gl_FragColor = vec4(soma / float(AMOSTRAS), base.a);
      }`,
  });
  for (const p of [foco, movimento]) {
    p.material.depthTest = false; p.material.depthWrite = false;
    p.uniforms.tProf.value = prof.texture; // o ShaderPass copia os parâmetros e perde a imagem de um alvo de desenho: liga de novo aqui
  }

  const anterior = new THREE.Matrix4(), ultimo = { pos: new THREE.Vector3(), ok: false };
  return {
    passeProf, foco, movimento, config: CONFIG, profundidade: prof.texture,
    // amostras: menos no celular
    qualidade(nFoco, nMov) { foco.material.defines.AMOSTRAS = nFoco; movimento.material.defines.AMOSTRAS = nMov; foco.material.needsUpdate = movimento.material.needsUpdate = true; },
    tamanho(w, h, pr) { foco.uniforms.pixel.value.set(1 / (w * pr), 1 / (h * pr)); foco.uniforms.raioMax.value = 5 * pr; },
    // antes de desenhar: a câmera de agora e a do quadro anterior
    antes(dt) {
      foco.uniforms.forca.value = CONFIG.foco ? CONFIG.forcaFoco : 0;
      const u = movimento.uniforms;
      u.projInv.value.copy(camera.projectionMatrixInverse); u.camMundo.value.copy(camera.matrixWorld);
      // a câmera anterior sem o andar (só o giro): o personagem anda junto com a câmera e não deve borrar
      const giro = new THREE.Matrix4().extractRotation(anterior.clone().invert()); // rotação do quadro anterior
      if (ultimo.ok && CONFIG.movimento) {
        const t = new THREE.Matrix4().copy(giro).setPosition(camera.position);
        u.anterior.value.multiplyMatrices(camera.projectionMatrix, t.invert());
        u.forca.value = CONFIG.forcaMovimento * Math.min(1, (1 / 60) / Math.max(dt, 1 / 240)); // o mesmo borrão em qualquer velocidade de quadros
      } else u.forca.value = 0;
    },
    depois() { anterior.copy(camera.matrixWorldInverse); ultimo.ok = true; },
  };
}
