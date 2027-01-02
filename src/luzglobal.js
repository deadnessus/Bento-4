// Iluminação global e luz volumétrica (efeitos de tela, depois de desenhar a cena):
// - Iluminação global (na tela): a luz que bate numa coisa rebate e ilumina o que está perto, com a cor
//   dela (o tijolo do prédio avermelha o chão em volta, o carro verde esverdeia o chão do lado).
//   Para cada ponto, o efeito olha em várias direções em volta dele, acha o que está ali na tela e soma
//   a cor desse vizinho como luz.
// - Luz volumétrica: o ar do deserto tem poeira, e a luz do sol aparece nela. Para cada ponto da tela,
//   o efeito anda pelo ar da câmera até a coisa e, em cada passo, pergunta ao mapa de sombras se o sol
//   chega ali. Onde chega, o ar brilha; na sombra de uma torre ou do prédio, não: aparecem faixas de luz
//   e de sombra no ar, mais fortes olhando para o lado do sol.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const POSICAO = `
  uniform mat4 projInv;
  vec3 posVista(vec2 uv, float z) { vec4 v = projInv * vec4(uv * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(v.xyz / v.w); return d * (z / max(-d.z, 0.0001)); }
  float acaso(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

function semPerdas(pass, prof) {
  pass.material.depthTest = false; pass.material.depthWrite = false;
  pass.uniforms.tProf.value = prof; // o ShaderPass perde a imagem de um alvo de desenho ao copiar os parâmetros
}

/** Iluminação global na tela (luz rebatida, com a cor das coisas em volta). */
export function criarGI(ShaderPass, camera, prof) {
  const CONFIG = { ligado: true, forca: 0.9 };
  const gi = new ShaderPass({
    defines: { DIRECOES: 8, PASSOS: 6 },
    uniforms: { tDiffuse: { value: null }, tProf: { value: prof }, projInv: { value: new THREE.Matrix4() }, proj: { value: new THREE.Matrix4() },
      pixel: { value: new THREE.Vector2(1, 1) }, forca: { value: 0 }, tempo: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `
      uniform sampler2D tDiffuse, tProf; uniform mat4 proj; uniform vec2 pixel; uniform float forca, tempo; varying vec2 vUv;
      ${POSICAO}
      vec2 naTela(vec3 p) { vec4 c = proj * vec4(p, 1.0); return c.xy / c.w * 0.5 + 0.5; }
      void main(){
        vec4 base = texture2D(tDiffuse, vUv);
        float z = texture2D(tProf, vUv).r;
        if (forca <= 0.0 || z > 120.0) { gl_FragColor = base; return; }
        // a direção da superfície, pelas distâncias dos vizinhos (o lado mais parecido, para não errar nas bordas)
        vec3 P = posVista(vUv, z);
        vec3 px1 = posVista(vUv + vec2(pixel.x, 0.0), texture2D(tProf, vUv + vec2(pixel.x, 0.0)).r) - P;
        vec3 px2 = P - posVista(vUv - vec2(pixel.x, 0.0), texture2D(tProf, vUv - vec2(pixel.x, 0.0)).r);
        vec3 py1 = posVista(vUv + vec2(0.0, pixel.y), texture2D(tProf, vUv + vec2(0.0, pixel.y)).r) - P;
        vec3 py2 = P - posVista(vUv - vec2(0.0, pixel.y), texture2D(tProf, vUv - vec2(0.0, pixel.y)).r);
        vec3 dx = abs(px1.z) < abs(px2.z) ? px1 : px2, dy = abs(py1.z) < abs(py2.z) ? py1 : py2;
        vec3 N = normalize(cross(dx, dy)); if (dot(N, -P) < 0.0) N = -N;
        vec3 T = normalize(abs(N.y) < 0.9 ? cross(N, vec3(0.0, 1.0, 0.0)) : cross(N, vec3(1.0, 0.0, 0.0))), B = cross(N, T);
        vec3 soma = vec3(0.0); float giro = acaso(vUv * 977.0 + tempo) * 6.2832;
        for (int i = 0; i < DIRECOES; i++) {
          // direções espalhadas em volta da superfície (mais para a frente dela)
          float a = giro + float(i) * 2.39996, r = sqrt((float(i) + 0.5) / float(DIRECOES));
          vec3 d = normalize(T * cos(a) * r + B * sin(a) * r + N * sqrt(1.0 - r * r));
          float passo = 0.25;
          vec3 p = P + N * 0.05;
          for (int j = 0; j < PASSOS; j++) {
            p += d * passo; passo *= 1.6;
            vec2 uv = naTela(p);
            if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
            float zc = texture2D(tProf, uv).r, zr = -p.z;
            if (zr > zc + 0.05 && zr - zc < 1.5) {
              // achou um vizinho: a cor dele vira luz, mais fraca quanto mais longe
              float l = length(p - P);
              soma += min(texture2D(tDiffuse, uv).rgb, vec3(2.0)) / (1.0 + l * l * 0.15);
              break;
            }
          }
        }
        vec3 luz = soma / float(DIRECOES);
        // a luz rebatida pega a cor da própria coisa (o "albedo", estimado pela cor do ponto)
        float m = max(max(base.r, base.g), max(base.b, 0.05));
        vec3 tom = base.rgb / m;
        float some = 1.0 - smoothstep(80.0, 120.0, z);
        gl_FragColor = vec4(base.rgb + luz * tom * forca * 0.5 * some, base.a);
      }`,
  });
  semPerdas(gi, prof);
  return {
    passe: gi, config: CONFIG,
    qualidade(direcoes, passos) { gi.material.defines.DIRECOES = direcoes; gi.material.defines.PASSOS = passos; gi.material.needsUpdate = true; },
    tamanho(w, h, pr) { gi.uniforms.pixel.value.set(1 / (w * pr), 1 / (h * pr)); },
    antes(tempo) {
      gi.uniforms.forca.value = CONFIG.ligado ? CONFIG.forca : 0;
      gi.uniforms.projInv.value.copy(camera.projectionMatrixInverse); gi.uniforms.proj.value.copy(camera.projectionMatrix);
      gi.uniforms.tempo.value = tempo % 50;
    },
  };
}

/** Luz volumétrica: o sol aparecendo no ar empoeirado, com as sombras cortando a luz. */
export function criarVolumetrica(ShaderPass, camera, prof, sol, solLonge, DIR_SOL) {
  const CONFIG = { ligado: true, forca: 0.22, densidade: 0.006, alcance: 90 }; // (02/01/2027: mais fraca: com o sol baixo de frente a tela ficava branca) // (01/01/2027: feixes de sol na poeira, sem deixar a tela leitosa)
  const vol = new ShaderPass({
    defines: { PASSOS: 24 },
    uniforms: { tDiffuse: { value: null }, tProf: { value: prof }, projInv: { value: new THREE.Matrix4() }, camMundo: { value: new THREE.Matrix4() },
      tSombra: { value: null }, matSombra: { value: new THREE.Matrix4() }, tSombraLonge: { value: null }, matSombraLonge: { value: new THREE.Matrix4() },
      dirSol: { value: new THREE.Vector3() }, corSol: { value: new THREE.Color(0xffc9a0) }, forca: { value: 0 }, densidade: { value: 0.012 },
      alcance: { value: 90 }, tempo: { value: 0 } },
    vertexShader: VERT,
    fragmentShader: `
      precision highp sampler2DShadow;
      uniform sampler2D tDiffuse, tProf; uniform sampler2DShadow tSombra, tSombraLonge;
      uniform mat4 camMundo, matSombra, matSombraLonge; uniform vec3 dirSol, corSol; uniform float forca, densidade, alcance, tempo; varying vec2 vUv;
      ${POSICAO}
      // o sol chega neste ponto do ar? (1 = sim, 0 = sombra); usa o mapa de perto e, fora dele, o de longe
      float sol(vec3 p) {
        vec4 c = matSombra * vec4(p, 1.0); c.xyz /= c.w;
        if (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0 && c.z < 1.0) return texture(tSombra, vec3(c.xy, c.z - 0.002));
        c = matSombraLonge * vec4(p, 1.0); c.xyz /= c.w;
        if (c.x > 0.0 && c.x < 1.0 && c.y > 0.0 && c.y < 1.0 && c.z < 1.0) return texture(tSombraLonge, vec3(c.xy, c.z - 0.004));
        return 1.0;
      }
      void main(){
        vec4 base = texture2D(tDiffuse, vUv);
        if (forca <= 0.0) { gl_FragColor = base; return; }
        float z = min(texture2D(tProf, vUv).r, alcance);
        vec3 fimV = posVista(vUv, z);
        vec3 ini = (camMundo * vec4(0.0, 0.0, 0.0, 1.0)).xyz, fim = (camMundo * vec4(fimV, 1.0)).xyz;
        vec3 raio = fim - ini; float L = length(raio); vec3 d = raio / max(L, 0.0001);
        // espalhamento da luz pela poeira: muito mais forte olhando para o lado do sol (Henyey-Greenstein)
        float g = 0.55, cosT = dot(d, dirSol);
        float fase = (1.0 - g * g) / (4.0 * 3.14159 * pow(1.0 + g * g - 2.0 * g * cosT, 1.5));
        float passo = L / float(PASSOS), j = acaso(vUv * 811.0 + tempo);
        float luz = 0.0;
        for (int i = 0; i < PASSOS; i++) {
          vec3 p = ini + d * passo * (float(i) + j);
          // mais poeira perto do chão
          float dens = densidade * (0.35 + 0.65 * exp(-max(p.y, 0.0) * 0.12));
          luz += sol(p) * dens * passo;
        }
        gl_FragColor = vec4(base.rgb + corSol * luz * fase * forca * 0.7, base.a);
      }`,
  });
  semPerdas(vol, prof);
  return {
    passe: vol, config: CONFIG,
    qualidade(passos) { vol.material.defines.PASSOS = passos; vol.material.needsUpdate = true; },
    antes(tempo) {
      const u = vol.uniforms;
      const pronto = CONFIG.ligado && sol.shadow.map && sol.shadow.map.depthTexture && solLonge.shadow.map && solLonge.shadow.map.depthTexture;
      u.forca.value = pronto ? CONFIG.forca : 0;
      if (!pronto) return;
      u.tSombra.value = sol.shadow.map.depthTexture; u.matSombra.value.copy(sol.shadow.matrix);
      u.tSombraLonge.value = solLonge.shadow.map.depthTexture; u.matSombraLonge.value.copy(solLonge.shadow.matrix);
      u.projInv.value.copy(camera.projectionMatrixInverse); u.camMundo.value.copy(camera.matrixWorld);
      u.dirSol.value.copy(DIR_SOL); u.densidade.value = CONFIG.densidade; u.alcance.value = CONFIG.alcance;
      u.tempo.value = tempo % 50;
    },
  };
}
