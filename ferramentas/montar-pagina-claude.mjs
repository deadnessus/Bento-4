// Monta a cópia do jogo que roda como página (artifact) no Claude, a partir deste repositório.
// Uso: node ferramentas/montar-pagina-claude.mjs <pasta de saída, fora do repositório>
// A página do Claude não serve arquivos .glb nem .hdr: aqui cada um vira um .json com o arquivo compactado (gzip)
// em base64, e um pequeno script no index.html desfaz isso quando o jogo pede o arquivo. O jogo não muda.
// O jogo salvo vai para o banco da página (window.__guardaSalvo), na parte só de quem joga: depois de publicar, a
// página precisa declarar as capacidades { db: {}, user: {} }.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const raiz = path.resolve(import.meta.dirname, '..');
if (!process.argv[2]) { console.error('Diga a pasta de saída.'); process.exit(1); }
const saida = path.resolve(process.argv[2]);
if (saida === raiz || saida.startsWith(raiz + path.sep)) { console.error('A pasta de saída tem de ficar fora do repositório.'); process.exit(1); }

const PONTE = `<script>
// só na página do Claude (feito por ferramentas/montar-pagina-claude.mjs)
{
  const buscar = window.fetch.bind(window), blobs = new Map();
  const criar = URL.createObjectURL.bind(URL), soltar = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (b) => { const u = criar(b); if (b instanceof Blob) blobs.set(u, b); return u; };
  URL.revokeObjectURL = (u) => { blobs.delete(u); soltar(u); };
  window.fetch = async (pedido, opcoes) => {
    const url = typeof pedido === 'string' ? pedido : pedido.url || String(pedido);
    if (blobs.has(url)) return new Response(blobs.get(url)); // as imagens de dentro dos modelos
    if (!/\\.(glb|hdr)$/.test(url)) return buscar(pedido, opcoes);
    const r = await buscar(url + '.json'); if (!r.ok) return r;
    const texto = atob((await r.json())[0]), bytes = new Uint8Array(texto.length);
    for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i);
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')));
  };
  // o jogo salvo, no banco da página, numa parte que só quem joga lê
  (async () => {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    const id = db && user && await user.id(); if (!id) return;
    const doc = db.doc('data/users/' + id + '/salvo');
    window.__guardaSalvo = {
      ler: async () => { const s = await doc.get(); return s.exists ? s.data().texto : null; },
      gravar: (texto) => doc.set({ texto }),
    };
  })().catch(() => { /* sem o banco: o jogo salva só no aparelho */ });
}
</script>
`;

const lista = [];
function copiar(rel) {
  const de = path.join(raiz, rel);
  if (fs.statSync(de).isDirectory()) { for (const f of fs.readdirSync(de)) copiar(path.posix.join(rel, f)); return; }
  let dados = fs.readFileSync(de), para = rel;
  if (/\.(glb|hdr)$/.test(rel)) { dados = JSON.stringify([zlib.gzipSync(dados, { level: 9 }).toString('base64')]); para += '.json'; }
  if (rel === 'index.html') {
    const t = String(dados), marca = '<script type="importmap">';
    if (!t.includes(marca)) throw new Error('não achei o importmap no index.html');
    dados = t.replace(marca, () => PONTE + marca);
  }
  const alvo = path.join(saida, para);
  fs.mkdirSync(path.dirname(alvo), { recursive: true }); fs.writeFileSync(alvo, dados);
  lista.push({ as: para, path: alvo, bytes: Buffer.byteLength(dados) });
}
for (const f of ['index.html', 'style.css', 'qg-eventos.json', 'src', 'vendor', 'texturas', 'modelos']) copiar(f);
console.log(`${lista.length} arquivos, ${(lista.reduce((s, f) => s + f.bytes, 0) / 1048576).toFixed(1)} MB em ${saida}`);
