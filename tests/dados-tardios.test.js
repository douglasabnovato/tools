/* dados-tardios.test.js — a resposta tardia da API troca os dados sem perder seção, filtro, busca e paginação
   (app.usarDados em js/renderer.js, regra do CLAUDE.md; critério 6 do MVP).

   O document é simulado (sem jsdom), como no identificacao.test.js: só o que o renderer.js usa. A tela é lida pelo que
   ele escreve: os chips pressionados, o texto do contador e os nomes dos cards. */
import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../js/renderer.js";
import { TODAS, filtrarCatalogo, contarCategorias, contarPrecos } from "../js/filtros.js";
import { toolsList } from "../data/tools.js";
import { hostsList } from "../data/host.js";

const PARTES = [".card", "img", ".go", ".nome", ".card-desc", ".tag-cat", ".tag-price"];

class No {
  constructor(tag, fragmento = false) {
    this.tag = tag;
    this.fragmento = fragmento;
    this.filhos = [];
    this.atributos = new Map();
    this.dataset = {};
    this.ouvintes = {};
    this.textContent = "";
    this.hidden = false;
    this.classList = { add() {}, remove() {}, toggle() {} };
  }
  setAttribute(n, v) {
    this.atributos.set(n, String(v));
  }
  getAttribute(n) {
    return this.atributos.get(n) ?? null;
  }
  removeAttribute(n) {
    this.atributos.delete(n);
  }
  addEventListener(tipo, f) {
    (this.ouvintes[tipo] ??= []).push(f);
  }
  /* Um fragmento entrega os filhos, como no DOM. */
  replaceChildren(...nos) {
    this.filhos = nos.flatMap((n) => (n.fragmento ? n.filhos : [n]));
  }
  appendChild(n) {
    this.filhos.push(...(n.fragmento ? n.filhos : [n]));
    return n;
  }
  append(...nos) {
    this.filhos.push(...nos);
  }
  after() {}
  /* O foco é do document, como no navegador: o renderer o lê em document.activeElement (tools#82). */
  focus() {
    document.activeElement = this;
  }
  contains(no) {
    return this.filhos.some((f) => f === no || f.contains?.(no));
  }
  get children() {
    return this.filhos;
  }
  get offsetWidth() {
    return 0;
  }
  get parentElement() {
    return (this.pai ??= new No("div"));
  }
  /* Só os seletores que o renderer usa: [data-x] e [data-x="v"], no próprio elemento. */
  closest(seletor) {
    const [, nome, valor] = /^\[data-([\w-]+)(?:="([^"]*)")?\]$/.exec(seletor) ?? [];
    return nome in this.dataset && (valor === undefined || this.dataset[nome] === valor) ? this : null;
  }
}

/* O <template id="modelo-card">: cada cópia é um fragmento com o <a class="card"> e as partes que o criarCard preenche. */
function modeloDeCard() {
  const modelo = new No("template");
  modelo.content = {
    cloneNode() {
      const partes = Object.fromEntries(PARTES.map((p) => [p, new No(p)]));
      const card = partes[".card"];
      card.partes = partes;
      const fragmento = new No("#fragmento", true);
      fragmento.filhos = [card];
      fragmento.querySelector = (s) => partes[s];
      return fragmento;
    },
  };
  return modelo;
}

let pagina;

/** Monta a página com a URL dada. Com `carregando`, o iniciar espera o DOMContentLoaded. */
function abrir(busca = "", { carregando = false } = {}) {
  const ids = new Map();
  const doDocumento = [];
  globalThis.window = { addEventListener() {}, scrollY: 0 };
  globalThis.location = { search: busca, pathname: "/tools/" };
  /* Como no navegador, o replaceState muda o endereço: um teste de clique antes da API lê a URL que o clique deixou
     (R19 do Esp QA do #80, item 3). */
  globalThis.history = {
    replaceState(_estado, _titulo, url) {
      location.search = url.startsWith("?") ? url : "";
    },
  };
  globalThis.document = {
    readyState: carregando ? "loading" : "complete",
    title: "",
    activeElement: null,
    documentElement: new No("html"),
    getElementById: (id) => {
      if (!ids.has(id)) ids.set(id, id === "modelo-card" ? modeloDeCard() : new No(id));
      return ids.get(id);
    },
    createElement: (tag) => new No(tag),
    createDocumentFragment: () => new No("#fragmento", true),
    addEventListener: (tipo, f) => doDocumento.push([tipo, f]),
  };
  pagina = {
    el: (id) => document.getElementById(id),
    carregou: () => doDocumento.filter(([t]) => t === "DOMContentLoaded").forEach(([, f]) => f()),
  };
  return pagina;
}

beforeEach(() => {
  pagina = null;
});

afterEach(() => {
  for (const g of ["window", "location", "history", "document"]) delete globalThis[g];
});

/* O que a tela mostra. */
const pressionado = (barra) => {
  const chips = pagina.el(barra).filhos.filter((c) => c.getAttribute("aria-pressed") === "true");
  assert.equal(chips.length, 1, `${barra}: um chip pressionado`);
  const [chip] = chips;
  return chip.dataset.categoria ?? chip.dataset.preco;
};
/* O número de cada chip da barra, na ordem da tela (o chip é o texto e o <span> da contagem). */
const numeros = (barra) =>
  pagina.el(barra).filhos.map((c) => [c.dataset.categoria ?? c.dataset.preco, Number(c.filhos.at(-1).textContent)]);
const nomes = () => pagina.el("catalogo").filhos.map((c) => c.partes[".nome"].textContent);
const contador = () => pagina.el("contador").textContent;
const clicar = (id, alvo) => pagina.el(id).ouvintes.click.forEach((f) => f({ target: alvo }));

/* Os dados da API: a cópia local sem o 1º item e com 3 novos na categoria e cobrança da URL. */
const CATEGORIA = "Código";
const PRECO = "Freemium";
const BUSCA = "navegador";
const nova = (n, extra = {}) => ({
  title: `Nova ${n}`,
  description: "Ferramenta no navegador que só a API conhece.",
  category: CATEGORIA,
  pricing: PRECO,
  thumb: "https://exemplo.dev/nova.webp",
  site_url: "https://exemplo.dev/",
  ...extra,
});
const daApi = [nova(1), ...toolsList.slice(1), nova(2), nova(3)];
const filtrados = (lista, filtros) => filtrarCatalogo(lista, { categoria: TODAS, preco: TODAS, busca: "", ...filtros });

test("os dados do teste têm itens para mudar a contagem e a paginação", () => {
  /* Guarda de N: sem estes mínimos, o teste passaria sem trocar nada na tela. */
  assert.ok(toolsList.length > 24, `só ${toolsList.length} ferramentas: o 2º "Ver mais" não mudaria nada`);
  assert.ok(filtrados(toolsList, { categoria: CATEGORIA, preco: PRECO }).length >= 3);
  assert.ok(hostsList.length >= 5);
  /* A busca deixa menos cards que só a categoria e a cobrança, antes e depois da API. */
  for (const lista of [toolsList, daApi]) {
    const comBusca = filtrados(lista, { categoria: CATEGORIA, preco: PRECO, busca: BUSCA }).length;
    assert.ok(comBusca > 0);
    assert.ok(comBusca < filtrados(lista, { categoria: CATEGORIA, preco: PRECO }).length);
  }
  assert.notDeepEqual(
    filtrados(daApi, { categoria: CATEGORIA, preco: PRECO }).map((i) => i.title),
    filtrados(toolsList, { categoria: CATEGORIA, preco: PRECO }).map((i) => i.title),
  );
});

test("com categoria, cobrança e busca da URL, a API troca os cards e mantém os filtros", () => {
  /* A busca da URL estreita a lista: sem ela, a categoria e a cobrança mostrariam mais cards. */
  const filtros = { categoria: CATEGORIA, preco: PRECO, busca: BUSCA };
  abrir(`?c=${encodeURIComponent(CATEGORIA)}&preco=${PRECO}&q=${BUSCA}`);
  const app = createApp({ toolsList, hostsList });
  const antes = filtrados(toolsList, filtros);
  assert.deepEqual(
    nomes(),
    antes.slice(0, 12).map((i) => i.title),
  );

  app.usarDados({ toolsList: daApi, hostsList });

  const depois = filtrados(daApi, filtros);
  assert.notEqual(depois.length, antes.length, "a API muda a contagem");
  assert.equal(pressionado("filtros"), CATEGORIA);
  assert.equal(pressionado("filtro-preco"), PRECO);
  assert.equal(pagina.el("busca").value, BUSCA);
  assert.deepEqual(
    nomes(),
    depois.slice(0, 12).map((i) => i.title),
  );
  assert.equal(contador(), `Exibindo ${Math.min(12, depois.length)} de ${depois.length} ferramentas`);
  /* Os números dos chips também vêm da lista nova: cada barra conta dentro do filtro da outra (R19 do #80, item 2). */
  const naCobranca = filtrados(daApi, { preco: PRECO });
  const naCategoria = filtrados(daApi, { categoria: CATEGORIA });
  assert.deepEqual(numeros("filtros"), [[TODAS, naCobranca.length], ...contarCategorias(naCobranca)]);
  assert.deepEqual(numeros("filtro-preco"), [[TODAS, naCategoria.length], ...contarPrecos(naCategoria)]);
  assert.notEqual(naCobranca.length, filtrados(toolsList, { preco: PRECO }).length, "a API muda os números");
});

test("depois da API, a aba Hospedagens mostra a lista nova, e não só a seção aberta (R19 do #80, item 1)", () => {
  const hosts = [nova(8, { category: hostsList[0].category, pricing: hostsList[0].pricing }), ...hostsList.slice(1)];
  abrir();
  const app = createApp({ toolsList, hostsList });

  app.usarDados({ toolsList: daApi, hostsList: hosts });
  clicar("aba-host");

  assert.deepEqual(
    nomes(),
    hosts.slice(0, 12).map((i) => i.title),
  );
  assert.equal(contador(), `Exibindo ${hosts.length} de ${hosts.length} hospedagens`);
});

test("um filtro clicado antes da API continua depois dela (R19 do #80, item 3)", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  clicar(
    "filtros",
    pagina.el("filtros").filhos.find((c) => c.dataset.categoria === CATEGORIA),
  );
  clicar(
    "filtro-preco",
    pagina.el("filtro-preco").filhos.find((c) => c.dataset.preco === PRECO),
  );
  assert.equal(location.search, `?c=${encodeURIComponent(CATEGORIA)}&preco=${PRECO}`);

  app.usarDados({ toolsList: daApi, hostsList });

  const depois = filtrados(daApi, { categoria: CATEGORIA, preco: PRECO });
  assert.equal(pressionado("filtros"), CATEGORIA);
  assert.equal(pressionado("filtro-preco"), PRECO);
  assert.deepEqual(
    nomes(),
    depois.slice(0, 12).map((i) => i.title),
  );
});

test("a paginação do Ver mais continua depois da API", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  clicar("ver-mais");
  assert.equal(nomes().length, 24);

  app.usarDados({ toolsList: daApi, hostsList });

  assert.deepEqual(
    nomes(),
    daApi.slice(0, 24).map((i) => i.title),
  );
  assert.equal(contador(), `Exibindo 24 de ${daApi.length} ferramentas`);
  assert.equal(pagina.el("ver-mais").hidden, false);
});

test("a seção de hospedagens continua, com a lista nova da API", () => {
  const hosts = [nova(9, { category: hostsList[0].category, pricing: hostsList[0].pricing }), ...hostsList];
  abrir(`?s=host&c=${encodeURIComponent(hostsList[0].category)}`);
  const app = createApp({ toolsList, hostsList });

  app.usarDados({ toolsList: daApi, hostsList: hosts });

  const depois = filtrados(hosts, { categoria: hostsList[0].category });
  assert.equal(pressionado("filtros"), hostsList[0].category);
  assert.deepEqual(
    nomes(),
    depois.slice(0, 12).map((i) => i.title),
  );
  assert.equal(contador(), `Exibindo ${depois.length} de ${depois.length} ${depois.length === 1 ? "hospedagem" : "hospedagens"}`);
});

test("se a categoria some da API, o filtro volta para Todas e a cobrança fica", () => {
  abrir(`?c=${encodeURIComponent(CATEGORIA)}&preco=${PRECO}`);
  const app = createApp({ toolsList, hostsList });
  const semCategoria = toolsList.filter((i) => i.category !== CATEGORIA);

  app.usarDados({ toolsList: semCategoria, hostsList });

  const depois = filtrados(semCategoria, { preco: PRECO });
  assert.equal(pressionado("filtros"), TODAS);
  assert.equal(pressionado("filtro-preco"), PRECO);
  assert.deepEqual(
    nomes(),
    depois.slice(0, 12).map((i) => i.title),
  );
  assert.equal(contador(), `Exibindo 12 de ${depois.length} ferramentas`);
});

test("a API antes do DOMContentLoaded: a página já abre com a lista nova e o filtro da URL", () => {
  /* O main.js de hoje não chega aqui: ele chama o createApp depois do esperarAte, já com a página carregada. O teste
     guarda o caminho para quem mudar essa ordem (R19 do #80, item 4). */
  /* "Nova 1" é de uma categoria que a cópia local também tem; a URL pede a cobrança que só existe na API. */
  const soNaApi = [nova(1, { pricing: "Assinatura" }), ...toolsList];
  abrir("?preco=Assinatura", { carregando: true });
  const app = createApp({ toolsList, hostsList });
  app.usarDados({ toolsList: soNaApi, hostsList });
  assert.deepEqual(nomes(), [], "nada desenhado antes do DOMContentLoaded");

  pagina.carregou();

  assert.equal(pressionado("filtro-preco"), "Assinatura");
  assert.deepEqual(nomes(), ["Nova 1"]);
  assert.equal(contador(), "Exibindo 1 de 1 ferramenta");
});

test("a API não religa os eventos: um clique no Ver mais anda 12 cards, não 24", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  const contagem = (id) => (pagina.el(id).ouvintes.click ?? []).length;
  const antes = ["ver-mais", "filtros", "filtro-preco", "catalogo", "limpar-busca", "alternar-tema"].map(contagem);

  app.usarDados({ toolsList: daApi, hostsList });
  app.usarDados({ toolsList: daApi, hostsList });

  assert.deepEqual(["ver-mais", "filtros", "filtro-preco", "catalogo", "limpar-busca", "alternar-tema"].map(contagem), antes);
  clicar("ver-mais");
  assert.equal(nomes().length, 24);
});

test("um chip clicado depois da API filtra a lista nova", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  app.usarDados({ toolsList: daApi, hostsList });

  const chip = pagina.el("filtros").filhos.find((c) => c.dataset.categoria === CATEGORIA);
  clicar("filtros", chip);

  const depois = filtrados(daApi, { categoria: CATEGORIA });
  assert.equal(pressionado("filtros"), CATEGORIA);
  assert.deepEqual(
    nomes(),
    depois.slice(0, 12).map((i) => i.title),
  );
  assert.ok(nomes().includes("Nova 1"));
});

/* tools#81: um link com filtro que só existe na API. A cópia local não tem o valor, e o lerUrl põe Todas; a URL
   continua com ele até a pessoa mexer nos filtros. */
const SO_NA_API = { category: "Laboratório", pricing: "Assinatura" };
const comNovos = [nova(1, SO_NA_API), nova(2, { category: SO_NA_API.category }), ...toolsList];
const LINK = `?c=${encodeURIComponent(SO_NA_API.category)}&preco=${SO_NA_API.pricing}`;

test("tools#81: os valores do link não existem na cópia local, só na API", () => {
  assert.equal(filtrados(toolsList, { categoria: SO_NA_API.category }).length, 0);
  assert.equal(filtrados(toolsList, { preco: SO_NA_API.pricing }).length, 0);
  assert.equal(filtrados(comNovos, { categoria: SO_NA_API.category }).length, 2);
});

test("tools#81: o link com filtro que só existe na API vale quando a API chega", () => {
  abrir(LINK);
  const app = createApp({ toolsList, hostsList });
  assert.equal(pressionado("filtros"), TODAS, "a cópia local não tem a categoria");
  assert.equal(pressionado("filtro-preco"), TODAS);
  clicar("ver-mais");

  app.usarDados({ toolsList: comNovos, hostsList });

  assert.equal(pressionado("filtros"), SO_NA_API.category);
  assert.equal(pressionado("filtro-preco"), SO_NA_API.pricing);
  assert.deepEqual(nomes(), ["Nova 1"]);
  assert.equal(contador(), "Exibindo 1 de 1 ferramenta");
  assert.equal(location.search, LINK, "o endereço continua o do link");
});

test("tools#81: o link vale também pela metade (só a categoria)", () => {
  abrir(`?c=${encodeURIComponent(SO_NA_API.category)}&preco=${PRECO}`);
  const app = createApp({ toolsList, hostsList });
  assert.equal(pressionado("filtro-preco"), PRECO, "a cobrança existe na cópia local");

  app.usarDados({ toolsList: comNovos, hostsList });

  assert.equal(pressionado("filtros"), SO_NA_API.category);
  assert.equal(pressionado("filtro-preco"), PRECO);
  /* "Nova 2" é a única da categoria nova com a cobrança do link. */
  assert.deepEqual(nomes(), ["Nova 2"]);
  assert.equal(contador(), "Exibindo 1 de 1 ferramenta");
});

test("tools#81: uma cobrança escolhida antes da API não é desfeita pelo link", () => {
  abrir(LINK);
  const app = createApp({ toolsList, hostsList });
  clicar(
    "filtro-preco",
    pagina.el("filtro-preco").filhos.find((c) => c.dataset.preco === PRECO),
  );
  assert.equal(location.search, `?preco=${PRECO}`, "o clique reescreve o endereço");

  app.usarDados({ toolsList: comNovos, hostsList });

  assert.equal(pressionado("filtros"), TODAS);
  assert.equal(pressionado("filtro-preco"), PRECO);
  assert.deepEqual(
    nomes(),
    filtrados(comNovos, { preco: PRECO })
      .slice(0, 12)
      .map((i) => i.title),
  );
});

test("tools#81: Todas clicado antes da API, ou a outra aba, também vencem o link", () => {
  abrir(LINK);
  const app = createApp({ toolsList, hostsList });
  clicar(
    "filtros",
    pagina.el("filtros").filhos.find((c) => c.dataset.categoria === TODAS),
  );
  app.usarDados({ toolsList: comNovos, hostsList });
  assert.equal(pressionado("filtros"), TODAS);
  assert.equal(pressionado("filtro-preco"), TODAS);

  abrir(LINK);
  const outro = createApp({ toolsList, hostsList });
  clicar("aba-host");
  outro.usarDados({ toolsList: comNovos, hostsList });
  assert.equal(pressionado("filtros"), TODAS);
  assert.deepEqual(
    nomes(),
    hostsList.slice(0, 12).map((i) => i.title),
  );
});

test("tools#81: um valor do link que nem a API conhece continua Todas, e o outro vale", () => {
  abrir(`?c=${encodeURIComponent(SO_NA_API.category)}&preco=Inexistente`);
  const app = createApp({ toolsList, hostsList });

  app.usarDados({ toolsList: comNovos, hostsList });

  assert.equal(pressionado("filtros"), SO_NA_API.category);
  assert.equal(pressionado("filtro-preco"), TODAS);
  assert.deepEqual(nomes(), ["Nova 1", "Nova 2"]);
});

test("tools#81: digitar na busca antes da API também vence o link (R19 do #83, item 1)", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    abrir(LINK);
    const app = createApp({ toolsList, hostsList });
    pagina.el("busca").value = BUSCA;
    pagina.el("busca").ouvintes.input.forEach((f) => f());
    mock.timers.tick(250);
    assert.equal(location.search, `?q=${BUSCA}`, "a busca reescreve o endereço sem o filtro que estava em Todas");

    app.usarDados({ toolsList: comNovos, hostsList });

    assert.equal(pressionado("filtros"), TODAS);
    assert.equal(pressionado("filtro-preco"), TODAS);
    assert.deepEqual(
      nomes(),
      filtrados(comNovos, { busca: BUSCA })
        .slice(0, 12)
        .map((i) => i.title),
    );
  } finally {
    mock.timers.reset();
  }
});

test("tools#81: o X da busca antes da API também vence o link", () => {
  abrir(`${LINK}&q=${BUSCA}`);
  const app = createApp({ toolsList, hostsList });
  clicar("limpar-busca");
  assert.equal(location.search, "", "o X reescreve o endereço");

  app.usarDados({ toolsList: comNovos, hostsList });

  assert.equal(pressionado("filtros"), TODAS);
  assert.equal(pressionado("filtro-preco"), TODAS);
  assert.equal(contador(), `Exibindo 12 de ${comNovos.length} ferramentas`);
});

/* tools#82 (WCAG 2.4.3): o chip ou o card redesenhado é outro elemento. Sem devolver o foco, quem usa o teclado cai
   no body a cada clique num chip e quando a API chega. O document simulado guarda o foco em activeElement; a prova com
   o navegador de verdade (Tab e Enter) fica para o e2e do #58. */
const comFoco = () => document.activeElement;
const chipDe = (barra, valor) => pagina.el(barra).filhos.find((c) => (c.dataset.categoria ?? c.dataset.preco) === valor);
const RARA = contarCategorias(toolsList).at(-1)[0];
const semRara = toolsList.filter((i) => i.category !== RARA);

test("foco: os dados têm chips e cards para o teste", () => {
  /* Guarda de N: com uma barra de 1 chip, voltar ao "primeiro" seria o mesmo que voltar ao certo. */
  assert.ok(contarCategorias(toolsList).length >= 4);
  assert.ok(contarPrecos(toolsList).length >= 2);
  assert.notEqual(RARA, CATEGORIA);
  assert.ok(semRara.length < toolsList.length && semRara.length >= 12);
});

for (const [barra, campo, valor] of [
  ["filtros", "categoria", CATEGORIA],
  ["filtro-preco", "preco", PRECO],
]) {
  test(`foco: o clique num chip de ${campo} devolve o foco ao chip novo de mesmo valor`, () => {
    abrir();
    createApp({ toolsList, hostsList });
    const velho = chipDe(barra, valor);
    velho.focus();
    clicar(barra, velho);
    const novo = comFoco();
    assert.notEqual(novo, velho, "o chip foi redesenhado");
    assert.equal(novo, chipDe(barra, valor));
    assert.equal(novo.getAttribute("aria-pressed"), "true");
    /* Desmarcar (clicar de novo) também mantém o foco no chip. */
    clicar(barra, novo);
    assert.equal(comFoco(), chipDe(barra, valor));
    assert.equal(comFoco().getAttribute("aria-pressed"), "false");
  });
}

test("foco: a API chega com o foco num chip, e ele volta ao chip novo de mesmo valor", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  chipDe("filtro-preco", PRECO).focus();
  app.usarDados({ toolsList: daApi, hostsList });
  assert.equal(comFoco(), chipDe("filtro-preco", PRECO));
});

test("foco: a API não tem mais o valor do chip com foco, e ele vai para o 1º chip da mesma barra", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  const rara = chipDe("filtros", RARA);
  rara.focus();
  clicar("filtros", rara);
  app.usarDados({ toolsList: semRara, hostsList });
  assert.equal(chipDe("filtros", RARA), undefined, "o chip sumiu");
  assert.equal(comFoco(), pagina.el("filtros").filhos[0]);
  assert.equal(comFoco().dataset.categoria, TODAS);
});

test("foco: a API chega com o foco num card que continua, e ele volta ao card novo", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  /* O 3º card continua na lista da API (ela só tira o 1º item). */
  const velho = pagina.el("catalogo").filhos[2];
  assert.ok(velho.href);
  velho.focus();
  app.usarDados({ toolsList: daApi, hostsList });
  assert.notEqual(comFoco(), velho, "o card foi redesenhado");
  assert.ok(pagina.el("catalogo").filhos.includes(comFoco()));
  assert.equal(comFoco().href, velho.href);
});

test("foco: com o foco fora da grade e dos chips, a API não o move", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  pagina.el("busca").focus();
  app.usarDados({ toolsList: daApi, hostsList });
  assert.equal(comFoco(), pagina.el("busca"));
});

test("foco: Limpar filtros, com o foco nele, leva o foco para a busca", () => {
  abrir("?q=zzzz-nada");
  createApp({ toolsList, hostsList });
  assert.equal(contador(), "Nenhuma ferramenta encontrada");
  const botao = pagina.el("catalogo").filhos[0].filhos.at(-1);
  assert.equal(botao.dataset.acao, "limpar");
  botao.focus();
  clicar("catalogo", botao);
  assert.equal(comFoco(), pagina.el("busca"));
  assert.ok(nomes().length > 0);
});

/* R19 do Esp QA do #84: o card pela identidade do item, e um destino quando ele some. */
const cards = () => pagina.el("catalogo").filhos;
const comDetalhe = toolsList.map((i) => ({ ...i, slug: i.title.toLowerCase().replace(/\W+/g, "-"), detalhe: true }));

test("foco: a API traz o slug e o detalhe, o endereço do card muda, e o foco volta ao card do mesmo item", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  const velho = cards()[2];
  velho.focus();
  /* A API também tira o 1º item: o card do mesmo item muda de posição, e só a identidade o acha. */
  app.usarDados({ toolsList: comDetalhe.slice(1), hostsList });
  assert.notEqual(comFoco(), velho);
  assert.equal(comFoco(), cards()[1]);
  assert.equal(comFoco().dataset.id, velho.dataset.id);
  assert.notEqual(comFoco().href, velho.href, "o endereço mudou");
});

test("foco: dois itens com o mesmo site, e o foco volta ao card certo", () => {
  const sites = toolsList.map((i) => i.site_url);
  const repetido = sites.find((s, i) => sites.indexOf(s) !== i);
  assert.ok(repetido, "guarda: a lista tem um site repetido");
  /* Os 2 itens do mesmo site vão para o começo da lista, para estarem juntos na tela. */
  const doSite = toolsList.filter((i) => i.site_url === repetido);
  const [, segundo] = doSite;
  const lista = [...doSite, ...toolsList.filter((i) => i.site_url !== repetido)];
  abrir();
  const app = createApp({ toolsList: lista, hostsList });
  const velho = cards().find((c) => c.dataset.id === segundo.title);
  assert.ok(velho && cards().filter((c) => c.href === velho.href).length === 2, "os 2 na tela");
  velho.focus();
  app.usarDados({ toolsList: lista, hostsList });
  assert.equal(comFoco().dataset.id, segundo.title);
});

test("foco: o card com foco sai da lista da API, e o foco vai ao card da mesma posição", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  const velho = cards()[1];
  velho.focus();
  app.usarDados({ toolsList: toolsList.filter((i) => i.title !== velho.dataset.id), hostsList });
  assert.ok(!cards().some((c) => c.dataset.id === velho.dataset.id), "o item saiu");
  assert.equal(comFoco(), cards()[1]);
});

test("foco: o último card com foco sai, e o foco vai ao novo último", () => {
  /* Uma categoria com menos cards que uma página, para o último da tela ser o último da lista. */
  const [poucos] = contarCategorias(toolsList).find(([, n]) => n >= 3 && n < 12);
  abrir(`?c=${encodeURIComponent(poucos)}`);
  const app = createApp({ toolsList, hostsList });
  const velho = cards().at(-1);
  assert.ok(cards().length >= 3 && cards().length < 12);
  velho.focus();
  app.usarDados({ toolsList: toolsList.filter((i) => i.title !== velho.dataset.id), hostsList });
  assert.equal(comFoco(), cards().at(-1));
});

test("foco: a API esvazia a lista com o foco num card, e ele vai ao Limpar filtros", () => {
  abrir();
  const app = createApp({ toolsList, hostsList });
  cards()[0].focus();
  app.usarDados({ toolsList: [], hostsList });
  assert.equal(contador(), "Nenhuma ferramenta encontrada");
  assert.equal(comFoco().dataset.acao, "limpar");
  assert.ok(pagina.el("catalogo").contains(comFoco()));
});

test("foco: o Ver mais leva o foco ao 1º card novo, e só se o foco estava nele", () => {
  abrir();
  createApp({ toolsList, hostsList });
  const verMais = pagina.el("ver-mais");
  verMais.focus();
  clicar("ver-mais", verMais);
  assert.equal(cards().length, 24);
  assert.equal(comFoco(), cards()[12]);
  /* Com o foco fora (o clique do mouse no Safari não foca o botão), nada se move. */
  pagina.el("busca").focus();
  clicar("ver-mais", verMais);
  assert.equal(comFoco(), pagina.el("busca"));
});
