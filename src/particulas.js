// Partículas na placa de vídeo (GPU): o caminho de cada partícula é calculado no próprio desenho
// (no "vertex shader"), a partir do tempo, sem o jogo mexer nelas uma por uma. Por isso dá para ter
// milhares delas sem pesar.
// - poeira: grãos de areia e pó levados pelo vento, sempre em volta da câmera (dão a volta numa caixa);
// - faíscas: um estouro de faíscas que voam, caem com a gravidade e apagam (na explosão da granada).
import * as THREE from 'three';

function sorteador(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

export function criarParticulas(cena, { quantidade = 4000 } = {}) {
  const sorte = sorteador(5);

  // ---- poeira levada pelo vento
  // (01/01/2027) as mesmas contas servem para a poeira e para as cinzas: nuvem(quantas, jeito)
  function nuvem(quantidade, { cor, tam = [0.025, 0.035], vento = [2.6, 0.15, 1.1], queda = 0, alfa = [0.25, 0.35], seme = 5 }) {
  const sorte = sorteador(seme);
  const CAIXA = new THREE.Vector3(70, 14, 70);
  const sem = new Float32Array(quantidade * 4), pos = new Float32Array(quantidade * 3);
  for (let i = 0; i < quantidade; i++) { sem[i * 4] = sorte(); sem[i * 4 + 1] = Math.pow(sorte(), 2.2); sem[i * 4 + 2] = sorte(); sem[i * 4 + 3] = sorte(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('semente', new THREE.BufferAttribute(sem, 4));
  const matPoeira = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      tempo: { value: 0 }, centro: { value: new THREE.Vector3() }, caixa: { value: CAIXA }, vento: { value: new THREE.Vector3(...vento) },
      escala: { value: 300 }, cor: { value: new THREE.Color(cor) }, sol: { value: new THREE.Vector3(0, 1, 0) },
    }]),
    vertexShader: /* glsl */ `
      attribute vec4 semente; uniform float tempo, escala; uniform vec3 centro, caixa, vento, sol;
      varying float vAlfa;
      #include <fog_pars_vertex>
      void main(){
        // cada grão anda com o vento (uns mais rápidos), balança um pouco e dá a volta na caixa em volta da câmera
        vec3 p = semente.xyz * caixa + vento * tempo * (0.6 + semente.w * 0.8);
        p.y = mod(semente.y * caixa.y - tempo * ${queda.toFixed(3)} * (0.5 + semente.w), caixa.y); // mais grãos perto do chão (as cinzas caem devagar)
        p.x += sin(tempo * 1.3 + semente.w * 40.0) * 0.4; p.z += cos(tempo * 1.1 + semente.x * 30.0) * 0.4;
        p.y += sin(tempo * 0.9 + semente.z * 25.0) * 0.3;
        vec3 rel = mod(p - centro + caixa * 0.5, caixa) - caixa * 0.5;
        rel.y = p.y - 0.2;
        vec3 mundo = vec3(centro.x, 0.0, centro.z) + rel;
        vec4 mvPosition = viewMatrix * vec4(mundo, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float d = -mvPosition.z;
        gl_PointSize = escala * (${tam[0].toFixed(3)} + semente.w * ${tam[1].toFixed(3)}) / max(d, 0.5);
        vAlfa = smoothstep(0.6, 2.5, d) * (1.0 - smoothstep(25.0, 34.0, length(rel.xz))) * (${alfa[0].toFixed(3)} + semente.z * ${alfa[1].toFixed(3)});
        // contra o sol, a poeira e as cinzas brilham (a luz espalhada para a frente, como nos feixes de sol)
        vAlfa *= 1.0 + 3.0 * pow(max(dot(normalize(mundo - cameraPosition), sol), 0.0), 6.0) * step(0.0, sol.y);
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 cor; varying float vAlfa;
      #include <fog_pars_fragment>
      void main(){
        vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
        if (r > 0.25) discard;
        gl_FragColor = vec4(cor, vAlfa * (1.0 - r * 4.0));
        #include <fog_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, matPoeira);
  pts.frustumCulled = false; pts.renderOrder = 3;
  cena.add(pts);
  return { pts, mat: matPoeira };
  }
  const P1 = nuvem(quantidade, { cor: 0xe9cfb4 });
  // as cinzas (01/01/2027): flocos cinza, maiores e menos, que caem devagar e flutuam
  const P2 = nuvem(Math.round(quantidade * 0.18), { cor: 0x8d8884, tam: [0.05, 0.07], vento: [0.9, 0.05, 0.5], queda: 0.35, alfa: [0.3, 0.4], seme: 11 });
  const poeira = P1.pts, matPoeira = P1.mat;

  // ---- faíscas (um estouro reaproveita a mesma lista de velocidades sorteadas)
  const NF = 260, vel = new Float32Array(NF * 4), posF = new Float32Array(NF * 3);
  for (let i = 0; i < NF; i++) {
    const a = sorte() * Math.PI * 2, el = Math.acos(1 - sorte() * 1.6), v = 6 + sorte() * 16;
    vel[i * 4] = Math.sin(el) * Math.cos(a) * v; vel[i * 4 + 1] = Math.cos(el) * v * 0.9 + 3; vel[i * 4 + 2] = Math.sin(el) * Math.sin(a) * v; vel[i * 4 + 3] = 0.5 + sorte() * 1.3; // vida (s)
  }
  const geoF = new THREE.BufferGeometry();
  geoF.setAttribute('position', new THREE.BufferAttribute(posF, 3)); geoF.setAttribute('vel', new THREE.BufferAttribute(vel, 4));
  const faiscas = [];
  function estouro(origem, agora) {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { origem: { value: origem.clone() }, t: { value: 0 }, escala: { value: 300 } },
      vertexShader: `
        attribute vec4 vel; uniform vec3 origem; uniform float t, escala; varying float vVida;
        void main(){
          float s = min(t, vel.w);
          vec3 p = origem + vel.xyz * s + vec3(0.0, -9.8, 0.0) * 0.5 * s * s;  // voa e cai com a gravidade
          p.y = max(p.y, origem.y - 0.4);
          vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          vVida = 1.0 - t / vel.w;
          gl_PointSize = escala * 0.09 * max(vVida, 0.0) / max(-mv.z, 0.5);
        }`,
      fragmentShader: `
        varying float vVida;
        void main(){
          if (vVida <= 0.0) discard;
          vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25) discard;
          vec3 cor = mix(vec3(4.0, 1.2, 0.25), vec3(6.0, 4.5, 2.0), vVida);   // acima de 1: brilha
          gl_FragColor = vec4(cor * (1.0 - r * 4.0), 1.0);
        }`,
    });
    const pts = new THREE.Points(geoF, m); pts.frustumCulled = false; pts.renderOrder = 4;
    cena.add(pts); faiscas.push({ pts, inicio: agora });
  }

  return {
    poeira, estouro,
    atualizar(agora, camPos, alturaTela) {
      for (const m of [matPoeira, P2.mat]) {
        m.uniforms.tempo.value = (agora % 600000) / 1000;
        m.uniforms.centro.value.copy(camPos);
        m.uniforms.escala.value = alturaTela;
        if (this.sol) m.uniforms.sol.value.copy(this.sol);
      }
      for (let i = faiscas.length - 1; i >= 0; i--) {
        const f = faiscas[i], t = (agora - f.inicio) / 1000;
        f.pts.material.uniforms.t.value = t; f.pts.material.uniforms.escala.value = alturaTela;
        if (t > 2) { cena.remove(f.pts); f.pts.material.dispose(); faiscas.splice(i, 1); }
      }
    },
  };
}
