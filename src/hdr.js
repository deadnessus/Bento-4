// Leitor de imagens .hdr (formato Radiance, "RGBE"): cada pixel guarda a cor com um expoente comum,
// então dá para guardar a luz forte do sol e a fraca da sombra na mesma imagem. É o que a luz baseada
// em imagem (src/graficos.js) usa. Lê o formato com e sem compressão (RLE) e devolve números de luz.

/**
 * @param {ArrayBuffer} buf  o arquivo .hdr
 * @returns {{ largura: number, altura: number, dados: Float32Array }} RGBA em números de luz (linha a linha, de cima para baixo)
 */
export function lerHDR(buf) {
  const b = new Uint8Array(buf);
  let p = 0;
  const linha = () => { let s = ''; while (p < b.length && b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; };
  if (!linha().startsWith('#?')) throw new Error('não é um arquivo .hdr');
  let tam;
  for (;;) {
    const l = linha();
    if (p >= b.length) throw new Error('.hdr sem tamanho');
    const m = l.match(/^-Y (\d+) \+X (\d+)$/);
    if (m) { tam = [+m[2], +m[1]]; break; }
  }
  const [largura, altura] = tam;
  const rgbe = new Uint8Array(largura * altura * 4);
  const lin = new Uint8Array(largura * 4);
  for (let y = 0; y < altura; y++) {
    if (largura >= 8 && largura < 32768 && b[p] === 2 && b[p + 1] === 2 && !(b[p + 2] & 0x80)) {
      // linha comprimida (RLE): cada um dos 4 canais vem separado
      p += 4;
      for (let c = 0; c < 4; c++) {
        let x = 0;
        while (x < largura) {
          let n = b[p++];
          if (n > 128) { n -= 128; const v = b[p++]; while (n--) lin[(x++) * 4 + c] = v; }
          else { while (n--) lin[(x++) * 4 + c] = b[p++]; }
        }
      }
      rgbe.set(lin, y * largura * 4);
    } else {
      rgbe.set(b.subarray(p, p + largura * 4), y * largura * 4); p += largura * 4;
    }
  }
  const dados = new Float32Array(largura * altura * 4);
  for (let i = 0; i < largura * altura; i++) {
    const e = rgbe[i * 4 + 3];
    const f = e ? Math.pow(2, e - 136) : 0; // 2^(e-128) / 256
    dados[i * 4] = rgbe[i * 4] * f; dados[i * 4 + 1] = rgbe[i * 4 + 1] * f; dados[i * 4 + 2] = rgbe[i * 4 + 2] * f; dados[i * 4 + 3] = 1;
  }
  return { largura, altura, dados };
}
