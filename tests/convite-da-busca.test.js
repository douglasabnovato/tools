/* convite-da-busca.test.js: o convite cabe no campo nas telas estreitas; a lupa e o nome do campo já dizem que é uma busca. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const campo = html.match(/<input[^>]*id="busca"[^>]*>/)[0];

test("o convite da busca é curto, e o campo continua com nome", () => {
  const convite = campo.match(/placeholder="([^"]*)"/)[1];
  assert.match(convite, /nome.*categoria.*uso/i);
  assert.ok(convite.length <= 24, `convite com ${convite.length} letras`);
  assert.match(campo, /aria-label="Buscar no catálogo"/);
});
