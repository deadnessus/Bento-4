// Física de fratura (28/12/2026): as coisas soltas da cidade (sacos de lixo, caixas, televisões, cadeiras, pneus...)
// quebram em pedaços quando levam tiros ou o fogo de uma explosão; e a bala que bate numa parede arranca lascas dela.
// Como funciona: a caixa que envolve a coisa é cortada várias vezes em pedaços menores (cada corte num lugar
// sorteado do lado mais comprido, como uma rachadura), e cada pedaço vira um bloco com o material da coisa.
// Os pedaços voam para longe do ponto do impacto, giram, caem com a gravidade, quicam no chão, escorregam até
// parar e somem depois de uns segundos (no máximo 260 pedaços ao mesmo tempo, para não pesar).
import * as THREE from 'three';

const MAX = 260, VIDA = 7, G = 9.8;
const geoCubo = new THREE.BoxGeometry(1, 1, 1);

export function criarFratura(cena, { altura = () => 0 } = {}) {
  const pedacos = [];
  const _b = new THREE.Box3(), _v = new THREE.Vector3();

  function novoPedaco(material, centro, tam, vel, giro, vida = VIDA) {
    if (pedacos.length >= MAX) { const v = pedacos.shift(); cena.remove(v.m); }
    const m = new THREE.Mesh(geoCubo, material);
    m.position.copy(centro); m.scale.copy(tam);
    m.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
    m.castShadow = true; m.receiveShadow = true; cena.add(m);
    pedacos.push({ m, v: vel, giro, vida, tam: tam.clone(), parado: false });
  }

  // corta a caixa em pedaços: sempre no lado mais comprido, num lugar entre 30% e 70%
  function cortar(caixa, n) {
    let lista = [caixa];
    while (lista.length < n) {
      lista.sort((a, b) => b.getSize(_v).length() - a.getSize(new THREE.Vector3()).length());
      const c = lista.shift(), s = c.getSize(new THREE.Vector3());
      const eixo = s.x >= s.y && s.x >= s.z ? 'x' : s.y >= s.z ? 'y' : 'z';
      const k = c.min[eixo] + s[eixo] * (0.3 + Math.random() * 0.4);
      const a = c.clone(), b = c.clone(); a.max[eixo] = k; b.min[eixo] = k;
      lista.push(a, b);
    }
    return lista;
  }

  function materialDe(obj) {
    let mat = null;
    obj.traverse((o) => { if (!mat && o.isMesh) mat = Array.isArray(o.material) ? o.material[0] : o.material; });
    return mat || new THREE.MeshStandardMaterial({ color: 0x777777 });
  }

  /** Quebra uma coisa inteira: ela some e no lugar ficam os pedaços. forca: quanto os pedaços voam (1 = tiro, 3 = explosão). */
  function quebrar(obj, ponto, forca = 1) {
    obj.updateMatrixWorld(true);
    _b.setFromObject(obj);
    if (_b.isEmpty()) return;
    const tamanho = _b.getSize(new THREE.Vector3()), volume = tamanho.x * tamanho.y * tamanho.z;
    const n = Math.max(5, Math.min(14, Math.round(6 + volume * 8)));
    const material = materialDe(obj);
    const centroCoisa = _b.getCenter(new THREE.Vector3());
    for (const c of cortar(_b.clone(), n)) {
      const centro = c.getCenter(new THREE.Vector3()), tam = c.getSize(new THREE.Vector3()).multiplyScalar(0.92);
      // o pedaço voa para longe do ponto do impacto, mais forte perto dele
      const dir = centro.clone().sub(ponto || centroCoisa); const d = dir.length() || 0.1; dir.divideScalar(d);
      const v = dir.multiplyScalar((1.6 + Math.random() * 1.6) * forca / (0.6 + d)).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, (1.2 + Math.random() * 1.8) * forca, (Math.random() - 0.5) * 1.2));
      novoPedaco(material, centro, tam, v, new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 12));
    }
    obj.visible = false;
  }

  /** Lascas que a bala arranca de uma parede: pedacinhos do material da parede, voando para fora dela. */
  function lascas(ponto, normal, material, n = 4) {
    for (let i = 0; i < n; i++) {
      const s = 0.03 + Math.random() * 0.06;
      const v = normal.clone().multiplyScalar(2 + Math.random() * 2.5).add(new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2));
      novoPedaco(material, ponto.clone().addScaledVector(normal, 0.05), new THREE.Vector3(s, s * (0.5 + Math.random()), s), v, new THREE.Vector3((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20), 3);
    }
  }

  function atualizar(dt) {
    for (let i = pedacos.length - 1; i >= 0; i--) {
      const p = pedacos[i], m = p.m;
      p.vida -= dt;
      if (p.vida <= 0) { cena.remove(m); pedacos.splice(i, 1); continue; }
      if (p.vida < 1) m.scale.copy(p.tam).multiplyScalar(Math.max(0.01, p.vida)); // some encolhendo
      if (p.parado) continue;
      p.v.y -= G * dt;
      m.position.addScaledVector(p.v, dt);
      m.rotation.x += p.giro.x * dt; m.rotation.y += p.giro.y * dt; m.rotation.z += p.giro.z * dt;
      const chao = altura(m.position.x, m.position.z) + Math.min(p.tam.x, p.tam.y, p.tam.z) / 2;
      if (m.position.y < chao) {
        m.position.y = chao;
        if (p.v.y < -1.2) { p.v.y *= -0.3; p.v.x *= 0.6; p.v.z *= 0.6; p.giro.multiplyScalar(0.5); } // quica
        else {
          p.v.y = 0; p.v.x *= Math.max(0, 1 - 6 * dt); p.v.z *= Math.max(0, 1 - 6 * dt); p.giro.multiplyScalar(Math.max(0, 1 - 8 * dt)); // escorrega até parar
          if (Math.hypot(p.v.x, p.v.z) < 0.05) { p.parado = true; m.rotation.x = Math.round(m.rotation.x / (Math.PI / 2)) * (Math.PI / 2); m.rotation.z = Math.round(m.rotation.z / (Math.PI / 2)) * (Math.PI / 2); } // deita numa face
        }
      }
    }
  }
  function limpar() { for (const p of pedacos) cena.remove(p.m); pedacos.length = 0; }
  return { quebrar, lascas, atualizar, limpar, pedacos };
}
