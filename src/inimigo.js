// Inimigo da arena: um soldado do futuro, realista como o jogador (o mesmo corpo do Mixamo, pintado), com os mesmos
// movimentos e as mesmas habilidades do jogador: anda, corre, pula, agacha, sobe as escadas das torres (e se
// levanta no alto), atira com a pistola, toma dano de tiro e de queda, salta das torres de paraquedas e cai
// quando a vida acaba. Só briga com quem entra no quadrado.
// Com `soldado`, o mesmo código faz o soldado de hoje em dia que fica parado perto do começo: ele fica calmo e
// não faz nada, mas se levar um tiro fica bravo e briga como o inimigo, em qualquer lugar (um pouco mais lento,
// e os tiros do jogador tiram menos vida dele). Quando cai, volta calmo para o lugar dele.
import * as THREE from 'three';
import { carregarModelo } from './modelo.js';
import { criarParaquedas } from './paraquedas.js';
import { criarModeloPistola } from './arma.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CFG_BASE = {
  vida: 100, raio: 0.35, altura: 1.75, gravidade: -22, puloVel: 7.2, degrau: 0.4,
  andar: 4.2, correr: 7.0, acel: 9, acelAr: 2.5, subirEscada: 1.6,
  quedaSemDano: 3, danoPorMetro: 7, descidaParaquedas: -2.6,
  pente: 12, recarga: 1.6, cadencia: 0.3, alcance: 55, danoTiro: 8,
  danoCorpo: 14, danoCabeca: 34,         // quanto o tiro do jogador tira dele
  // deslizar e mortal (os mesmos números do jogador)
  deslizeVel: 9.5, deslizeAtrito: 5.5, deslizeFim: 3.2, deslizeMax: 1.8,
  mortalVel: 8.5, mortalTras: 2.6,
};
// mortal para trás: os mesmos instantes do movimento que o jogador usa
const MORTAL = { prep: 0.3, sai: 0.55, gira: 1.65, volta: 2.35, rapidezPrep: 1.5, rapidezAr: 1.43, rapidezVolta: 1.4 };
// sair da escada se levantando (o mesmo movimento do jogador)
const SAIR = { inicio: 0.55, fim: 3.0, rapidez: 1.25, frente: [0.75, 1.8] };
const liso = (k) => k * k * (3 - 2 * k);
const embrulhar = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function criarInimigo(cena, { solidos, malhasSolidas, arena, som, mensagem, soldado = null }) {
  const CFG = soldado ? { ...CFG_BASE, andar: 3.9, correr: 6.5, danoCorpo: 9, danoCabeca: 22 } : CFG_BASE;
  const nome = soldado ? 'Soldado' : 'Inimigo';
  const { x: AX, z: AZ, meio: M } = arena;
  const raiz = new THREE.Group(); raiz.visible = false; cena.add(raiz);
  const pq = criarParaquedas(cena);
  const pistola = criarModeloPistola(); pistola.g.scale.setScalar(1.25); pistola.g.visible = false; cena.add(pistola.g);
  const clarao = new THREE.PointLight(0xffb060, 0, 6, 2); cena.add(clarao);
  const matRastro = new THREE.LineBasicMaterial({ color: 0xffd0a0, transparent: true, opacity: 0.9 });
  const rastros = [];

  // onde a bala do jogador pode acertar: corpo e cabeça (invisíveis, seguem os ossos)
  const invisivel = new THREE.MeshBasicMaterial({ visible: false });
  const caixaCorpo = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 1, 10), invisivel);
  const caixaCabeca = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), invisivel);
  caixaCorpo.userData.inimigo = 'corpo'; caixaCabeca.userData.inimigo = 'cabeca';
  const dono = {}; caixaCorpo.userData.dono = dono; caixaCabeca.userData.dono = dono; // de quem é (o inimigo da arena ou o soldado)
  cena.add(caixaCorpo, caixaCabeca);

  const n = {
    pos: V(), vel: V(), noChao: true, tempoFora: 0, topoQueda: 0, ang: 0, giro: 0,
    vida: CFG.vida, morto: -1, tDano: -1, pousoForte: -1, travado: 0, agachado: 0,
    escada: null, pesoEscada: 0, balas: CFG.pente, recarga: 0, espera: 1.2, rajada: 0, pronta: 0, coice: 0,
    lado: 1, tLado: 2, tPulo: 4, preso: 0, desvio: 0, tDesvio: 0, ve: false, tVer: 0, saltando: null,
    deslize: null, mortal: null, rolar: null, tTruque: 3,   // deslizar de joelhos e mortal para trás (de vez em quando, na briga)
  };
  let modelo = null, batalha = false;
  const ray = new THREE.Raycaster();

  function nascer(longeDe) {
    if (soldado) {
      // o soldado volta calmo para o lugar dele
      n.pos.set(soldado.x, 0, soldado.z); n.vel.set(0, 0, 0); n.noChao = true; n.topoQueda = 0;
      n.vida = CFG.vida; n.morto = -1; n.tDano = -1; n.pousoForte = -1; n.travado = 0; n.escada = null; n.pesoEscada = 0;
      n.balas = CFG.pente; n.recarga = 0; n.espera = 1.0; n.saltando = null; n.agachado = 0;
      n.deslize = null; n.mortal = null; n.rolar = null; n.tTruque = 3; n.bravo = false;
      if (pq.aberto) pq.fecharPano();
      n.ang = soldado.ang;
      return;
    }
    // num canto da arena, o mais longe possível do jogador
    const cantos = [[-40, -40], [40, -40], [-40, 40], [40, 40]].map(([x, z]) => V(AX + x, 0, AZ + z));
    cantos.sort((a, b) => (longeDe ? b.distanceTo(longeDe) - a.distanceTo(longeDe) : 0));
    n.pos.copy(cantos[0]); n.vel.set(0, 0, 0); n.noChao = true; n.topoQueda = 0;
    n.vida = CFG.vida; n.morto = -1; n.tDano = -1; n.pousoForte = -1; n.travado = 0; n.escada = null; n.pesoEscada = 0;
    n.balas = CFG.pente; n.recarga = 0; n.espera = 1.5; n.saltando = null; n.agachado = 0;
    n.deslize = null; n.mortal = null; n.rolar = null; n.tTruque = 3;
    if (pq.aberto) pq.fecharPano();
    n.ang = Math.atan2(AX - n.pos.x, AZ - n.pos.z);
  }
  nascer(null);

  // Carrega o soldado: o mesmo corpo realista do jogador (o "Vanguard" do Mixamo), com a armadura pintada
  // de soldado do futuro (preta e cinza-grafite, com luzes vermelhas). Como o esqueleto é o mesmo, usa
  // exatamente os mesmos movimentos do jogador.
  function carregar() {
    if (soldado) {
      // o soldado de hoje em dia (Rocketbox "Military_Male_03", MIT), já preso ao mesmo esqueleto do jogador
      return carregarModelo('modelos/soldado.glb', 'modelos/movimentos.json').then((m) => {
        raiz.add(m.raiz); modelo = m; raiz.visible = true;
      });
    }
    return carregarModelo('modelos/personagem.glb', 'modelos/movimentos.json').then((m) => {
      m.raiz.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const novos = mats.map((mt) => {
          const c = mt.clone();
          c.color = new THREE.Color(0x4a5560);          // escurece a armadura (a textura continua por baixo)
          c.metalness = 0.3; c.roughness = 0.45;         // brilho de metal (01/01/2027: menos metal, para não ficar preto no iPad)
          c.emissive = new THREE.Color(0xff2a1a);        // luzes vermelhas nas partes claras
          c.emissiveMap = mt.map || null; c.emissiveIntensity = 0.35;
          return c;
        });
        o.material = Array.isArray(o.material) ? novos : novos[0];
      });
      // visor vermelho brilhando na frente do capacete
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.03), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3020).multiplyScalar(5) })); // acima de 1: brilha
      m.ossos.cabeca.add(visor);
      const k = m.ossos.cabeca.getWorldScale(new THREE.Vector3()).x; // o osso tem escala própria
      visor.scale.setScalar(1 / k); visor.position.set(0, 0.08 / k, 0.1 / k);
      raiz.add(m.raiz);
      modelo = m; raiz.visible = true; pistola.g.visible = true;
    });
  }

  // ---------------------------------------------------------------- física (como a do jogador)
  function sobrepoe(p, s, r) {
    const cx = Math.max(s.min.x, Math.min(p.x, s.max.x)), cz = Math.max(s.min.z, Math.min(p.z, s.max.z));
    const dx = p.x - cx, dz = p.z - cz; return dx * dx + dz * dz < r * r;
  }
  function chaoEmbaixo(p) { let y = 0; for (const s of solidos) if (sobrepoe(p, s, CFG.raio * 0.9) && s.max.y <= p.y + 0.01 && s.max.y > y) y = s.max.y; return y; }
  function lateral() {
    const p = n.pos, r = CFG.raio; let bateu = false;
    for (const s of solidos) {
      if (s.max.y <= p.y + CFG.degrau && n.noChao) continue;
      if (s.max.y <= p.y + 0.02 || s.min.y >= p.y + CFG.altura) continue;
      const cx = Math.max(s.min.x, Math.min(p.x, s.max.x)), cz = Math.max(s.min.z, Math.min(p.z, s.max.z));
      let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      bateu = true;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), emp = r - d; dx /= d; dz /= d; p.x += dx * emp; p.z += dz * emp;
        const vn = n.vel.x * dx + n.vel.z * dz; if (vn < 0) { n.vel.x -= vn * dx; n.vel.z -= vn * dz; }
      } else {
        const op = [p.x - s.min.x, s.max.x - p.x, p.z - s.min.z, s.max.z - p.z];
        let k = 0; for (let j = 1; j < 4; j++) if (op[j] < op[k]) k = j;
        if (k === 0) p.x = s.min.x - r; else if (k === 1) p.x = s.max.x + r; else if (k === 2) p.z = s.min.z - r; else p.z = s.max.z + r;
      }
    }
    return bateu;
  }
  function vertical() {
    const p = n.pos, r = CFG.raio * 0.9; let chao = 0, teto = Infinity;
    for (const s of solidos) {
      if (!sobrepoe(p, s, r)) continue;
      if (s.max.y <= p.y + CFG.degrau + 0.01 && s.max.y > chao) chao = s.max.y;
      else if (s.min.y >= p.y + 0.1 && s.min.y < teto) teto = s.min.y;
    }
    if (p.y + CFG.altura > teto && n.vel.y > 0) { p.y = teto - CFG.altura; n.vel.y = 0; }
    const antes = n.noChao;
    if (p.y <= chao) { p.y = chao; if (n.vel.y < 0) n.vel.y = 0; n.noChao = true; }
    else if (antes && n.vel.y <= 0 && p.y - chao < CFG.degrau) { p.y = chao; n.vel.y = 0; n.noChao = true; }
    else n.noChao = false;
  }

  function tomarDano(valor) {
    if (n.morto >= 0) return;
    n.vida = Math.max(0, n.vida - valor); n.tDano = 0;
    if (n.vida <= 0) morrer();
  }
  let aoMorrer = null;
  function morrer() {
    n.morto = 0; n.escada = null; n.vel.x = n.vel.z = 0; n.deslize = null; n.mortal = null; n.rolar = null;
    if (pq.aberto) pq.fecharPano();
    if (aoMorrer) aoMorrer();
  }

  // ---------------------------------------------------------------- escadas (como o jogador)
  function pegarEscada(e) {
    n.escada = { e, modo: 'entrando', t: 0, de: n.pos.clone(), para: V(e.x + e.nx * 0.4, e.y0, e.z + e.nz * 0.4) };
    n.vel.set(0, 0, 0); n.agachado = 0;
  }
  function fisicaEscada(dt) {
    const E = n.escada, e = E.e; E.t += dt;
    n.noChao = true; n.tempoFora = 0; n.vel.set(0, 0, 0); n.topoQueda = n.pos.y;
    if (E.modo === 'entrando') {
      const k = Math.min(1, E.t / 0.3);
      n.pos.lerpVectors(E.de, E.para, liso(k));
      if (k >= 1) { E.modo = 'subindo'; E.t = 0; }
      return;
    }
    if (E.modo === 'saindo') {
      const ok = modelo && modelo.avanco('EscadaSair', SAIR.inicio);
      const t = SAIR.inicio + E.t * SAIR.rapidez;
      let ky, kh;
      if (ok) {
        const s0 = ok.sobe, r = modelo.avanco('EscadaSair', t);
        ky = Math.max(0, Math.min(1, (r.sobe - s0) / (1 - s0)));
        kh = liso(Math.max(0, Math.min(1, (t - SAIR.frente[0]) / (SAIR.frente[1] - SAIR.frente[0]))));
      } else { ky = kh = Math.min(1, (t - SAIR.inicio) / (SAIR.fim - SAIR.inicio)); }
      n.pos.set(E.de.x + (E.para.x - E.de.x) * kh, E.de.y + (E.para.y - E.de.y) * ky, E.de.z + (E.para.z - E.de.z) * kh);
      E.clip = { t, peso: Math.min(1, E.t / 0.15) * (1 - Math.max(0, Math.min(1, (t - (SAIR.fim - 0.35)) / 0.35))) };
      if (t >= SAIR.fim) { n.pos.copy(E.para); n.escada = null; }
      return;
    }
    E.vy = CFG.subirEscada;
    n.pos.y += E.vy * dt;
    if (n.pos.y >= e.y1 - 1.3) {
      n.pos.y = e.y1 - 1.3; E.modo = 'saindo'; E.t = 0; E.vy = 0; E.de = n.pos.clone();
      E.para = V(e.x - e.nx * 0.55, e.y1, e.z - e.nz * 0.55);
    }
  }

  // ---------------------------------------------------------------- tiro do inimigo
  function atirar(jog, alvo, dist) {
    n.balas--; n.espera = CFG.cadencia; n.pronta = 1.5; n.coice = 1;
    const boca = pistola.boca.getWorldPosition(V());
    const velJ = Math.hypot(jog.vel.x, jog.vel.z);
    const chance = Math.max(0.12, Math.min(0.7, 0.72 - dist * 0.011 - velJ * 0.045 - (jog.agachado ? 0.1 : 0)));
    const acertou = Math.random() < chance;
    const fim = alvo.clone();
    if (!acertou) { fim.x += (Math.random() - 0.5) * 1.6; fim.y += (Math.random() - 0.3) * 1.2; fim.z += (Math.random() - 0.5) * 1.6; fim.sub(boca).multiplyScalar(1.8).add(boca); }
    const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints([boca, fim]), matRastro.clone());
    cena.add(linha); rastros.push({ linha, t: 0.08 });
    clarao.position.copy(boca); clarao.intensity = 8;
    som('tiro', Math.max(0.15, 1 - dist / 70));
    if (acertou) jog.tomarDano(CFG.danoTiro, 'tiro', 'Tiro do ' + nome.toLowerCase());
    if (n.balas <= 0) { n.recarga = CFG.recarga; n.balas = CFG.pente; som('recarga'); }
  }

  // ---------------------------------------------------------------- a cabeça do inimigo: o que fazer agora
  // jog = { pos, vel, alturaAtual, agachado, vida, morto, tomarDano }
  function comecarDeslize() {
    const v = Math.hypot(n.vel.x, n.vel.z); if (v < 0.5) return;
    const k = Math.max(v, CFG.deslizeVel) / v; n.vel.x *= k; n.vel.z *= k;
    n.deslize = { t: 0, sai: -1, caiu: false }; n.agachado = 0;
    som('deslize', 0.5);
  }
  function comecarMortal() { n.mortal = { fase: 'prep', t: MORTAL.prep, solta: 0 }; n.deslize = null; }
  // deslizando ou no mortal: o corpo se move sozinho (devolve true quando o andar normal não vale)
  function truques(dt) {
    let preso = false;
    const D = n.deslize;
    if (D) {
      D.t += dt;
      if (D.sai < 0) {
        preso = true;
        const v = Math.hypot(n.vel.x, n.vel.z), nv = Math.max(0, v - CFG.deslizeAtrito * dt);
        if (v > 0.01) { n.vel.x *= nv / v; n.vel.z *= nv / v; }
        if (nv < CFG.deslizeFim || D.t > CFG.deslizeMax) D.sai = 0;
        if (!n.noChao && n.tempoFora > 0.12) { D.sai = 0; D.caiu = true; }
      } else {
        D.sai += dt; if (D.sai < 0.2 && n.noChao) preso = true;
        if (D.sai > 0.5) n.deslize = null;
      }
    }
    const Mo = n.mortal;
    if (Mo) {
      if (Mo.fase === 'prep') {
        preso = true; Mo.t += dt * MORTAL.rapidezPrep;
        const f = Math.exp(-10 * dt); n.vel.x *= f; n.vel.z *= f;
        if (Mo.t >= MORTAL.sai) {
          Mo.fase = 'ar'; Mo.t = MORTAL.sai; n.vel.y = CFG.mortalVel;
          n.vel.x = -Math.sin(n.ang) * CFG.mortalTras; n.vel.z = -Math.cos(n.ang) * CFG.mortalTras;
          n.noChao = false; n.tempoFora = 1; som('pulo', 0.4);
        }
      } else if (Mo.fase === 'ar') {
        preso = true; Mo.t += dt * MORTAL.rapidezAr;
        if (Mo.t >= MORTAL.gira) { Mo.fase = 'solta'; Mo.t = MORTAL.gira; Mo.solta = 0; }
      } else if (Mo.fase === 'solta') {
        Mo.solta += dt; if (Mo.solta > 0.2 || n.noChao) n.mortal = null;
      } else {
        Mo.t += dt * MORTAL.rapidezVolta; if (Mo.t < 1.9) preso = true;
        if (Mo.t >= MORTAL.volta) n.mortal = null;
      }
    }
    const Rl = n.rolar; // rolamento ao pousar de paraquedas (o mesmo do jogador)
    if (Rl) {
      Rl.t += dt * (Rl.v0 ? 2 : 1); // a cambalhota é mais rápida que o rolamento do paraquedas
      if (Rl.t < 1.15) { preso = true; const v = Rl.v0 ? Rl.v0 * (1 - 0.55 * Rl.t / 1.15) : 3.2 * Math.max(0.15, 1 - Rl.t / 1.15); n.vel.x = Math.sin(n.ang) * v; n.vel.z = Math.cos(n.ang) * v; }
      if (Rl.t >= 1.75) n.rolar = null;
    }
    return preso;
  }
  // os movimentos de deslizar e do mortal, com o instante e o peso (como os do jogador)
  function especiais() {
    const r = [], D = n.deslize, Mo = n.mortal;
    if (D) {
      const ent = Math.min(1, D.t / 0.08);
      if (D.sai < 0) {
        const tc = 0.15 + D.t * 1.6, mix = Math.max(0, Math.min(1, (tc - 0.6) / 0.2));
        r.push({ nome: 'DeslizarComeco', t: tc, peso: ent * (1 - mix) }, { nome: 'Deslizar', t: D.t, repetir: true, peso: ent * mix });
      } else {
        const w = (D.caiu ? 1 - Math.min(1, D.sai / 0.45) : 1 - Math.max(0, (D.sai - 0.3) / 0.2)) * ent;
        r.push({ nome: 'DeslizarFim', t: D.sai * (D.caiu ? 1.1 : 1), peso: w });
      }
    }
    if (Mo) {
      let w = 1;
      if (Mo.fase === 'prep') w = Math.min(1, (Mo.t - MORTAL.prep) / 0.08 + 0.3);
      if (Mo.fase === 'solta') w = 1 - Mo.solta / 0.2;
      if (Mo.fase === 'volta') w = 1 - Math.max(0, (Mo.t - (MORTAL.volta - 0.3)) / 0.3);
      r.push({ nome: 'Mortal', t: Mo.t, peso: Math.max(0, w) });
    }
    if (n.rolar) r.push({ nome: 'Rolar', t: n.rolar.t, peso: Math.min(1, n.rolar.t / 0.08) * Math.max(0, Math.min(1, (1.75 - n.rolar.t) / 0.3)) });
    return r;
  }

  function decidir(dt, jog) {
    const p = n.pos, alvo = V(jog.pos.x, jog.pos.y + jog.alturaAtual * 0.7, jog.pos.z);
    const dist = p.distanceTo(jog.pos);
    // enxerga o jogador? (nada no meio)
    n.tVer -= dt;
    if (n.tVer <= 0) {
      n.tVer = 0.2;
      const olho = V(p.x, p.y + 1.55, p.z), dir = alvo.clone().sub(olho); const d = dir.length(); dir.normalize();
      ray.set(olho, dir); ray.far = d - 0.4;
      n.ve = d < CFG.alcance && ray.intersectObjects(malhasSolidas, false).length === 0;
    }
    const ondeJ = arena.ondeEsta(jog.pos), ondeN = arena.ondeEsta(p);
    let quer = V(), correr = false, olharJog = n.ve;

    if (ondeN && !(ondeJ && ondeJ.torre === ondeN.torre && ondeJ.andar >= ondeN.andar) && !(n.ve && !ondeJ)) {
      // está numa torre e o jogador não está lá: salta da beirada (de paraquedas)
      const t = ondeN.torre;
      if (!n.saltando) {
        const ang = Math.atan2(p.x - t.x, p.z - t.z);
        n.saltando = V(t.x + Math.sin(ang) * (t.raio + 3), 0, t.z + Math.cos(ang) * (t.raio + 3));
      }
      quer.set(n.saltando.x - p.x, 0, n.saltando.z - p.z); correr = false; olharJog = false;
    } else if (ondeJ && (!n.ve || p.y < jog.pos.y - 2)) {
      // o jogador está numa torre: sobe pelas escadas até o andar dele
      n.saltando = null;
      const t = ondeJ.torre, nivel = ondeN && ondeN.torre === t ? ondeN.andar : 0;
      if (nivel < ondeJ.andar) {
        const e = t.subidas[Math.min(nivel, t.subidas.length - 1)];
        const pe = V(e.x + e.nx * 0.6, p.y, e.z + e.nz * 0.6);
        quer.set(pe.x - p.x, 0, pe.z - p.z); correr = quer.length() > 6 && nivel === 0;
        if (quer.length() < 0.45 && Math.abs(p.y - e.y0) < 0.5 && n.noChao) { pegarEscada(e); return { olharJog: false }; }
      } else quer.set(jog.pos.x - p.x, 0, jog.pos.z - p.z);
      olharJog = n.ve;
    } else {
      n.saltando = null;
      if (!n.ve) { quer.set(jog.pos.x - p.x, 0, jog.pos.z - p.z); correr = dist > 12; }
      else if (!ondeN) {
        // briga no chão: chega a uma distância boa e anda de lado, às vezes pula
        const para = V(jog.pos.x - p.x, 0, jog.pos.z - p.z).normalize();
        const lado = V(-para.z, 0, para.x).multiplyScalar(n.lado);
        n.tLado -= dt; if (n.tLado <= 0) { n.lado *= -1; n.tLado = 1.5 + Math.random() * 2; }
        if (dist > 20) { quer.copy(para).addScaledVector(lado, 0.4); correr = true; }
        else if (dist < 8) quer.copy(para).multiplyScalar(-1).addScaledVector(lado, 0.5);
        else quer.copy(lado);
        // de vez em quando: correndo, desliza de joelhos ou dá uma cambalhota; perto do jogador, dá um mortal para trás
        n.tTruque -= dt;
        if (n.tTruque <= 0 && n.noChao && !n.deslize && !n.mortal && !n.rolar && n.recarga <= 0) {
          const v = Math.hypot(n.vel.x, n.vel.z);
          if (v > 5 && Math.random() < 0.5) { comecarDeslize(); n.tTruque = 3 + Math.random() * 4; }
          else if (v > 5) { n.rolar = { t: 0.1, v0: v }; n.deslize = null; som('pulo', 0.4); n.tTruque = 3 + Math.random() * 4; } // cambalhota para a frente
          else if (dist < 22 && Math.random() < 0.6) { comecarMortal(); n.tTruque = 3 + Math.random() * 4; }
          else { correr = true; n.tTruque = 0.5; }               // corre um pouco para poder deslizar
        }
        if (n.tTruque < 1.2 && dist > 8) correr = true;
        n.tPulo -= dt;
        if (n.tPulo <= 0 && n.noChao && n.recarga <= 0) { n.tPulo = 4 + Math.random() * 5; n.vel.y = CFG.puloVel; n.noChao = false; som('pulo', 0.4); }
      }
    }
    // não sai do quadrado (o soldado briga em qualquer lugar)
    if (!soldado && Math.abs(p.x + quer.x * 0.5 - AX) > M - 1.5) quer.x = 0;
    if (!soldado && Math.abs(p.z + quer.z * 0.5 - AZ) > M - 1.5) quer.z = 0;
    if (quer.lengthSq() > 1e-4) quer.normalize();
    // desvia quando fica preso numa caixa ou parede
    if (n.tDesvio > 0) { n.tDesvio -= dt; const d = quer.clone(); quer.set(-d.z * n.desvio, 0, d.x * n.desvio).addScaledVector(d, 0.3).normalize(); }

    // atirar: em rajadas de 3, com pausa; recarrega agachado
    if (n.recarga > 0) n.recarga -= dt;
    n.espera -= dt;
    const mira = Math.abs(embrulhar(Math.atan2(alvo.x - p.x, alvo.z - p.z) - n.ang));
    if (n.ve && !n.escada && !n.mortal && !n.rolar && n.recarga <= 0 && n.espera <= 0 && mira < 0.35 && dist < CFG.alcance && !jog.morto) {
      atirar(jog, alvo, dist);
      n.rajada++; if (n.rajada >= 3) { n.rajada = 0; n.espera = 0.8 + Math.random() * 0.9; }
    }
    return { quer, correr, olharJog, alvo };
  }

  // ---------------------------------------------------------------- todo quadro
  function atualizar(dt, jog, ativo) {
    if (!modelo) return;
    batalha = ativo && !jog.morto && (soldado ? !!n.bravo : arena.dentro(jog.pos, 0.5));
    if (n.tDano >= 0) { n.tDano += dt; if (n.tDano > 1) n.tDano = -1; }
    if (n.pousoForte >= 0) { n.pousoForte += dt; if (n.pousoForte > 1.4) n.pousoForte = -1; }
    n.pronta -= dt; n.coice = Math.max(0, n.coice - dt * 8);
    let ctx = { quer: V(), correr: false, olharJog: false, alvo: V(jog.pos.x, jog.pos.y + 1.2, jog.pos.z) };

    if (n.morto >= 0) {
      n.morto += dt;
      if (n.morto > 6) { nascer(jog.pos); if (mensagem) mensagem(soldado ? 'O soldado voltou calmo para o lugar dele.' : 'O inimigo voltou para a arena!'); }
    } else if (n.escada) {
      fisicaEscada(dt);
    } else {
      if (batalha) ctx = { ...ctx, ...decidir(dt, jog) };
      if (n.escada) { /* acabou de pegar a escada */ } else {
        const vmax = n.recarga > 0 ? 2.0 : ctx.correr ? CFG.correr : CFG.andar;
        n.agachado += ((n.recarga > 0 && n.noChao ? 1 : 0) - n.agachado) * (1 - Math.exp(-10 * dt));
        const acel = n.noChao ? CFG.acel : CFG.acelAr, k = 1 - Math.exp(-acel * dt);
        if (n.travado > 0) { n.travado -= dt; ctx.quer.set(0, 0, 0); }
        const sozinho = truques(dt);
        if (sozinho) {
          if (n.noChao && !(n.deslize && n.deslize.sai < 0) && !(n.mortal && n.mortal.fase !== 'volta')) { const f = Math.exp(-12 * dt); n.vel.x *= f; n.vel.z *= f; }
          n.vel.y += CFG.gravidade * dt;
        } else if (pq.aberto) {
          n.vel.y += (CFG.descidaParaquedas - n.vel.y) * (1 - Math.exp(-2.5 * dt));
          const kp = 1 - Math.exp(-1.2 * dt);
          n.vel.x += (ctx.quer.x * 4 - n.vel.x) * kp; n.vel.z += (ctx.quer.z * 4 - n.vel.z) * kp;
        } else {
          n.vel.x += (ctx.quer.x * vmax - n.vel.x) * k; n.vel.z += (ctx.quer.z * vmax - n.vel.z) * k;
          n.vel.y += CFG.gravidade * dt;
        }
        const antes = n.pos.clone(), noChaoAntes = n.noChao;
        const passos = Math.ceil(n.vel.length() * dt / 0.1) || 1, h = dt / passos;
        let bateu = false;
        for (let i = 0; i < passos; i++) {
          n.pos.x += n.vel.x * h; n.pos.z += n.vel.z * h; bateu = lateral() || bateu;
          n.pos.y += n.vel.y * h; vertical();
        }
        // preso: andou bem menos do que queria
        const andou = Math.hypot(n.pos.x - antes.x, n.pos.z - antes.z);
        if (ctx.quer.lengthSq() > 0.5 && n.noChao && andou < vmax * dt * 0.3 && bateu) {
          n.preso += dt;
          if (n.preso > 0.4) { n.preso = 0; n.tDesvio = 1 + Math.random(); n.desvio = Math.random() < 0.5 ? 1 : -1; }
        } else n.preso = Math.max(0, n.preso - dt);
        // paraquedas: abre quando cai de um lugar alto
        if (!n.noChao && !pq.aberto && (!n.mortal || n.mortal.fase === 'solta') && n.vel.y < -3 && n.topoQueda - n.pos.y > 1.5 && n.pos.y - chaoEmbaixo(n.pos) > 4) { pq.abrirPano(); som('paraquedas', 0.5); }
        if (pq.aberto) n.topoQueda = n.pos.y;
        if (!n.noChao) { n.tempoFora += dt; n.topoQueda = Math.max(n.topoQueda, n.pos.y); }
        else {
          if (!noChaoAntes) {
            if (pq.aberto) { pq.fecharPano(); n.rolar = { t: 0 }; }
            if (n.mortal && n.mortal.fase === 'ar' && n.mortal.t > 0.8) { n.mortal.fase = 'volta'; n.mortal.t = Math.max(n.mortal.t, MORTAL.gira); }
            const altura = n.topoQueda - n.pos.y;
            if (altura > CFG.quedaSemDano) { tomarDano((altura - CFG.quedaSemDano) * CFG.danoPorMetro); n.pousoForte = 0; n.travado = Math.min(0.9, 0.3 + altura * 0.05); }
            n.saltando = null;
          }
          n.tempoFora = 0; n.topoQueda = n.pos.y;
        }
        // não sai do quadrado
        if (!soldado) {
          n.pos.x = Math.max(AX - M + 0.5, Math.min(AX + M - 0.5, n.pos.x));
          n.pos.z = Math.max(AZ - M + 0.5, Math.min(AZ + M - 0.5, n.pos.z));
        }
      }
    }

    // ---- para onde o corpo olha
    const v = Math.hypot(n.vel.x, n.vel.z);
    let alvoAng = n.ang;
    if (n.escada) alvoAng = Math.atan2(-n.escada.e.nx, -n.escada.e.nz);
    else if (n.mortal || n.rolar) alvoAng = n.ang;                                                  // no mortal, não vira
    else if (n.deslize && n.deslize.sai < 0 && v > 0.5) alvoAng = Math.atan2(n.vel.x, n.vel.z); // desliza de frente
    else if (n.morto < 0 && (ctx.olharJog || n.pronta > 0) && batalha) alvoAng = Math.atan2(jog.pos.x - n.pos.x, jog.pos.z - n.pos.z);
    else if (v > 0.5) alvoAng = Math.atan2(n.vel.x, n.vel.z);
    const d = embrulhar(alvoAng - n.ang), giro = n.morto >= 0 ? 0 : d * (1 - Math.exp(-8 * dt));
    n.ang += giro; n.giro = dt > 0 ? giro / dt : 0;
    raiz.position.copy(n.pos); raiz.rotation.y = n.ang;

    // ---- o corpo (os mesmos movimentos do jogador)
    n.pesoEscada += ((n.escada && n.escada.modo !== 'saindo' ? 1 : 0) - n.pesoEscada) * (1 - Math.exp(-(n.escada ? 9 : 6) * dt));
    const mirando = batalha && n.morto < 0 && !n.escada && !n.mortal && (ctx.olharJog || n.pronta > 0);
    const olho = n.pos.y + 1.5, dh = Math.hypot(ctx.alvo.x - n.pos.x, ctx.alvo.z - n.pos.z);
    modelo.atualizar(dt, {
      vel: n.morto >= 0 ? 0 : v, angMov: Math.atan2(n.vel.x, n.vel.z) - n.ang, noChao: n.noChao, correndo: v > 5, mirando, dt,
      segurarArma: mirando ? 1 : 0, alvoMira: ctx.alvo,
      agachado: n.agachado, olharCima: mirando ? Math.max(-0.8, Math.min(0.8, Math.atan2(ctx.alvo.y - olho, dh))) : 0,
      arremesso: 0, giro: n.escada ? 0 : n.giro,
      escada: { peso: n.pesoEscada, vel: n.escada ? n.escada.vy || 0 : 0 },
      caindo: !n.escada && !pq.aberto && (n.vel.y < -8 || n.topoQueda - n.pos.y > CFG.quedaSemDano),
      pousoForte: n.pousoForte, dano: n.tDano, planar: true, paraquedas: pq.aberto ? 1 : 0, umaMao: pq.aberto, coice: n.coice,
      saindo: n.escada && n.escada.modo === 'saindo' && n.escada.clip ? n.escada.clip : null,
      morte: n.morto, especiais: n.morto < 0 ? especiais() : null,
    });
    pq.atualizar(dt, { equipado: n.morto < 0 && (!soldado || n.bravo), costas: modelo.costas(), centro: n.pos, ang: n.ang, inclina: pq.aberto ? 1 : 0 });

    // ---- a pistola na mão direita
    const mao = modelo.maoD();
    pistola.g.position.copy(mao);
    if (mirando) pistola.g.lookAt(ctx.alvo); else pistola.g.lookAt(mao.clone().add(modelo.direcaoMao()));
    pistola.g.visible = (n.morto < 0 || n.morto < 1.2) && (!soldado || n.bravo); // calmo, o soldado fica com a arma no coldre

    // ---- onde a bala do jogador acerta
    const quadril = modelo.ossos.quadril.getWorldPosition(V()), pescoco = modelo.ossos.pescoco.getWorldPosition(V());
    caixaCorpo.position.lerpVectors(quadril, pescoco, 0.5);
    const eixo = pescoco.clone().sub(quadril); caixaCorpo.scale.set(1, Math.max(0.3, eixo.length()) + 0.25, 1);
    caixaCorpo.quaternion.setFromUnitVectors(V(0, 1, 0), eixo.normalize());
    modelo.ossos.cabeca.getWorldPosition(caixaCabeca.position); caixaCabeca.position.y += 0.08;

    // ---- efeitos do tiro
    clarao.intensity = Math.max(0, clarao.intensity - dt * 160);
    for (let i = rastros.length - 1; i >= 0; i--) {
      const r = rastros[i]; r.t -= dt; r.linha.material.opacity = Math.max(0, r.t / 0.08);
      if (r.t <= 0) { cena.remove(r.linha); r.linha.geometry.dispose(); r.linha.material.dispose(); rastros.splice(i, 1); }
    }
  }

  // a bala do jogador acertou o inimigo?
  function acertar(hit, fator = 1) {
    const parte = hit.object.userData.inimigo;
    if (!parte || hit.object.userData.dono !== dono) return null;
    if (n.morto >= 0) return { pontos: 0, texto: 'Já caiu' };
    const dano = (parte === 'cabeca' ? CFG.danoCabeca : CFG.danoCorpo) * fator; // a Re Gun tira 20% menos
    if (soldado && !n.bravo) { n.bravo = true; n.espera = 0.8; if (mensagem) mensagem('O soldado ficou bravo e vai revidar!', 3000); }
    tomarDano(dano);
    if (Math.random() < 0.35) { n.lado *= -1; n.tLado = 1.2; }   // desvia depois de levar um tiro
    if (n.vida <= 0) return { pontos: 50, texto: nome + ' derrubado!' };
    return { pontos: parte === 'cabeca' ? 10 : 5, texto: (parte === 'cabeca' ? 'Na cabeça! ' : '') + nome + ' ' + Math.ceil(n.vida) };
  }

  return {
    carregar, atualizar, acertar, acertaveis: [caixaCorpo, caixaCabeca],
    get vida() { return n.vida; }, get morto() { return n.morto >= 0; }, get batalha() { return batalha; }, get bravo() { return !!n.bravo; }, get carregado() { return !!modelo; }, get modelo() { return modelo; },
    set aoMorrer(f) { aoMorrer = f; },
    reiniciar: () => nascer(null),
    // granada: quem está a menos de `raio` metros do ponto da explosão cai na hora
    explosao(p, raio) { if (modelo && n.morto < 0 && n.pos.distanceTo(p) < raio) { tomarDano(n.vida); return true; } return false; },
    estado: n,
  };
}
