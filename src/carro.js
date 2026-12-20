// Carro para dirigir: um carro compacto (tipo hatch), feito de caixas, sempre com as janelas abertas
// (sem vidro dos lados: dá para atirar para fora). Medidas de um carro de verdade:
// 4,3 m de comprimento, 1,8 m de largura, 1,58 m de altura, 2,6 m entre os eixos e rodas de 0,33 m.
// O motorista senta do lado esquerdo. No carro, +z é a frente e +x é a esquerda.
import * as THREE from 'three';

export const CARRO = {
  comp: 4.3, larg: 1.8, alto: 1.58, eixos: 2.6, roda: 0.33,
  velMax: 24, velRe: 6,          // m/s (24 m/s = 86 km/h)
  acel: 8, freio: 16, re: 5,     // m/s²
  arrasto: 1.6, curvaMax: 0.55,  // freio do ar e do chão; quanto as rodas viram (rad)
  gravidade: 22,
};
// onde fica o personagem sentado (a origem do personagem, perto do chão do carro) e o volante
const ASSENTO = new THREE.Vector3(0.38, 0.1, -0.15);
const VOLANTE = new THREE.Vector3(0.38, 1.08, 0.09);
const PEGA_ESQUERDA = new THREE.Vector3(0.57, 1.09, 0.07); // onde a mão esquerda segura o volante
// círculos que batem nas coisas (ao longo do comprimento)
const CIRCULOS = [-1.45, 0, 1.45], RAIO = 0.9;

export function criarCarro(cena, solidos, chao, inicio) {
  const C = CARRO;
  const grupo = new THREE.Group(); grupo.rotation.order = 'YXZ';
  cena.add(grupo);
  const mat = (cor, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.55, metalness: 0.1, ...extra });
  const pintura = mat(0xe8a020, { roughness: 0.35, metalness: 0.35 });
  const escuro = mat(0x24262b, { roughness: 0.8 });
  const banco = mat(0x3a3f4a, { roughness: 0.9 });
  const caixa = (lx, ly, lz, x, y, z, m = pintura) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), m);
    b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; grupo.add(b); return b;
  };
  const meia = C.larg / 2;
  // embaixo: o chão do carro e as saias
  caixa(C.larg - 0.1, 0.1, 2.5, 0, 0.17, -0.2, escuro);
  // capô (frente) e porta-malas (trás)
  caixa(C.larg, 0.6, 1.4, 0, 0.66, 1.45);
  caixa(C.larg - 0.04, 0.12, 0.25, 0, 0.42, 2.12, escuro);        // para-choque da frente
  caixa(C.larg, 0.7, 0.6, 0, 0.67, -1.85);
  caixa(C.larg - 0.04, 0.12, 0.2, 0, 0.42, -2.15, escuro);         // para-choque de trás
  // portas (dos dois lados), até a altura da janela
  for (const s of [1, -1]) caixa(0.08, 0.66, 2.5, s * (meia - 0.04), 0.65, -0.3);
  // painel e o vidro da frente (o de trás também); dos lados não tem vidro
  caixa(C.larg - 0.16, 0.3, 0.35, 0, 0.86, 0.6, escuro);
  const vidro = new THREE.MeshStandardMaterial({ color: 0x9fc7e0, transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const parabrisa = new THREE.Mesh(new THREE.PlaneGeometry(C.larg - 0.12, 0.72), vidro);
  parabrisa.position.set(0, 1.26, 0.6); parabrisa.rotation.x = -0.67; grupo.add(parabrisa);
  const traseiro = new THREE.Mesh(new THREE.PlaneGeometry(C.larg - 0.12, 0.62), vidro);
  traseiro.position.set(0, 1.26, -1.4); traseiro.rotation.x = 0.49; grupo.add(traseiro);
  // colunas e teto
  const coluna = (z0, y0, z1, y1, x) => {
    const len = Math.hypot(z1 - z0, y1 - y0);
    const b = caixa(0.07, len, 0.08, x, (y0 + y1) / 2, (z0 + z1) / 2);
    b.rotation.x = Math.atan2(z1 - z0, y1 - y0);
  };
  for (const s of [1, -1]) {
    const x = s * (meia - 0.05);
    coluna(0.82, 0.98, 0.38, C.alto - 0.04, x);   // coluna da frente (inclinada)
    coluna(-0.35, 0.98, -0.35, C.alto - 0.04, x); // coluna do meio
    coluna(-1.55, 0.98, -1.25, C.alto - 0.04, x); // coluna de trás
  }
  caixa(C.larg - 0.04, 0.06, 1.7, 0, C.alto - 0.03, -0.43);   // teto
  // bancos: os dois da frente e o de trás
  for (const x of [0.38, -0.38]) {
    caixa(0.5, 0.14, 0.5, x, 0.6, -0.2, banco);
    const encosto = caixa(0.5, 0.65, 0.12, x, 0.95, -0.42, banco); encosto.rotation.x = -0.18;
  }
  caixa(C.larg - 0.2, 0.14, 0.5, 0, 0.6, -1.2, banco);
  caixa(C.larg - 0.2, 0.55, 0.12, 0, 0.92, -1.48, banco);
  // volante (virado para o motorista) e a barra que vai até o painel
  const volante = new THREE.Group();
  volante.position.copy(VOLANTE); volante.rotation.x = -0.5; grupo.add(volante);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 24), escuro); volante.add(aro);
  const raio1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.02), escuro); volante.add(raio1);
  const miolo = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12), escuro);
  miolo.rotation.x = Math.PI / 2; miolo.position.z = 0.03; volante.add(miolo);
  // a coluna do volante desce até o painel
  const coluna1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), escuro);
  coluna1.position.set(VOLANTE.x, VOLANTE.y - 0.09, VOLANTE.z + 0.18); coluna1.rotation.x = 2.04; grupo.add(coluna1);
  // faróis e lanternas
  const farol = mat(0xfff4cc, { emissive: 0xfff0b0, emissiveIntensity: 0.8 });
  const lanterna = mat(0x8a1010, { emissive: 0xff2010, emissiveIntensity: 0.3 });
  for (const s of [1, -1]) {
    caixa(0.32, 0.12, 0.04, s * 0.62, 0.82, 2.16, farol);
    caixa(0.3, 0.14, 0.04, s * 0.65, 0.86, -2.16, lanterna);
  }
  // rodas: as da frente viram
  const rodas = [];
  const geoRoda = new THREE.CylinderGeometry(C.roda, C.roda, 0.24, 18); geoRoda.rotateZ(Math.PI / 2);
  const geoCalota = new THREE.CylinderGeometry(C.roda * 0.55, C.roda * 0.55, 0.25, 6); geoCalota.rotateZ(Math.PI / 2);
  const pneu = mat(0x15161a, { roughness: 0.95 }), calota = mat(0xb8bcc4, { metalness: 0.7, roughness: 0.3 });
  for (const [x, z] of [[0.84, C.eixos / 2], [-0.84, C.eixos / 2], [0.84, -C.eixos / 2], [-0.84, -C.eixos / 2]]) {
    const vira = new THREE.Group(); vira.position.set(x, C.roda, z); grupo.add(vira);
    const gira = new THREE.Group(); vira.add(gira);
    const p = new THREE.Mesh(geoRoda, pneu); p.castShadow = true; gira.add(p);
    gira.add(new THREE.Mesh(geoCalota, calota));
    rodas.push({ vira, gira, frente: z > 0 });
  }

  // ---- estado
  const c = {
    grupo, pos: new THREE.Vector3(inicio.x, 0, inicio.z), ang: inicio.ang || 0,
    vel: 0, vy: 0, curva: 0, noChao: true, motorista: false, giroRodas: 0, topoQueda: 0,
    // o carro também é uma caixa sólida para quem anda (o jogador e o inimigo esbarram nele)
    solido: { min: new THREE.Vector3(), max: new THREE.Vector3() },
  };
  solidos.push(c.solido);
  const frente = () => new THREE.Vector3(Math.sin(c.ang), 0, Math.cos(c.ang));
  const esquerda = () => new THREE.Vector3(Math.cos(c.ang), 0, -Math.sin(c.ang));
  // chão embaixo de um ponto (o terreno e as caixas baixas o suficiente para subir)
  const chaoEm = (x, z, y) => {
    let h = chao(x, z);
    for (const s of solidos) {
      if (s === c.solido) continue;
      if (x < s.min.x || x > s.max.x || z < s.min.z || z > s.max.z) continue;
      if (s.max.y <= y + 0.5 && s.max.y > h) h = s.max.y;
    }
    return h;
  };
  // bate em alguma coisa nesta posição?
  function bate(p, ang, y, antes) {
    const f = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
    for (const k of CIRCULOS) {
      const cx = p.x + f.x * k, cz = p.z + f.z * k;
      // parede do terreno (o lado do escorregador): o chão sobe de uma vez; ladeira sobe aos poucos e passa
      if (chao(cx, cz) - chao(antes.x + f.x * k, antes.z + f.z * k) > 0.45) return true;
      for (const s of solidos) {
        if (s === c.solido || s.max.y <= y + 0.5 || s.min.y >= y + C.alto - 0.1) continue;
        const dentro = (x, z) => {
          const qx = Math.max(s.min.x, Math.min(x, s.max.x)), qz = Math.max(s.min.z, Math.min(z, s.max.z));
          return (x - qx) ** 2 + (z - qz) ** 2 < RAIO * RAIO;
        };
        // só bate se estiver entrando na coisa (se já estava encostado, por exemplo caindo da beirada, deixa sair)
        if (dentro(cx, cz) && !dentro(antes.x + f.x * k, antes.z + f.z * k)) return true;
      }
    }
    return false;
  }
  function atualizarSolido() {
    // caixa que cobre o carro virado (um pouco menor que o desenho, para não sobrar muito nos cantos)
    const f = frente(), e = esquerda();
    const hx = Math.abs(f.x) * C.comp / 2 * 0.95 + Math.abs(e.x) * C.larg / 2;
    const hz = Math.abs(f.z) * C.comp / 2 * 0.95 + Math.abs(e.z) * C.larg / 2;
    const k = Math.min(1, 0.55 + 0.45 * Math.abs(Math.cos(2 * c.ang))); // na diagonal, encolhe a caixa
    c.solido.min.set(c.pos.x - hx * k, c.pos.y, c.pos.z - hz * k);
    c.solido.max.set(c.pos.x + hx * k, c.pos.y + C.alto, c.pos.z + hz * k);
  }

  // controle = { acel: -1..1 (frente / ré e freio), virar: -1..1 (esquerda +), freioMao }
  // devolve { batida: velocidade da batida, queda: altura da queda } quando acontece
  function atualizar(dt, controle) {
    const r = {};
    const a = c.motorista ? controle.acel : 0;
    const v = c.vel;
    if (!c.motorista || controle.freioMao) c.vel -= Math.sign(v) * Math.min(Math.abs(v), C.freio * dt * (c.motorista ? 1 : 0.5));
    else if (a > 0) c.vel = v < -0.3 ? v + C.freio * dt : Math.min(C.velMax, v + C.acel * a * dt * (1 - Math.max(0, v) / (C.velMax * 1.15)));
    else if (a < 0) c.vel = v > 0.3 ? v - C.freio * dt : Math.max(-C.velRe, v - C.re * -a * dt);
    else c.vel -= Math.sign(v) * Math.min(Math.abs(v), (C.arrasto + 0.01 * v * v) * dt);
    if (!c.noChao) c.vel *= 1 - 0.1 * dt;
    else c.vel -= 9.8 * Math.sin(-grupo.rotation.x) * dt; // na ladeira, a subida freia e a descida empurra
    // volante: vira menos quando está rápido
    const alvo = (c.motorista ? controle.virar : 0) * C.curvaMax / (1 + Math.abs(c.vel) / 14);
    c.curva += (alvo - c.curva) * (1 - Math.exp(-6 * dt));
    if (c.noChao) c.ang += c.vel / C.eixos * Math.tan(c.curva) * dt;
    // anda (em passos pequenos, para não atravessar paredes finas)
    const passos = Math.max(1, Math.ceil(Math.abs(c.vel * dt) / 0.3));
    for (let i = 0; i < passos; i++) {
      const f = frente();
      const n = c.pos.clone().addScaledVector(f, c.vel * dt / passos);
      if (bate(n, c.ang, c.pos.y, c.pos)) {
        if (Math.abs(c.vel) > 3) r.batida = Math.abs(c.vel);
        c.vel *= -0.25; break;
      }
      c.pos.x = n.x; c.pos.z = n.z;
    }
    c.pos.x = Math.max(-1200, Math.min(1200, c.pos.x)); c.pos.z = Math.max(-1200, Math.min(1200, c.pos.z));
    // altura: segue o chão (ladeira acima e abaixo); se sair de uma beirada, cai
    const f = frente(), e = esquerda(), m = C.eixos / 2;
    const hF = chaoEm(c.pos.x + f.x * m, c.pos.z + f.z * m, c.pos.y), hT = chaoEm(c.pos.x - f.x * m, c.pos.z - f.z * m, c.pos.y);
    const hE = chaoEm(c.pos.x + e.x * 0.75, c.pos.z + e.z * 0.75, c.pos.y), hD = chaoEm(c.pos.x - e.x * 0.75, c.pos.z - e.z * 0.75, c.pos.y);
    const hC = Math.max((hF + hT) / 2, chaoEm(c.pos.x, c.pos.z, c.pos.y));
    if (c.noChao && hC < c.pos.y - 0.5) { c.noChao = false; c.vy = 0; c.topoQueda = c.pos.y; }
    if (!c.noChao) {
      c.vy -= C.gravidade * dt; c.pos.y += c.vy * dt;
      if (c.pos.y <= hC) {
        const altura = c.topoQueda - hC;
        c.pos.y = hC; c.vy = 0; c.noChao = true;
        if (altura > 1) r.queda = altura;
      }
    } else c.pos.y = hC;
    // inclina com o chão (ladeira e lados)
    const kInc = 1 - Math.exp(-(c.noChao ? 10 : 2) * dt);
    grupo.rotation.x += (-Math.atan2(hF - hT, C.eixos) * (c.noChao ? 1 : 0.4) - grupo.rotation.x) * kInc;
    grupo.rotation.z += (Math.atan2(hE - hD, 1.5) * (c.noChao ? 1 : 0.4) - grupo.rotation.z) * kInc;
    grupo.rotation.y = c.ang;
    grupo.position.copy(c.pos);
    // rodas giram e viram; o volante vira junto
    c.giroRodas += c.vel * dt / C.roda;
    for (const w of rodas) { w.gira.rotation.x = c.giroRodas; if (w.frente) w.vira.rotation.y = c.curva; }
    volante.rotation.z = -c.curva * 4;
    atualizarSolido();
    return r;
  }
  atualizar(0, { acel: 0, virar: 0 });

  const _v = new THREE.Vector3();
  return {
    estado: c, grupo,
    atualizar,
    reiniciar(p) {
      c.pos.set(p.x, 0, p.z); c.ang = p.ang || 0; c.vel = 0; c.vy = 0; c.curva = 0; c.noChao = true; c.motorista = false;
      grupo.rotation.set(0, c.ang, 0); atualizar(0, { acel: 0, virar: 0 });
    },
    get velocidade() { return c.vel; },
    // onde o personagem fica sentado (no mundo) e para onde ele olha
    assento: () => grupo.localToWorld(_v.copy(ASSENTO)),
    pegaVolante: () => grupo.localToWorld(PEGA_ESQUERDA.clone()),
    // onde o personagem sai: pela porta do motorista; se tiver parede, pelo outro lado ou por cima
    lugarDeSaida(livre) {
      for (const lado of [1.45, -1.45]) {
        const p = grupo.localToWorld(new THREE.Vector3(lado, 0, -0.15));
        p.y = chaoEm(p.x, p.z, c.pos.y + 0.5);
        if (livre(p)) return p;
      }
      return c.pos.clone().setY(c.pos.y + C.alto + 0.05);
    },
    // ponto perto da porta do motorista (para o botão de entrar)
    porta: () => grupo.localToWorld(new THREE.Vector3(0.95, 1, -0.15)),
    centro: () => c.pos,
  };
}
