/* copias-geradas.test.js — as cópias geradas pela API (cabeçalho "GERADO por learntech-content") ficam como o gerador grava.
   O npm run copias grava JSON cru; se o Prettier formatar a cópia, o copias:conferir do learntech-content passa a dizer
   "desatualizado" em toda rodada, e a diferença real se perde no meio da de formato (item 42 da fila, 09/12/2026).
   E o corpo de cada uma tem de ser o JSON cru do gerador: uma cópia formatada à mão, mesmo no .prettierignore, cai (item 45). */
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

/* O corpo da cópia depois do cabeçalho: a declaração com o JSON.stringify(valor, null, 2) do gerador. A busca
   preguiçosa para no primeiro ";" + quebra de linha seguido do fim: dentro do JSON, toda quebra de linha num texto
   vem escapada. */
const FORMA = /^\/\* GERADO[\s\S]*?\*\/\n\n(?:export )?const \w+ = ([\s\S]*?);\n(?:\nexport default \w+;\n)?$/;

function foraDoCru(lista) {
  return lista.filter((rel) => {
    const m = fs.readFileSync(path.join(RAIZ, rel), "utf8").replace(/\r\n/g, "\n").match(FORMA);
    if (!m) return true;
    try {
      return JSON.stringify(JSON.parse(m[1]), null, 2) !== m[1];
    } catch {
      return true;
    }
  });
}

const comBarra = (rel) => rel.split(path.sep).join("/");

test("as cópias geradas estão no .prettierignore", async () => {
  const lista = PASTAS.flatMap(gerados);
  assert.ok(lista.length > 0, "nenhuma cópia gerada encontrada: o cabeçalho mudou?");
  const fora = [];
  for (const rel of lista) {
    const info = await prettier.getFileInfo(path.join(RAIZ, rel), { ignorePath: path.join(RAIZ, ".prettierignore") });
    if (!info.ignored) fora.push(comBarra(rel));
  }
  assert.deepEqual(fora, [], "cópias geradas que o Prettier formataria: ponha no .prettierignore");
});

test("o corpo de cada cópia é o JSON cru do gerador, não uma versão formatada à mão", () => {
  const fora = foraDoCru(PASTAS.flatMap(gerados)).map(comBarra);
  assert.deepEqual(fora, [], "cópias que não são a saída crua do gerador: rode npm run copias no learntech-content");
});

/* Os arquivos do bloco de cópias do .prettierignore: as linhas depois do comentário "# Cópias geradas", até a primeira
   linha vazia. Uma pasta termina em "/" e conta com todos os .js de dentro. Quem muda o cabeçalho "GERADO" tira o
   arquivo das 2 checagens acima; este bloco não depende do cabeçalho (item 47, X9 da R19 da Esp QA no item 45). */
function doBlocoDeCopias() {
  const linhas = fs.readFileSync(path.join(RAIZ, ".prettierignore"), "utf8").split(/\r?\n/);
  const inicio = linhas.findIndex((l) => l.startsWith("# Cópias geradas"));
  if (inicio < 0) return [];
  const bloco = [];
  for (const l of linhas.slice(inicio + 1)) {
    if (!l.trim()) break;
    if (!l.startsWith("#")) bloco.push(l.trim());
  }
  return bloco.flatMap((e) =>
    e.endsWith("/")
      ? fs
          .readdirSync(path.join(RAIZ, e))
          .filter((n) => /\.(js|jsx)$/.test(n))
          .map((n) => e + n)
      : [e],
  );
}

test("todo arquivo do bloco de cópias do .prettierignore tem o cabeçalho GERADO", () => {
  const bloco = doBlocoDeCopias();
  assert.ok(bloco.length > 0, "o bloco de cópias do .prettierignore sumiu?");
  const sem = bloco.filter((rel) => !fs.readFileSync(path.join(RAIZ, rel), "utf8").startsWith("/* GERADO por learntech-content"));
  assert.deepEqual(sem, [], "cópias do bloco sem o cabeçalho GERADO: rode npm run copias no learntech-content");
});

/* Fim de copias-geradas.test.js */
