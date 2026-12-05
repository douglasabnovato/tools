/* fontes.test.js — as fontes reserva medidas e o cabeçalho sem reticências (tools#71). Sem elas, o CLS a 420 px com o
   texto a 125% voltava a 0,416 (prova por mutação no #74). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync(new URL("../css/layout.css", import.meta.url), "utf8");
const header = readFileSync(new URL("../css/header.css", import.meta.url), "utf8");

const faces = [...layout.matchAll(/@font-face\s*{([^}]+)}/g)].map(([, corpo]) => corpo);
const face = (familia, peso) =>
  faces.find((c) => c.includes(`font-family: "${familia}"`) && new RegExp(`font-weight: ${peso}[ ;]`).test(c));

test("cada peso usado tem a sua fonte reserva, com as 4 medidas", () => {
  for (const [familia, peso] of [
    ["Inter reserva", 400],
    ["Inter reserva", 500],
    ["Inter reserva", 600],
    ["Space Grotesk reserva", 600],
  ]) {
    const c = face(familia, peso);
    assert.ok(c, `falta a @font-face "${familia}" ${peso}`);
    assert.match(c, /src: local\("Arial/, `${familia} ${peso}: a reserva é a Arial local`);
    for (const p of ["size-adjust", "ascent-override", "descent-override", "line-gap-override"]) {
      assert.match(c, new RegExp(`${p}: [0-9.]+%`), `${familia} ${peso}: falta ${p}`);
    }
  }
});

test("os tokens de fonte põem a reserva logo depois da fonte do Google", () => {
  assert.match(layout, /--font-body: "Inter", "Inter reserva",/);
  assert.match(layout, /--font-title: "Space Grotesk", "Space Grotesk reserva",/);
});

test("as abas do cabeçalho nunca cortam o nome com reticências (W-1.4.12)", () => {
  assert.doesNotMatch(header, /text-overflow:\s*ellipsis/);
  const estreito = header.slice(header.indexOf("@media (max-width: 22.4em)"));
  assert.ok(estreito.length > 30, "falta a consulta em em que desce as abas para a 2ª linha");
  assert.match(estreito, /flex-wrap: wrap/);
});
