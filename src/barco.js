// Barco de alumínio com motor de popa (feito pelo próprio jogo, com medidas de um barco de verdade:
// 4,2 m de comprimento, 1,6 m de largura). O piloto senta no banco de trás, do lado direito, e guia pela
// manivela do motor (a "cana do leme") com a mão esquerda: empurrar a manivela para a direita vira o barco
// para a esquerda, como num barco de verdade.
// No barco, como nos carros, +z é a frente e +x é a esquerda.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const MEDIDAS_BARCO = { comp: 4.2, larg: 1.6 };
// onde fica o motor (o eixo em que ele gira) e o comprimento da manivela
export const PIVO_MOTOR = V(0, 0.8, -2.16);
const MANIVELA = 0.78, INCLINA = 0.27; // a manivela desce um pouco até a mão do piloto

// ---- forma do casco: em cada ponto do comprimento (t = 0 na popa, 1 na proa)
const L = MEDIDAS_BARCO.comp, W = MEDIDAS_BARCO.larg / 2;
function secao(t) {
  const z = -L / 2 + t * L;
  // largura na borda: a popa é quase tão larga quanto o meio; a proa afina até a ponta
  const wg = W * (t < 0.5 ? 0.9 + 0.1 * Math.sin((t / 0.5) * Math.PI / 2) : Math.pow(Math.cos(((t - 0.5) / 0.5) * Math.PI / 2), 0.75));
  const yg = 0.62 + 0.2 * Math.pow(t, 3);                       // a borda sobe para a proa
  const yk = t < 0.62 ? 0 : 0.42 * Math.pow((t - 0.62) / 0.38, 2); // a quilha sobe na proa
  const wc = wg * 0.84, yc = yk + 0.1 + 0.06 * Math.max(0, t - 0.6); // "quina" do fundo
  // da borda da esquerda até a da direita, passando pela quina e pela quilha
  return {
    z, wg, yg, yk,
    pts: [[wg, yg], [wg * 0.98, (yg + yc) * 0.5 + 0.03], [wc, yc], [wc * 0.5, (yc + yk) / 2 + 0.01], [0, yk],
      [-wc * 0.5, (yc + yk) / 2 + 0.01], [-wc, yc], [-wg * 0.98, (yg + yc) * 0.5 + 0.03], [-wg, yg]],
  };
}
export const larguraBarcoEm = (z) => secao(Math.max(0, Math.min(1, (z + L / 2) / L))).wg;

function geometriaCasco() {
  const N = 48, secoes = [];
  for (let i = 0; i <= N; i++) secoes.push(secao(i / N));
  const M = secoes[0].pts.length, pos = [], idx = [];
  for (const s of secoes) for (const [x, y] of s.pts) pos.push(x, y, s.z);
  for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) {
    const a = i * M + j, b = a + 1, c = a + M, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// espelho da popa (a tábua reta de trás, onde o motor fica preso)
function geometriaPopa() {
  const s = secao(0), sh = new THREE.Shape();
  s.pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false });
  g.translate(0, 0, s.z - 0.02);
  return g;
}

export function corpoBarco(grupo) {
  const sombra = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const pintura = new THREE.MeshPhysicalMaterial({ color: 0x23453a, roughness: 0.42, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const aluminio = new THREE.MeshStandardMaterial({ color: 0xa9adb0, roughness: 0.38, metalness: 0.85, side: THREE.BackSide });
  const aluminioF = new THREE.MeshStandardMaterial({ color: 0xb4b8bb, roughness: 0.32, metalness: 0.85 });
  const madeira = new THREE.MeshStandardMaterial({ color: 0x8a5d34, roughness: 0.72 });
  const preto = new THREE.MeshPhysicalMaterial({ color: 0x121315, roughness: 0.35, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const borracha = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.95 });
  const cinza = new THREE.MeshStandardMaterial({ color: 0x3c3f43, roughness: 0.5, metalness: 0.6 });
  const branco = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.5 });
  const vermelho = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.55 });

  // casco: pintado por fora, alumínio por dentro (o mesmo formato, cada um de um lado)
  const gc = geometriaCasco();
  grupo.add(sombra(new THREE.Mesh(gc, pintura)));
  grupo.add(sombra(new THREE.Mesh(gc, aluminio)));
  const popa = sombra(new THREE.Mesh(geometriaPopa(), aluminioF)); grupo.add(popa);
  // faixa branca logo abaixo da borda
  const faixa = [];
  for (let i = 0; i <= 40; i++) { const s = secao(i / 40 * 0.985); faixa.push(V(s.wg + 0.004, s.yg - 0.09, s.z)); }
  const geoFaixa = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(faixa), 60, 0.018, 6);
  const f1 = new THREE.Mesh(geoFaixa, branco); grupo.add(f1);
  const f2 = new THREE.Mesh(geoFaixa, branco); f2.scale.x = -1; grupo.add(f2);
  // borda (um tubo de alumínio dos dois lados, unidos na proa)
  const borda = [];
  for (let i = 0; i <= 40; i++) { const s = secao(i / 40); borda.push(V(s.wg, s.yg, s.z)); }
  for (let i = 40; i >= 0; i--) { const s = secao(i / 40); borda.push(V(-s.wg, s.yg, s.z)); }
  grupo.add(sombra(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(borda), 160, 0.028, 8), aluminioF)));

  // assoalho de alumínio (com frisos) e os três bancos de madeira
  const piso = new THREE.Shape(), lados = [];
  for (let i = 0; i <= 20; i++) { const t = 0.02 + i / 20 * 0.7, s = secao(t); lados.push([s.wg * 0.74, s.z]); }
  lados.forEach(([x, z], i) => (i ? piso.lineTo(x, -z) : piso.moveTo(x, -z)));
  for (let i = lados.length - 1; i >= 0; i--) piso.lineTo(-lados[i][0], -lados[i][1]);
  const gp = new THREE.ShapeGeometry(piso); gp.rotateX(-Math.PI / 2); gp.translate(0, 0.13, 0);
  grupo.add(sombra(new THREE.Mesh(gp, new THREE.MeshStandardMaterial({ color: 0x8d9195, roughness: 0.55, metalness: 0.7 }))));
  for (let i = -6; i <= 6; i++) {
    const friso = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 2.7), aluminioF);
    friso.position.set(i * 0.08, 0.137, -0.5); grupo.add(friso);
  }
  const banco = (z, fundo) => {
    const w = larguraBarcoEm(z) * 2 * 0.93; // na altura do banco o casco é um pouco mais estreito que na borda
    const b = sombra(new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, fundo), madeira)); b.position.set(0, 0.455, z); grupo.add(b);
    const caixa = sombra(new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.32, fundo * 0.9), aluminioF)); caixa.position.set(0, 0.29, z); grupo.add(caixa);
  };
  banco(-1.3, 0.42); banco(0.05, 0.3); banco(1.05, 0.28);

  // detalhes: galão de gasolina vermelho, cunho na proa, remos presos dos lados e a luz de navegação
  const galao = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.42), vermelho)); galao.position.set(0.42, 0.26, -1.85); grupo.add(galao);
  const tampa = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), preto); tampa.position.set(0.5, 0.4, -1.74); grupo.add(tampa);
  const mangueira = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.4, 0.38, -2.0), V(0.3, 0.3, -2.08), V(0.12, 0.62, -2.14), V(0.05, 0.76, -2.2)]), 20, 0.012, 6), borracha);
  grupo.add(mangueira);
  const sProa = secao(0.97);
  const cunho = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8), aluminioF); cunho.rotation.z = Math.PI / 2; cunho.position.set(0, sProa.yg + 0.04, sProa.z - 0.08); grupo.add(cunho);
  const luz = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 6), aluminioF); luz.position.set(0, sProa.yg + 0.25, sProa.z - 0.15); grupo.add(luz);
  const lampada = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2c8, emissiveIntensity: 0.8 })); lampada.position.set(0, sProa.yg + 0.51, sProa.z - 0.15); grupo.add(lampada);
  for (const lado of [1, -1]) {
    const remo = new THREE.Group();
    const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 8), madeira); cabo.rotation.x = Math.PI / 2; remo.add(cabo);
    const pa = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.015, 0.45), madeira); pa.position.z = 1.05; remo.add(pa);
    remo.position.set(lado * 0.6, 0.2, -0.1); remo.rotation.z = lado * 0.5; grupo.add(remo);
  }

  // ---- motor de popa: preso no espelho, gira inteiro (com a manivela) em volta de um eixo de pé
  const motor = new THREE.Group(); motor.position.copy(PIVO_MOTOR); grupo.add(motor);
  // suporte (a "braçadeira" que segura o motor no espelho)
  const suporte = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.1), cinza)); suporte.position.set(0, -0.12, 0.04); grupo.add(suporte); suporte.position.add(PIVO_MOTOR);
  for (const x of [-0.05, 0.05]) {
    const parafuso = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 6), aluminioF); parafuso.rotation.x = Math.PI / 2;
    parafuso.position.set(x, PIVO_MOTOR.y - 0.2, PIVO_MOTOR.z + 0.12); grupo.add(parafuso);
    const borboleta = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.015), aluminioF); borboleta.position.set(x, PIVO_MOTOR.y - 0.2, PIVO_MOTOR.z + 0.21); grupo.add(borboleta);
  }
  // capô (a parte de cima, arredondada) com faixa
  const capo = sombra(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), preto));
  capo.scale.set(0.17, 0.2, 0.27); capo.position.set(0, 0.16, -0.18); motor.add(capo);
  const base = sombra(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.12, 20), cinza)); base.scale.z = 1.5; base.position.set(0, 0.0, -0.18); motor.add(base);
  const faixaCapo = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 32), branco); faixaCapo.scale.set(0.172, 0.272, 1); faixaCapo.rotation.x = Math.PI / 2; faixaCapo.position.set(0, 0.1, -0.18); motor.add(faixaCapo);
  const puxador = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), borracha); puxador.position.set(0, 0.22, 0.08); motor.add(puxador);
  // perna (o tubo que desce até a água) e a "rabeta" com a hélice
  const perna = sombra(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.72, 0.17), cinza)); perna.position.set(0, -0.42, -0.2); motor.add(perna);
  const placa = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.3), cinza); placa.position.set(0, -0.68, -0.24); motor.add(placa);
  const rabeta = sombra(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.24, 6, 14), cinza)); rabeta.rotation.x = Math.PI / 2; rabeta.position.set(0, -0.82, -0.24); motor.add(rabeta);
  const quilha = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.14, 0.16), cinza); quilha.position.set(0, -0.92, -0.26); motor.add(quilha);
  const helice = new THREE.Group(); helice.position.set(0, -0.82, -0.42); motor.add(helice);
  const cubo = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.08, 10), aluminioF); cubo.rotation.x = -Math.PI / 2; helice.add(cubo);
  for (let i = 0; i < 3; i++) {
    const pa = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.13, 0.008), aluminioF);
    pa.geometry.translate(0, 0.075, 0); pa.rotation.y = 0.55;          // a pá torta, como numa hélice
    const p = new THREE.Group(); p.rotation.z = (i / 3) * Math.PI * 2; p.add(pa); helice.add(p);
  }
  // manivela: sai da frente do motor para dentro do barco, com o punho de borracha no fim
  const dirM = V(0, -Math.sin(INCLINA), Math.cos(INCLINA));
  const braco = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, MANIVELA, 10), cinza);
  braco.rotation.x = Math.PI / 2 + INCLINA; braco.position.copy(dirM).multiplyScalar(MANIVELA / 2); motor.add(braco);
  const punho = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), borracha);
  punho.rotation.x = Math.PI / 2 + INCLINA; punho.position.copy(dirM).multiplyScalar(MANIVELA - 0.1); motor.add(punho);

  return { motor, helice };
}

// onde a mão segura a manivela (no barco), com o motor virado "ang" para o lado
export function pegaManivela(ang, alvo = new THREE.Vector3()) {
  const d = MANIVELA - 0.1;
  const h = Math.cos(INCLINA) * d;
  return alvo.set(PIVO_MOTOR.x + Math.sin(ang) * h, PIVO_MOTOR.y - Math.sin(INCLINA) * d + 0.03, PIVO_MOTOR.z + Math.cos(ang) * h);
}
