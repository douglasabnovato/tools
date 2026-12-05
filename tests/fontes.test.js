/* fontes.test.js — as fontes reserva medidas e o cabeçalho sem reticências (tools#71). Sem a reserva, o CLS a 420 px
   com o texto a 125% voltava a 0,416 (prova por mutação no #74). Lê o CSS como regras (sem comentários), não como
   texto solto, para um trecho comentado ou fora do seletor não passar (R19 do Esp QA do #76). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (arquivo) => readFileSync(new URL(`../css/${arquivo}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** As regras de um trecho de CSS: { seletor, declaracoes: Map, filhas } (as filhas são as regras de um @media). */
function regras(css) {
  const lista = [];
  let i = 0;
  while (i < css.length) {
    const abre = css.indexOf("{", i);
    if (abre < 0) break;
    let fim = abre + 1;
    for (let nivel = 1; nivel > 0 && fim < css.length; fim++) {
      if (css[fim] === "{") nivel++;
      else if (css[fim] === "}") nivel--;
    }
    const seletor = css.slice(i, abre).trim().replace(/\s+/g, " ");
    const corpo = css.slice(abre + 1, fim - 1);
    const filhas = seletor.startsWith("@media") ? regras(corpo) : [];
    const declaracoes = new Map();
    if (!filhas.length) {
      for (const d of corpo.split(";")) {
        const p = d.indexOf(":");
        if (p > 0)
          declaracoes.set(
            d.slice(0, p).trim(),
            d
              .slice(p + 1)
              .trim()
              .replace(/\s+/g, " "),
          );
      }
    }
    lista.push({ seletor, declaracoes, filhas });
    i = fim;
  }
  return lista;
}

const layout = regras(ler("layout.css"));
const header = regras(ler("header.css"));
const todas = (lista) => lista.flatMap((r) => [r, ...todas(r.filhas)]);
const regra = (lista, seletor) => lista.find((r) => r.seletor === seletor);

/* Os valores medidos no Chromium em 04/12/2026 (o comentário do layout.css explica como). Quem medir de novo atualiza
   o CSS e esta tabela juntos. */
const MEDIDAS = [
  ["Inter reserva", "400", "Arial", { "size-adjust": "104.88%", "ascent-override": "92.49%", "descent-override": "22.88%" }],
  ["Inter reserva", "500", "Arial", { "size-adjust": "105.89%", "ascent-override": "91.6%", "descent-override": "22.66%" }],
  ["Inter reserva", "600", "Arial Bold", { "size-adjust": "101.69%", "ascent-override": "95.39%", "descent-override": "23.6%" }],
  ["Space Grotesk reserva", "600 700", "Arial Bold", { "size-adjust": "98.7%", "ascent-override": "99.3%", "descent-override": "29.4%" }],
];

test("cada peso usado tem a sua fonte reserva, na Arial certa e com as medidas de 04/12", () => {
  const faces = layout.filter((r) => r.seletor === "@font-face");
  for (const [familia, peso, arial, medidas] of MEDIDAS) {
    const f = faces.find((r) => r.declaracoes.get("font-family") === `"${familia}"` && r.declaracoes.get("font-weight") === peso);
    assert.ok(f, `falta a @font-face "${familia}" ${peso}`);
    assert.match(f.declaracoes.get("src"), new RegExp(`^local\\("${arial}"\\)`), `${familia} ${peso}: a reserva é a ${arial}`);
    for (const [prop, valor] of Object.entries({ ...medidas, "line-gap-override": "0%" })) {
      assert.equal(f.declaracoes.get(prop), valor, `${familia} ${peso}: ${prop}`);
    }
  }
});

test("os tokens põem a reserva logo depois da fonte do Google, e o corpo e os títulos usam os tokens", () => {
  const raiz = regra(layout, ":root").declaracoes;
  assert.match(raiz.get("--font-body"), /^"Inter", "Inter reserva",/);
  assert.match(raiz.get("--font-title"), /^"Space Grotesk", "Space Grotesk reserva",/);
  assert.equal(regra(layout, "body").declaracoes.get("font-family"), "var(--font-body)");
  assert.equal(regra(layout, "h1, h2, h3").declaracoes.get("font-family"), "var(--font-title)");
  assert.equal(regra(header, ".brand").declaracoes.get("font-family"), "var(--font-title)");
});

test("as abas do cabeçalho nunca cortam o nome (W-1.4.12) e descem inteiras na tela estreita (W-1.4.10)", () => {
  const ehAba = (seletor) => seletor.split(",").some((s) => /(^|\s)\.tab(?![\w-])/.test(s.trim()));
  for (const r of todas(header).filter((r) => ehAba(r.seletor))) {
    assert.ok(!r.declaracoes.has("text-overflow"), `${r.seletor}: text-overflow`);
    assert.ok(!r.declaracoes.has("max-width"), `${r.seletor}: max-width`);
    for (const p of ["overflow", "overflow-x"]) {
      assert.doesNotMatch(r.declaracoes.get(p) ?? "", /hidden|clip/, `${r.seletor}: ${p}`);
    }
  }
  const estreito = regra(header, "@media (max-width: 22.4em)");
  assert.ok(estreito, "falta a consulta em em que desce as abas para a 2ª linha");
  const abas = regra(estreito.filhas, ".tabs");
  assert.ok(abas, "falta a regra .tabs na consulta 22.4em");
  assert.equal(abas.declaracoes.get("flex-wrap"), "wrap");
  assert.equal(abas.declaracoes.get("flex-basis"), "100%");
});
