// Reflexos em espaço de tela (SSR): as superfícies lisas (a tinta com verniz dos carros e as poças d'água)
// refletem o que já está na tela. Para cada ponto liso, o efeito "atira um raio" na direção do reflexo,
// andando pela imagem, até achar algo que está mais perto da câmera que o raio (o que o raio bateu).
// O que está fora da tela não aparece no reflexo: aí fica o reflexo do céu da luz baseada em imagem.
// Quais coisas refletem: as marcadas com marcar(objeto, forca). Elas são desenhadas numa imagem à parte
// (a "máscara", com a direção da superfície, a força do reflexo e a distância).
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const CAMADAS = { fraco: 5, forte: 6 }; // carros (verniz) e poças

export function criarSSR(cena, camera, profundidade) {
  const CONFIG = { ligado: true, forca: 1 };
  const masc = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const matMasc = new THREE.ShaderMaterial({
    uniforms: { forca: { value: 1 } },
    vertexShader: `varying vec3 vN; varying float vZ;
      void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float forca; varying vec3 vN; varying float vZ;
      void main(){ vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(n.xy, forca, vZ); }`,
  });

  const matSSR = new THREE.ShaderMaterial({
    defines: { PASSOS: 28 },
    uniforms: { tDiffuse: { value: null }, tProf: { value: profundidade }, tMasc: { value: masc.texture },
      proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() }, forcaGeral: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tDiffuse, tProf, tMasc; uniform mat4 proj, projInv; uniform float forcaGeral; varying vec2 vUv;
      vec2 naTela(vec3 p) { vec4 c = proj * vec4(p, 1.0); return c.xy / c.w * 0.5 + 0.5; }
      void main(){
        vec4 base = texture2D(tDiffuse, vUv);
        vec4 m = texture2D(tMasc, vUv);
        float z = texture2D(tProf, vUv).r;
        // só onde a coisa lisa é a que aparece (não está atrás de outra)
        if (forcaGeral <= 0.0 || m.z <= 0.0 || abs(m.w - z) > 0.03 * z + 0.08) { gl_FragColor = base; return; }
        vec4 v = projInv * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 dir = normalize(v.xyz / v.w);
        vec3 P = dir * (z / max(-dir.z, 0.0001));
        vec3 N = normalize(vec3(m.xy, sqrt(max(0.0, 1.0 - dot(m.xy, m.xy)))));
        vec3 R = normalize(reflect(dir, N));
        float passo = 0.15 + z * 0.015;
        vec3 p = P + N * 0.03, antes = p;
        vec2 acerto = vec2(-1.0);
        for (int i = 0; i < PASSOS; i++) {
          antes = p; p += R * passo; passo *= 1.1;
          if (p.z > -0.05) break;                                    // foi para trás da câmera
          vec2 uv = naTela(p);
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
          float zc = texture2D(tProf, uv).r, zr = -p.z;
          if (zr > zc && zr - zc < passo * 2.0 + 0.3) {
            // achou: chega mais perto do ponto exato (busca pela metade)
            vec3 a = antes, b = p;
            for (int j = 0; j < 5; j++) { vec3 meio = (a + b) * 0.5; vec2 um = naTela(meio); if (-meio.z > texture2D(tProf, um).r) b = meio; else a = meio; }
            acerto = naTela(b); break;
          }
        }
        if (acerto.x < 0.0) { gl_FragColor = base; return; }
        vec3 refl = texture2D(tDiffuse, acerto).rgb;
        // some aos poucos perto da beira da tela e quando o reflexo vem na direção da câmera
        float borda = smoothstep(0.0, 0.08, acerto.x) * smoothstep(1.0, 0.92, acerto.x) * smoothstep(0.0, 0.08, acerto.y) * smoothstep(1.0, 0.92, acerto.y);
        float volta = 1.0 - smoothstep(-0.2, 0.3, R.z);
        float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, -dir), 0.0), 5.0);
        float k = m.z * borda * volta * mix(fres, 1.0, 0.35) * forcaGeral;
        gl_FragColor = vec4(mix(base.rgb, refl, clamp(k, 0.0, 1.0)), base.a);
      }`,
    depthTest: false, depthWrite: false,
  });
  matSSR.uniforms.tProf.value = profundidade; matSSR.uniforms.tMasc.value = masc.texture;
  const cenaQuad = new THREE.Scene(), camQuad = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  cenaQuad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), matSSR));
  const limpa = new THREE.Color(0, 0, 0);

  const passe = {
    enabled: true, needsSwap: true, clear: false, renderToScreen: false, isPass: true,
    setSize(w, h) { masc.setSize(w, h); },
    render(renderer, escrever, ler) {
      matSSR.uniforms.tDiffuse.value = ler.texture;
      matSSR.uniforms.forcaGeral.value = CONFIG.ligado ? CONFIG.forca : 0;
      matSSR.uniforms.proj.value.copy(camera.projectionMatrix); matSSR.uniforms.projInv.value.copy(camera.projectionMatrixInverse);
      if (CONFIG.ligado) {
        // a máscara: só as coisas lisas, com a força de cada camada
        const antesAlvo = renderer.getRenderTarget(), antesCamadas = camera.layers.mask, antesOver = cena.overrideMaterial;
        const antesSombra = renderer.shadowMap.autoUpdate, antesLimpa = renderer.getClearColor(new THREE.Color()), antesAlfa = renderer.getClearAlpha(), antesAuto = renderer.autoClear;
        renderer.shadowMap.autoUpdate = false; cena.overrideMaterial = matMasc;
        renderer.setRenderTarget(masc); renderer.setClearColor(limpa, 0); renderer.clear();
        renderer.autoClear = false;
        for (const [camada, forca] of [[CAMADAS.fraco, 0.45], [CAMADAS.forte, 0.95]]) {
          camera.layers.set(camada); matMasc.uniforms.forca.value = forca; matMasc.uniformsNeedUpdate = true;
          renderer.render(cena, camera);
        }
        camera.layers.mask = antesCamadas; cena.overrideMaterial = antesOver; renderer.autoClear = antesAuto;
        renderer.setClearColor(antesLimpa, antesAlfa); renderer.shadowMap.autoUpdate = antesSombra; renderer.setRenderTarget(antesAlvo);
      }
      renderer.setRenderTarget(this.renderToScreen ? null : escrever);
      renderer.render(cenaQuad, camQuad);
    },
    dispose() { masc.dispose(); },
  };

  return {
    passe, config: CONFIG,
    qualidade(passos) { matSSR.defines.PASSOS = passos; matSSR.needsUpdate = true; },
    /** marca um objeto (e o que está dentro dele) como liso: 'fraco' (verniz) ou 'forte' (espelho d'água) */
    marcar(obj, tipo = 'fraco') { obj.traverse((o) => { if (o.isMesh) o.layers.enable(CAMADAS[tipo]); }); },
  };
}

/** Poças d'água rasas no caminho (lisas: refletem pelos reflexos em espaço de tela). */
export function criarPocas(cena, ssr, altura = () => 0, lugares = null) {
  const LUGARES = lugares || [[2.5, -7, 2.2], [-2, -21, 3.0], [1.5, -38, 2.4], [-1.5, -54, 3.4], [9, 12, 2.0], [-10, 16, 2.6]];
  const mat = new THREE.MeshPhysicalMaterial({ color: 0x2a2622, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.88, envMapIntensity: 1.2 });
  const pocas = [];
  for (const [x, z, r] of LUGARES) {
    // contorno torto (cada poça é diferente)
    const forma = new THREE.Shape(), N = 28;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const rr = r * (0.75 + 0.18 * Math.sin(a * 2 + x) + 0.1 * Math.sin(a * 5 + z));
      const px = Math.cos(a) * rr, pz = Math.sin(a) * rr * 0.7;
      if (i === 0) forma.moveTo(px, pz); else forma.lineTo(px, pz);
    }
    const g = new THREE.ShapeGeometry(forma); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, altura(x, z) + 0.025, z); m.rotation.y = x * 0.7; m.receiveShadow = true; m.renderOrder = 1;
    cena.add(m); ssr.marcar(m, 'forte'); pocas.push(m);
  }
  return pocas;
}
