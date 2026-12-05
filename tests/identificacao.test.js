/* identificacao.test.js: o script de identificação da API entra uma vez só, com o projeto e o aviso de privacidade.
   O document é simulado (sem jsdom): só o que o carregarIdentificacao usa. */
import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { API_URL } from "../js/config.js";
import { carregarIdentificacao } from "../js/api.js";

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
  assert.equal(s.src, `${API_URL.replace(/\/$/, "")}/sdk/identificacao.js`);
  assert.equal(s.defer, true, "o SDK não pode bloquear a renderização");
  assert.equal(s.dataset.projeto, "tools");
  assert.match(s.dataset.privacidade, /^https:\/\/.+\/privacy$/);
});

test("carregarIdentificacao não insere o SDK duas vezes", () => {
  carregarIdentificacao("tools");
  carregarIdentificacao("tools");
  assert.equal(inseridos.length, 1);
});
