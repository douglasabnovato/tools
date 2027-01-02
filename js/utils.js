/* utils.js — funções auxiliares sem dependência de DOM. */

/* Adia a execução até parar de receber chamadas por `espera` milissegundos. */
export function debounce(fn, espera = 300) {
  let temporizador;
  return (...args) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => fn(...args), espera);
  };
}

/* Deixa o texto em caixa baixa e sem acento, para a busca casar "codigo" com "código". */
export function normalizar(texto) {
  return String(texto).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

/* Confere se a API devolveu uma lista não vazia de itens com título e link; senão o site usa os dados locais. */
export function listaValida(lista) {
  return Array.isArray(lista) && lista.length > 0 && lista.every((item) => item && item.title && item.site_url);
}

/* Corta o texto em até `max` caracteres sem partir palavra, com reticências (ex.: meta description). */
export function cortarTexto(texto, max = 160) {
  const limpo = String(texto ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max - 1);
  const espaco = corte.lastIndexOf(" ");
  return `${(espaco > max / 2 ? corte.slice(0, espaco) : corte).replace(/[\s,.;:]+$/, "")}…`;
}

/* O convite do campo de busca: inteiro, ou só "Buscar" na faixa em que o inteiro não cabe (celular com a letra do navegador
   a 150% ou mais). O nome do campo, no aria-label, não muda. */
export function ajustarConvite(campo, faixaEstreita) {
  const inteiro = campo.placeholder;
  const aplicar = () => {
    campo.placeholder = faixaEstreita.matches ? "Buscar" : inteiro;
  };
  aplicar();
  faixaEstreita.addEventListener("change", aplicar);
}

/* Fim de utils.js */
