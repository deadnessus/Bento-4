// Qual começo o jogo usa (01/01/2027). Normal: a cidade antiga. A versão "o mais perto da foto" de referência do
// dono começa no beco em primeira pessoa com a metralhadora: liga com ?beco no endereço, ou pelo botão
// "Versão da foto" da tela do começo (ele guarda a escolha só nesta aba e recarrega a página).
let pedido = false;
try { pedido = /[?&#]beco\b/.test(location.search + location.hash) || sessionStorage.getItem('ds0-modo') === 'beco'; } catch (e) { /* fora do navegador */ }
export const MODO = { beco: pedido };
export function trocarVersao() {
  try { if (pedido) sessionStorage.removeItem('ds0-modo'); else sessionStorage.setItem('ds0-modo', 'beco'); } catch (e) { /* sem memória da aba */ }
  location.reload();
}
