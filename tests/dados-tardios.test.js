/* dados-tardios.test.js — a resposta tardia da API troca os dados sem perder seção, filtro, busca e paginação
   (app.usarDados em js/renderer.js, regra do CLAUDE.md; critério 6 do MVP).

   O document é simulado (sem jsdom), como no identificacao.test.js: só o que o renderer.js usa. A tela é lida pelo que
   ele escreve: os chips pressionados, o texto do contador e os nomes dos cards. */
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../js/renderer.js";
import { TODAS, filtrarCatalogo } from "../js/filtros.js";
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
  focus() {}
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
  globalThis.history = { replaceState() {} };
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
