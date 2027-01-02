/* convite-da-busca.test.js: o convite cabe no campo nas telas estreitas; a lupa e o nome do campo já dizem que é uma busca. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ajustarConvite } from "../js/utils.js";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");
const campo = ler("index.html").match(/<input[^>]*id="busca"[^>]*>/)[0];

test("o convite da busca é curto, e o campo continua com nome", () => {
  const convite = campo.match(/placeholder="([^"]*)"/)[1];
  assert.match(convite, /nome.*categoria.*uso/i);
  assert.ok(convite.length <= 24, `convite com ${convite.length} letras`);
  assert.match(campo, /aria-label="Buscar no catálogo"/);
});

test("na faixa estreita o convite é só Buscar, e volta inteiro quando ela acaba", () => {
  const faixa = Object.assign(new EventTarget(), { matches: true });
  const busca = { placeholder: "Nome, categoria ou uso" };
  const mudar = (vale) => {
    faixa.matches = vale;
    faixa.dispatchEvent(new Event("change"));
    return busca.placeholder;
  };
  ajustarConvite(busca, faixa);
  assert.equal(busca.placeholder, "Buscar");
  assert.equal(mudar(false), "Nome, categoria ou uso");
  assert.equal(mudar(true), "Buscar");
});

test("o main.js liga o convite antes de esperar a API, numa faixa que só existe com a letra grande", () => {
  const main = ler("main.js");
  const [chamada, em] = main.match(
    /ajustarConvite\(document\.getElementById\("busca"\), window\.matchMedia\("\(max-width: ([\d.]+)em\)"\)\);/,
  );
  assert.ok(main.indexOf(chamada) < main.indexOf("await esperarAte("));
  assert.ok(em * 16 < 320 && em * 20 < 320, "a 100% e a 125%, o convite inteiro cabe a 320 px");
  assert.ok(em * 32 >= 480, "a 200%, ele não cabe até 480 px");
});

test("onde a dica / some, o campo vazio usa o espaço dela", () => {
  const faixa = ler("css/header.css").split("@media (max-width: 53.75em)")[1].split("@media")[0];
  assert.match(faixa, /\.search-hint \{\s*display: none;/);
  assert.match(faixa, /\.search input:placeholder-shown \{\s*padding-right: 0\.8rem;/);
});
