/* preload-detalhe.js — pede os dois JSON da API junto com o HTML, só quando o endereço traz um id válido.
   A miniatura (o LCP do detalhe) só é conhecida quando eles chegam, e o fetch de api.js só sai depois de
   detalhe.js → api.js → config.js. Sem id, ou com id inválido, a página não usa os JSON e nada é pedido (R19 do tools#87).
   Script clássico no <head>, sem defer, em arquivo (a CSP não aceita script inline). O id segue o FORMATO_SLUG de detalhe.js;
   o host é o API_URL de config.js; o modo (CORS, sem credenciais) é o do fetch de api.js. */

(function () {
  try {
    const slug = new URLSearchParams(location.search || location.hash.slice(1)).get("id") ?? "";
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return;
    for (const lista of ["ferramentas", "hospedagens"]) {
      const link = document.createElement("link");
      link.rel = "preload";
      link.as = "fetch";
      link.crossOrigin = "anonymous";
      link.href = `https://learntech-content.douglasabnovato.workers.dev/v1/tools/${lista}.json`;
      document.head.append(link);
    }
  } catch {
    /* sem preload, a página segue igual: o fetch de api.js busca os JSON */
  }
})();
