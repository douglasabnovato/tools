# MVP: tools

**Nível:** N3 (produto). Proposta do Claude em 10/11/2026; o autor confirma.
**Resumo:** 10 de 12 aplicáveis atendidos (02/01/2027)
**Finalizado:** não. Falta do código: LCP do detalhe abaixo de 2,5 s (3,2 s na produção em 09/12; o preload do #87 está na developer, e a medida espera o deploy). Falta do autor: criar o site no GoatCounter, a ferramenta de medição escolhida (#24), e levar a `developer` para a `main`.

Régua: `engenharia/arquitetura/padroes.md`. "Atende" só com comando, data e resultado.

## Problema e público
O catálogo de ferramentas e hospedagens do dia a dia de quem desenvolve, com para que serve cada uma e quando usar (README).

## Critérios (10/11/2026)

| # | Critério | Situação | Evidência |
|---|---|---|---|
| 1 | Problema e público claros | Atende | O catálogo de ferramentas e hospedagens do dia a dia de quem desenvolve, com para que serve cada uma e quando usar (README). |
| 2 | Hipótese a validar | Atende | Acreditamos que **as ferramentas que o autor usa de verdade, com o uso descrito** farão **quem monta o ambiente de estudo procurar no tools a próxima ferramenta**. Saberemos quando **pelo menos 1 em cada 5 visitas do mês fizer uma busca**. Métrica: visitas com ao menos uma busca, sobre o total de visitas; a busca vira um evento com nome fixo, sem o texto digitado. Aceita pelo autor em 02/01/2027, na versão da revisão de 27/12/2026 ([hipoteses.md](https://github.com/douglasabnovato/learntech-content/blob/main/docs/estrategia/hipoteses.md), [learntech-content#23](https://github.com/douglasabnovato/learntech-content/issues/23)). |
| 3 | Fluxo principal completo | Atende | `npm run e2e` no learntech-content contra a produção em 20/11/2026: fluxos, acessibilidade, capturas, estabilidade e estados passaram. O workflow `e2e` roda na CI do learntech-content a cada push na `main` (sucesso em 19/11/2026) e toda segunda-feira ([learntech-content#10](https://github.com/douglasabnovato/learntech-content/issues/10)). Fluxos deste site: busca encontra uma ferramenta, detalhe. |
| 4 | Escopo enxuto | Atende | Seção "Fora do MVP" abaixo, com as decisões do autor. |
| 5 | Medição de uso | Não atende | Sem painel de visitas. A API registra só as identificações (D1). O autor escolheu o GoatCounter em 02/01/2027 ([medicao.md](https://github.com/douglasabnovato/learntech-content/blob/main/docs/estrategia/medicao.md)). Falta ele criar o site lá, e depois ligar a coleta no código ([learntech-content#24](https://github.com/douglasabnovato/learntech-content/issues/24)). |
| 6 | Falhas tratadas | Atende | `e2e/estados.spec.mjs` no learntech-content contra a produção em 20/11/2026, 2 rodadas sem falha: home com a API lenta e fora do ar (cópia de reserva), detalhe com "Carregando detalhes..." com a API lenta e "Detalhes indisponíveis" com "Tentar novamente" com a API fora, busca sem resultado com "Nada encontrado"; falha da API coberta por `tests/api.test.js`. |
| 7 | Desempenho aceitável | Parcial | Lighthouse móvel na produção em 09/12/2026, 3 rodadas por página ([`docs/claudeia/08-lighthouse-2026-12-09.md`](claudeia/08-lighthouse-2026-12-09.md)): home 100 de performance, com LCP de 1,6 s; detalhe 93, com LCP de 3,2 s, ainda acima da meta de 2,5 s. As 4 categorias ficam em 90 ou mais nas 6 rodadas, o que cumpre a [#58](https://github.com/douglasabnovato/tools/issues/58). O LCP do detalhe é o conteúdo da ferramenta, que espera o JSON da API. Na `developer`, e ainda não na produção: o preconnect para o host da API ([#86](https://github.com/douglasabnovato/tools/pull/86)) e o preload dos JSON e dos módulos ([#87](https://github.com/douglasabnovato/tools/pull/87)). CLS no celular com rede lenta (`e2e/estabilidade.spec.mjs`, 20/11/2026): 0,001 e 0. Falta medir de novo depois do deploy da `developer` na `main`, que é do autor. |
| 8 | Acessibilidade básica | Atende | Produção, axe em 20/11/2026 (`npm run e2e`, projeto acessibilidade): 0 violações em home e ferramenta. Lighthouse de acessibilidade de 99 a 100 na produção em 19/11/2026. |
| 9 | Segurança e conformidade | Atende | `npm audit --omit=dev` em 10/11/2026: 0 vulnerabilidades. Alertas do Dependabot ligados (`gh api -i repos/douglasabnovato/tools/vulnerability-alerts` responde 204 em 02/01/2027), com 0 abertos. Sem segredo no código. CSP por `meta` conferida na produção em 02/01/2027, na home, no detalhe e na 404 ([#59](https://github.com/douglasabnovato/tools/issues/59)). |
| 10 | Entrega confiável | Atende | `gh api repos/douglasabnovato/tools/rulesets` em 10/11/2026: ruleset "main protegida" ativo (check `verificar` obrigatório, sem force push, sem apagar a `main`). CI em todo push e PR. |
| 11 | Testes dos fluxos críticos | Atende | CI da `developer` em 10/11/2026 (run 42853869995): 14 testes, 14 passando, 0 pulados. |
| 12 | Documentação honesta | Atende | Os comandos `npm run` citados existem; `copias`, `sitemaps` e `validar` são da API (conferido em 10/11/2026). Contagens do README conferidas com a API. |

## Critérios com issue em outro repositório

Critério do MVP: C2 (learntech-content#23)

Critério do MVP: C5 (learntech-content#24)

Critério do MVP: C9 (learntech-content#27)

## Fora do MVP
- Domínio próprio e qualquer serviço pago: o ambiente fica gratuito (decisão do autor, 10/11/2026).
- Identificação opcional: a identificação obrigatória continua ([learntech-content#5](https://github.com/douglasabnovato/learntech-content/issues/5), não autorizada pelo autor em 10/11/2026).
- Votação de temas nos cards de programa ([learntech-content#4](https://github.com/douglasabnovato/learntech-content/issues/4), aguardando o autor).
- Filtro por modelo de cobrança ([#56](https://github.com/douglasabnovato/tools/issues/56)): entregue na `developer` em 12/11/2026 (c976e62). Vale depois do deploy.
- Medição do catálogo ([#57](https://github.com/douglasabnovato/tools/issues/57)): depois do MVP.

## Histórico
- 10/11/2026: primeira tabela, depois do ciclo de acessibilidade e busca nos quatro sites.
- 09/12/2026: critério 7 atualizado com o Lighthouse móvel na produção (home 100 e LCP de 1,6 s; detalhe 93 e LCP de 3,2 s) e o #86 e o #87 na `developer`. Segue Parcial pelo LCP do detalhe.
- 02/01/2027: critério 2 atendido, com a hipótese aceita pelo autor. Critério 9 atendido, com os alertas do Dependabot ligados e a CSP na produção. Critério 5: GoatCounter escolhido.
