// Adapta movimentos da Universal Animation Library (Quaternius) e do Mesh2Motion ao esqueleto do personagem
// (Mixamo) e junta no modelos/movimentos.json. Os dois são domínio público (CC0).
//
// Como usar:
//   node ferramentas/adaptar-movimentos.mjs <pasta com os .glb de origem> [--so Nome1,Nome2]
// Com --so, adapta só os movimentos com esses nomes (a pasta só precisa ter os arquivos deles).
// A pasta precisa ter os arquivos da lista LISTA abaixo:
//   UAL1.glb e UAL2.glb: "Unreal-Godot/UAL1_Standard.glb" e "UAL2_Standard.glb" da Universal Animation Library
//     1 e 2, versão grátis (https://quaternius.com).
//   climb-ladder.glb, ladder-idle.glb, freefall.glb, flying-forward.glb, glide.glb, ledge-climb-up.glb, backflip.glb e jump-running.glb:
//     de static/assets/human/animations/ do Mesh2Motion
//     (https://github.com/Mesh2Motion/mesh2motion-app), que usa o mesmo esqueleto da UAL.
//   open-door.glb e interact.glb: também do Mesh2Motion.
//   meshopt_decoder.module.js: de examples/jsm/libs/ do pacote three (os arquivos do Mesh2Motion vêm comprimidos).
// Precisa do Playwright (já vem no ambiente do Claude). Movimento com o mesmo nome é trocado.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTES = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(FONTES)) { console.error('Diga a pasta com os .glb de origem.'); process.exit(1); }

// arquivo de origem, nome do movimento lá dentro e o nome que ele ganha no jogo
const LISTA = [
  { arquivo: 'climb-ladder.glb', clip: 'Climb Ladder', nome: 'EscadaSubir', soAltura: true },   // Mesh2Motion
  { arquivo: 'ladder-idle.glb', clip: 'Ladder_Idle', nome: 'EscadaParado', soAltura: true },    // Mesh2Motion
  { arquivo: 'freefall.glb', clip: 'Freefall', nome: 'Queda', quadril: false },                 // Mesh2Motion
  { arquivo: 'UAL2.glb', clip: 'NinjaJump_Land', nome: 'AterrissagemForte', soAltura: true },   // UAL 2
  { arquivo: 'UAL1.glb', clip: 'Hit_Chest', nome: 'Dano', quadril: false },                     // UAL 1
  { arquivo: 'flying-forward.glb', clip: 'Flying Forward', nome: 'Planar', quadril: false },     // Mesh2Motion (planar no ar, deitado)
  { arquivo: 'glide.glb', clip: 'Glide', nome: 'Paraquedas', quadril: false },                  // Mesh2Motion (pendurado, braços para cima)
  { arquivo: 'ledge-climb-up.glb', clip: 'Ledge Climb Up', nome: 'EscadaSair', raiz: true },       // Mesh2Motion (subir para o andar no alto da escada)
  { arquivo: 'UAL1.glb', clip: 'Death01', nome: 'Morte', soAltura: true },                       // UAL 1 (o inimigo cai quando perde a vida)
  { arquivo: 'UAL2.glb', clip: 'Slide_Start', nome: 'DeslizarComeco', soAltura: true },          // UAL 2 (cair de joelhos para deslizar)
  { arquivo: 'UAL2.glb', clip: 'Slide_Loop', nome: 'Deslizar', soAltura: true },                 // UAL 2 (deslizando de joelhos)
  { arquivo: 'UAL2.glb', clip: 'Slide_Exit', nome: 'DeslizarFim', soAltura: true },              // UAL 2 (levantando do deslize)
  { arquivo: 'UAL1.glb', clip: 'Driving_Loop', nome: 'Dirigir', soAltura: true },              // UAL 1 (sentado dirigindo, mãos no volante)
  { arquivo: 'jump-running.glb', clip: 'Run Jump', nome: 'PuloCorrendo', quadril: false },       // Mesh2Motion (pulo correndo)
  { arquivo: 'backflip.glb', clip: 'Backflip', nome: 'Mortal', quadril: false },                    // Mesh2Motion (mortal para trás)
  { arquivo: 'open-door.glb', clip: 'Open Door', nome: 'AbrirPorta', soAltura: true },              // Mesh2Motion (abrir porta)
  { arquivo: 'interact.glb', clip: 'Interact', nome: 'FecharPorta', soAltura: true },               // Mesh2Motion (puxar a porta para fechar)
  { arquivo: 'UAL1.glb', clip: 'Swim_Fwd_Loop', nome: 'Nadar', quadril: false },                 // UAL 1 (nadando para a frente, crawl)
  { arquivo: 'UAL1.glb', clip: 'Swim_Idle_Loop', nome: 'NadarParado', quadril: false },          // UAL 1 (boiando parado, pernas batendo)
  { arquivo: 'throw-ball.glb', clip: 'Throw Object', nome: 'JogarBola', soAltura: true },        // Mesh2Motion (jogar a bola)
  { arquivo: 'roll.glb', clip: 'Roll', nome: 'Rolar', soAltura: true },
  { arquivo: 'pick-up.glb', clip: 'Pick Up', nome: 'Pegar', soAltura: true }, // abaixa e pega uma coisa do chão (Mesh2Motion, CC0)                       // Mesh2Motion (rolamento para a frente ao pousar de paraquedas)
  { arquivo: 'sitting-idle.glb', clip: 'Sitting_Idle', nome: 'SentadoBarco', soAltura: true },       // Mesh2Motion (sentado no banco do barco)
  { arquivo: 'sleeping.glb', clip: 'Sleeping', nome: 'Dormir', soAltura: true },                  // Mesh2Motion (dormindo deitado, os soldados nas camas)
  { arquivo: 'idle-talking.glb', clip: 'Idle_Talking', nome: 'Conversar', soAltura: true },        // Mesh2Motion (o médico falando, com as mãos)
  { arquivo: 'salute.glb', clip: 'Salute', nome: 'Continencia', soAltura: true },                  // Mesh2Motion (continência)
  { arquivo: 'UAL2.glb', clip: 'LayToIdle', nome: 'Levantar', soAltura: true },                       // UAL 2 (deitado no chão, se levanta: a abertura e quem foi empurrado)
  { arquivo: 'UAL2.glb', clip: 'Hit_Knockback', nome: 'Empurrado', soAltura: true },                  // UAL 2 (empurrado ou levou choque: cai de costas no chão)
  { arquivo: 'UAL1.glb', clip: 'Pistol_Aim_Neutral', nome: 'PistolaMirar', soAltura: true },          // UAL 1 (as pessoas em combate mirando)
  { arquivo: 'UAL1.glb', clip: 'Pistol_Shoot', nome: 'PistolaTiro', soAltura: true },                 // UAL 1 (o tiro, com o coice)
];
const iSo = process.argv.indexOf('--so');
const SO = iSo > 0 ? new Set(process.argv[iSo + 1].split(',')) : null;

const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary' };
const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const arq = url.startsWith('/fontes/') ? path.join(FONTES, url.slice(8)) : path.join(RAIZ, url);
  if (!arq.startsWith(RAIZ) && !arq.startsWith(FONTES)) { res.writeHead(403); res.end(); return; }
  fs.readFile(arq, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': tipos[path.extname(arq)] || 'application/octet-stream' }); res.end(d);
  });
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const porta = servidor.address().port;

const nav = await chromium.launch();
const pag = await nav.newPage();
pag.on('console', (m) => { if (m.type() === 'error') console.error('página:', m.text()); });
pag.on('pageerror', (e) => console.error('página:', e.message));
await pag.goto(`http://127.0.0.1:${porta}/ferramentas/adaptar-movimentos.html`);
await pag.waitForFunction(() => window.pronto, null, { timeout: 30000 });
const novos = await pag.evaluate((lista) => window.adaptar(lista), LISTA.filter((i) => !SO || SO.has(i.nome)).map((i) => ({ ...i, arquivo: '/fontes/' + i.arquivo })));
await nav.close(); servidor.close();

const arqMov = path.join(RAIZ, 'modelos/movimentos.json');
const atuais = JSON.parse(fs.readFileSync(arqMov, 'utf8'));
const nomes = new Set(novos.map((c) => c.name));
const juntos = atuais.filter((c) => !nomes.has(c.name)).concat(novos);
fs.writeFileSync(arqMov, JSON.stringify(juntos));
for (const c of novos) console.log(`${c.name}: ${c.duration.toFixed(2)} s, ${c.tracks.length} trilhas`);
console.log('Gravado em modelos/movimentos.json (' + juntos.map((c) => c.name).join(', ') + ')');
