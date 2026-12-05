/* identificacao.test.js: o SDK de identificação da API (no HTML e na reserva do api.js) e a espera pela API na 1ª
   pintura (esperarAte, usado pelo main.js). O document é simulado (sem jsdom): só o que o carregarIdentificacao usa. */
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { API_URL } from "../js/config.js";
import { carregarIdentificacao, esperarAte } from "../js/api.js";

const PRIVACIDADE = "https://learn-tech-pied.vercel.app/privacy";
const SDK = `${API_URL.replace(/\/$/, "")}/sdk/identificacao.js`;

let inseridos;

beforeEach(() => {
  inseridos = [];
  globalThis.document = {
    getElementById: (id) => inseridos.find((s) => s.id === id) ?? null,
    createElement: (tag) => ({ tag, dataset: {} }),
    head: { appendChild: (s) => inseridos.push(s) },
  };
});

afterEach(() => {
  delete globalThis.document;
});

test("carregarIdentificacao insere o SDK da API, adiado, com o projeto e a página de privacidade", () => {
  carregarIdentificacao("tools");
  assert.equal(inseridos.length, 1);
  const [s] = inseridos;
  assert.equal(s.tag, "script");
  assert.equal(s.id, "learntech-sdk");
  assert.equal(s.src, SDK);
  assert.equal(s.defer, true, "o SDK não pode bloquear a renderização");
  assert.ok(!s.async, "com async, o navegador ignora o defer");
  assert.equal(s.dataset.projeto, "tools");
  assert.equal(s.dataset.privacidade, PRIVACIDADE);
});

test("carregarIdentificacao não insere o SDK duas vezes", () => {
  carregarIdentificacao("tools");
  carregarIdentificacao("tools");
  assert.equal(inseridos.length, 1);
});

/* O SDK de produção está direto no HTML (R19 do Esp QA do #79). O id dele é o que impede o carregarIdentificacao de pôr
   um 2º SDK na página, e a configuração precisa ser a mesma da reserva do api.js. */
for (const pagina of ["index.html", "detalhe.html"]) {
  test(`${pagina}: o SDK no HTML tem o id que evita o duplicado, defer e a mesma configuração do api.js`, () => {
    const html = readFileSync(new URL(`../${pagina}`, import.meta.url), "utf8").replace(/<!--[\s\S]*?-->/g, "");
    const tags = [...html.matchAll(/<script\b([^>]*)>/g)].map(([, a]) => {
      const atributos = new Map();
      for (const [, nome, valor] of a.matchAll(/([\w-]+)(?:\s*=\s*"([^"]*)")?/g)) atributos.set(nome, valor ?? "");
      return atributos;
    });
    const sdk = tags.filter((t) => t.get("src") === SDK);
    assert.equal(sdk.length, 1, `${pagina}: o SDK deve aparecer uma vez`);
    const [t] = sdk;
    assert.equal(t.get("id"), "learntech-sdk");
    assert.ok(t.has("defer"), "sem defer, o SDK bloqueia a montagem da página");
    assert.ok(!t.has("async"), "com async, o navegador ignora o defer");
    assert.equal(t.get("data-projeto"), "tools");
    assert.equal(t.get("data-privacidade"), PRIVACIDADE);

    /* A reserva do api.js gera o mesmo script. */
    carregarIdentificacao("tools");
    const [s] = inseridos;
    assert.deepEqual(
      [s.id, s.src, s.dataset.projeto, s.dataset.privacidade],
      [t.get("id"), t.get("src"), t.get("data-projeto"), t.get("data-privacidade")],
    );
  });
}

/* esperarAte decide se a 1ª pintura usa a API ou a cópia local (main.js, 1.500 ms). */
const rodarMicrotarefas = () => new Promise((ok) => setImmediate(ok));

test("esperarAte devolve undefined no tempo limite, e não antes, se a API não responde", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let resultado = "pendente";
  esperarAte(new Promise(() => {}), 1500).then((v) => (resultado = v));
  t.mock.timers.tick(1499);
  await rodarMicrotarefas();
  assert.equal(resultado, "pendente", "devolveu antes do tempo limite");
  t.mock.timers.tick(1);
  await rodarMicrotarefas();
  assert.equal(resultado, undefined, "não devolveu no tempo limite");
});

test("esperarAte devolve o valor da API quando ela responde antes do tempo limite", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let resultado = "pendente";
  let responder;
  esperarAte(new Promise((ok) => (responder = ok)), 1500).then((v) => (resultado = v));
  t.mock.timers.tick(800);
  responder(["catalogo"]);
  await rodarMicrotarefas();
  assert.deepEqual(resultado, ["catalogo"]);
});
