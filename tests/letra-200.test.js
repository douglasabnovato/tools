/* letra-200.test.js: com a letra do navegador aumentada, nada sai da tela no celular nem no tablet. As medidas no navegador
   estão no PR; aqui ficam os limites em em, que acompanham a letra, e as faixas que não existem com a letra normal. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (caminho) => readFileSync(new URL(`../css/${caminho}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
/* O corpo de todos os @media com esta condição, e se ela vale numa tela de `px` com a letra de `letra` px. */
const faixa = (css, midia) =>
  css
    .split(/\n(?= ?@media )/)
    .filter((b) => b.trimStart().startsWith(`@media ${midia}`))
    .join("\n");
const vale = (midia, px, letra) =>
  midia.split(", ").some((c) =>
    [...c.matchAll(/\((min|max)-width: ([\d.]+)(px|em)\)/g)].every(([, lado, n, u]) => {
      const limite = Number(n) * (u === "em" ? letra : 1);
      return lado === "min" ? px >= limite : px <= limite;
    }),
  );
const CELULAR = "(max-width: 15em)";

test("com a letra normal, a faixa do celular não existe; a 200%, ela vale de 320 a 375 px", () => {
  for (let px = 280; px <= 2000; px++) assert.equal(vale(CELULAR, px, 16), false, String(px));
  for (const px of [320, 360, 375]) assert.ok(vale(CELULAR, px, 32), String(px));
});

test("a busca desce para a 2ª linha no limite de sempre com a letra normal, e antes com a letra grande", () => {
  const limite = /@media (\(max-width: [\d.]+em\)) \{\s*\.header-inner \{\s*flex-wrap: wrap;/.exec(ler("header.css"))[1];
  assert.ok(vale(limite, 860, 16) && !vale(limite, 861, 16));
  assert.ok(vale(limite, 1024, 32));
});

test("as colunas de links do rodapé descem", () => {
  assert.match(faixa(ler("footer.css"), CELULAR), /\.footer-links \{[^}]*flex-wrap: wrap;/);
});

test("as etiquetas do card descem de linha em qualquer tela, em vez de terminar em reticências", () => {
  const css = ler("cards.css");
  const regra = (seletor) => css.match(new RegExp(`\\n\\.${seletor} \\{([^}]*)\\}`))[1];
  assert.match(regra("card-tags"), /flex-wrap: wrap;/);
  assert.match(regra("tag"), /max-width: 100%;/);
  assert.doesNotMatch(regra("tag") + regra("tag-price"), /ellipsis|overflow|nowrap/);
});

test("a largura mínima do card acompanha a letra e, com a letra normal, é a mesma de antes", () => {
  const css = ["layout.css", "detalhe.css"].map((f) => readFileSync(new URL(`../css/${f}`, import.meta.url), "utf8")).join("");
  const colunas = [...css.matchAll(/auto-fill, minmax\((.*), 1fr\)\)/g)].map((m) => m[1]);
  assert.equal(colunas.length, 3);
  for (const c of colunas) {
    const [, px, rem] = c.match(/^min\(100%, max\((\d+)px, ([\d.]+)rem\)\)$/);
    assert.equal(rem * 16, Number(px));
  }
});

test("o preço tem a margem menor no celular, para Descontinuado caber", () => {
  const css = readFileSync(new URL("../css/cards.css", import.meta.url), "utf8");
  assert.match(css, /@media \(max-width: 15em\) \{[\s\S]*\.tag-price \{[^}]*padding-inline: 0\.25rem;/);
});

test("a descrição do card tem limite de linhas com a letra normal e aparece inteira a 200%", () => {
  const css = ler("cards.css");
  const midias = [...css.matchAll(/@media ([^{]+) \{\s*\.card-desc \{[^}]*-webkit-line-clamp: none;/g)].map((m) =>
    m[1].replace(/\s+/g, " "),
  );
  assert.equal(midias.length, 1);
  for (let px = 280; px <= 2560; px++) assert.equal(vale(midias[0], px, 16), false, String(px));
  for (let px = 320; px <= 2560; px++) assert.ok(vale(midias[0], px, 32), String(px));
  assert.match(css, /\n\.card-desc \{[^}]*-webkit-line-clamp: 3;/);
  const celular = css.match(/@media \(max-width: 720px\) \{[\s\S]*?\n\}/)[0];
  assert.match(celular, /\.card-desc \{\s*font-size: 0\.875rem;\s*\}/);
  assert.doesNotMatch(celular, /line-clamp/);
});

test("no celular com a letra a 200%, todo texto da página pode quebrar a palavra longa, e não só os títulos", () => {
  assert.match(faixa(ler("layout.css"), CELULAR), /\n  main \{\s*overflow-wrap: anywhere;\s*hyphens: auto;\s*hyphenate-limit-chars: 8;/);
});

/* Fim de letra-200.test.js */
