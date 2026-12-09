/* copias-geradas.test.js — toda cópia gerada pela API (cabeçalho "GERADO por learntech-content") fica fora do Prettier.
   O npm run copias grava JSON cru; se o Prettier formatar a cópia, o copias:conferir do learntech-content passa a dizer
   "desatualizado" em toda rodada, e a diferença real se perde no meio da de formato (item 42 da fila, 09/12/2026). */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as prettier from "prettier";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PASTAS = ["data", "js"];

function gerados(pasta) {
  return fs.readdirSync(path.join(RAIZ, pasta), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(pasta, e.name);
    if (e.isDirectory()) return gerados(rel);
    if (!e.name.endsWith(".js")) return [];
    return fs.readFileSync(path.join(RAIZ, rel), "utf8").startsWith("/* GERADO por learntech-content") ? [rel] : [];
  });
}

test("as cópias geradas estão no .prettierignore", async () => {
  const lista = PASTAS.flatMap(gerados);
  assert.ok(lista.length > 0, "nenhuma cópia gerada encontrada: o cabeçalho mudou?");
  const fora = [];
  for (const rel of lista) {
    const info = await prettier.getFileInfo(path.join(RAIZ, rel), { ignorePath: path.join(RAIZ, ".prettierignore") });
    if (!info.ignored) fora.push(rel.split(path.sep).join("/"));
  }
  assert.deepEqual(fora, [], "cópias geradas que o Prettier formataria: ponha no .prettierignore");
});

/* Fim de copias-geradas.test.js */
