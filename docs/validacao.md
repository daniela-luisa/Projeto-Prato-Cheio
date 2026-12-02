# Validação — Prato Cheio

*Trabalho 3 · confronto do produto com os critérios de aceite escritos na Unidade 1*

Critérios copiados de [`docs/historias/analise.md`](historias/analise.md) (seção 1). Tudo foi verificado com o sistema integrado na `main`, rodando sobre **PostgreSQL 16**.

**Evidências usadas nesta página**

| Evidência | O que contém | Como reproduzir |
|---|---|---|
| [`evidencias/testes.txt`](evidencias/testes.txt) | Saída do `npm test`: **68 testes, 9 arquivos, todos passando** no PostgreSQL | `npm test` (ver README) |
| [`evidencias/cenarios-integracao.txt`](evidencias/cenarios-integracao.txt) | Requisições HTTP reais contra o servidor no ar (`npm start`), com status e corpo de cada resposta | `bash docs/evidencias/cenarios-integracao.sh` |
| [`evidencias/banco-apos-cenarios.txt`](evidencias/banco-apos-cenarios.txt) | Estado da tabela `doacoes` no PostgreSQL depois dos cenários | `SELECT id, tipo, quantidade, status, ong FROM doacoes` |
| CI no GitHub Actions | O mesmo `npm test` + subida da aplicação, a cada push e PR, com um PostgreSQL de serviço ([`ci.yml`](../.github/workflows/ci.yml)) | aba **Actions** do repositório — run verde do PR #25 ([#57](https://github.com/daniela-luisa/Projeto-Prato-Cheio/actions/runs/46798041924)) e da `main` depois do merge ([#58](https://github.com/daniela-luisa/Projeto-Prato-Cheio/actions/runs/46798609398)) |

## Critérios de aceite da Unidade 1

| # | Critério de aceite (da Unidade 1) | Atende? | Evidência |
|:--:|---|:--:|---|
| 1 | **H1 · Doação vencida** — Dado que o doador cadastra uma doação, quando a validade já passou, então o sistema rejeita e exibe mensagem de erro | **sim** | Teste `recusa doação com validade já vencida` ([doacoes.test.js](../tests/doacoes.test.js)); cenário 4: `validade já vencida` → HTTP 400; a tela mostra a mensagem da API. No fuso do Brasil a validade **de hoje** era recusada por engano (bug registrado em [refatoracoes.md](refatoracoes.md)); corrigido nesta iteração, coberto por `criarDoacao — validade no fuso do Brasil` ([regras.test.js](../tests/regras.test.js)) |
| 2 | **H1 · Campos obrigatórios** — Quando tenta publicar sem quantidade ou validade, o sistema impede a publicação | **sim** | Teste `recusa doação sem os campos obrigatórios` e mensagens em [regras.test.js](../tests/regras.test.js); cenário 4: `{"tipo":"Leite"}` → HTTP 400 e nada é gravado ([banco-apos-cenarios](evidencias/banco-apos-cenarios.txt) só tem as 4 doações válidas) |
| 3 | **H2 · Doação aceita não aparece** — Quando uma doação já foi aceita, ela não aparece mais como disponível | **sim** | Teste `remove a doação da lista de disponíveis depois de aceita`; cenário 1: depois do aceite, `GET /api/doacoes` → `[]` |
| 4 | **H2 · Nenhuma doação disponível** — Sem doações disponíveis, o sistema informa que não há doações | **sim** | API devolve `[]` (teste `devolve lista vazia quando não há disponíveis`, [repositorio.test.js](../tests/repositorio.test.js)); a tela mostra "Nenhuma doação disponível." ([index.html](../public/index.html), verificado manualmente na demo) |
| 5 | **H3 · Aceite de doação disponível** — Quando uma ONG aceita, o status muda para "aceita" e ela some para as demais | **sim** | Teste `marca a doação como aceita pela ONG`; cenário 1: `status: "aceita"`, `ong: "ONG Esperança"` |
| 6 | **H3 · Aceite de doação já aceita** — Quando outra ONG tenta aceitar, o sistema bloqueia e informa | **sim** | Testes `recusa aceitar uma doação que já foi aceita por outra ONG` e `só uma ONG consegue aceitar quando várias disputam` ([postgres.test.js](../tests/postgres.test.js)); cenário 3: duas ONGs ao mesmo tempo → uma HTTP 200, outra HTTP 400 |

### Regras de negócio e riscos da Unidade 1

A análise também definiu regras de negócio e uma mitigação de risco. Elas não eram critérios Dado/Quando/Então, mas fazem parte do que a Unidade 1 prometeu:

| Item da análise | Atende? | Evidência / situação |
|---|:--:|---|
| Regra 2 — doador só cancela antes do aceite; depois, contato com a coordenação | **sim** | 8 testes em [cancelamento.test.js](../tests/cancelamento.test.js); cenário 2: cancelar doação aceita → HTTP 400 "Entre em contato com a coordenação" |
| Regra 1 — limite de N doações aceitas e pendentes por ONG | **não** | Não implementada (ver abaixo) |
| Regra 3 — doação aceita e não retirada em X horas volta para a lista | **não** | Não implementada (ver abaixo) |
| Risco 1 — campo de horário de preparo e histórico auditável | **parcial** | O registro nunca é apagado (cancelada/retirada só mudam o status — testes CA06/CA07), mas não há horário de preparo nem tabela de eventos |

### Histórias das Unidades 2 e 3

| História | Critérios | Atende? | Evidência |
|---|---|:--:|---|
| Cancelamento ([cancelamento.md](historias/cancelamento.md)) | CA01–CA08 | **sim** | CA01–CA06 em [cancelamento.test.js](../tests/cancelamento.test.js); CA07–CA08 manuais (confirmação e erro na tela) |
| Entregador vê remessas aceitas ([entregador-ver.md](historias/entregador-ver.md)) | 1–5 | **sim** | [entregas.test.js](../tests/entregas.test.js); cenário 1 |
| Retirar doação ([retirardoacao.md](historias/retirardoacao.md)) | CA01–CA10 | **sim** | CA01–CA08 em [retirada.test.js](../tests/retirada.test.js) (10 testes); CA09–CA10 manuais; cenário 1 e cenário 4 |

## Cenários de integração

Executados em 01/12/2026 com `npm start` + PostgreSQL 16 (contêiner), por requisições HTTP reais. Saída completa em [`evidencias/cenarios-integracao.txt`](evidencias/cenarios-integracao.txt).

### Cenário 1 — Ciclo completo da doação (5 funcionalidades)

Publicação → listagem da ONG → aceite → lista do entregador → confirmação de retirada.

| Passo | Esperado | Obtido |
|---|---|---|
| `POST /api/doacoes` (Sopa, 20 porções) | 201, status `disponivel` | 201, `"status":"disponivel"` ✅ |
| `GET /api/doacoes` | a sopa aparece | lista com a sopa ✅ |
| `POST /api/doacoes/1/aceitar` (ONG Esperança) | 200, status `aceita`, ONG gravada | 200, `"status":"aceita","ong":"ONG Esperança"` ✅ |
| `GET /api/doacoes` | some da lista | `[]` ✅ |
| `GET /api/entregas/disponiveis` | aparece para o entregador | lista com a sopa ✅ |
| `POST /api/doacoes/1/retirar` | 200, status `retirada`, ONG mantida | 200, `"status":"retirada","ong":"ONG Esperança"` ✅ |
| `GET /api/entregas/disponiveis` | sai da lista de entregas | `[]` ✅ |

### Cenário 2 — Cancelamento × aceite (doador e ONG)

| Passo | Esperado | Obtido |
|---|---|---|
| Doador cancela o pão (disponível) | 200, `cancelada` | 200, `"status":"cancelada"` ✅ |
| ONG tenta aceitar o pão cancelado | 400 | 400, "doação não encontrada ou não está mais disponível" ✅ |
| ONG aceita o arroz | 200, `aceita` | 200 ✅ |
| Doador tenta cancelar o arroz já aceito | 400, orienta procurar a coordenação | 400, "doação já aceita. Entre em contato com a coordenação…" ✅ |

### Cenário 3 — Duas ONGs disputam a mesma doação

| Passo | Esperado | Obtido |
|---|---|---|
| ONG A e ONG B aceitam a doação 4 em paralelo | só uma vence; a outra recebe erro | ONG A → 200; ONG B → 400 ✅ |
| Banco depois da disputa | `ong = ONG A`, sem sobrescrita | `4 \| Frutas \| aceita \| ONG A` ✅ |

### Cenário 4 — Casos de erro

| Requisição | Esperado | Obtido |
|---|---|---|
| Publicar com validade de ontem | 400 | 400 "validade já vencida" ✅ |
| Publicar só com `tipo` | 400 | 400 "tipo, quantidade e validade são obrigatórios" ✅ |
| Publicar com quantidade `0` | 400 | 400 "quantidade deve ser maior que zero" ✅ |
| Aceitar id 999 (inexistente) | 400 | 400 "doação não encontrada ou não está mais disponível" ✅ |
| Retirar id `abc` | 400, sem erro técnico do banco | 400 "identificador de doação inválido" ✅ |
| Retirar de novo a doação 1 | 400 | 400 "doação já foi retirada" ✅ |
| Banco ao final | só as 4 doações válidas | 4 linhas, nenhuma das requisições inválidas foi gravada ✅ |

## Critérios que não atendem — por quê

- **Regra 1 (limite de N doações por ONG) — não atende.** O grupo nunca definiu o valor de N, e o sistema não tem identidade de ONG: o nome vem em texto livre no corpo do `aceitar`, então dá para burlar qualquer limite trocando o nome. Para implementar seria preciso primeiro um cadastro e autenticação de ONG, depois a contagem de doações `aceita` por ONG dentro do mesmo `UPDATE`.
- **Regra 3 (prazo de retirada de X horas) — não atende.** A Decisão 3 do projeto escolheu a liberação automática, mas X nunca foi definido e o schema não guarda o instante do aceite. Seria preciso uma coluna `aceita_em` e uma rotina periódica (ou um filtro na consulta) que devolva para `disponivel` o que passou do prazo, conferindo a validade antes.
- **Risco 1 (rastreabilidade) — parcial.** Não apagamos registros, mas a Decisão 2 (tabela de eventos imutável) e o RNF01 não foram implementados: hoje o `UPDATE` sobrescreve o status, então não dá para provar *quando* cada mudança aconteceu. Também não há campo de horário de preparo.
- **Limitação geral: sem autenticação.** Qualquer pessoa com acesso à API pode aceitar, cancelar ou confirmar a retirada de qualquer doação. A API valida o *estado* da doação, mas não *quem* faz a ação.
- **Validade não é reavaliada depois da publicação.** Uma doação publicada hoje com validade para amanhã continua aparecendo como disponível depois de vencer (o estado "Vencida" de [estados.md](estados.md) é só proposta).

## Mudanças de critério ao longo do semestre

- **História 3 (aceite) entrou antes do previsto.** A seção 5 da análise dizia que o aceite seria "a próxima fatia, fora do escopo da Unidade 1", mas ele foi implementado já no walking skeleton porque fechava o ciclo mínimo da história zero.
- **A concorrência virou critério explícito.** O critério 6 ("aceite de doação já aceita") pensava em duas ONGs em momentos diferentes. Na Unidade 2 percebemos que o caso perigoso é o *simultâneo*, e passamos a escrever um critério de disputa em cada história nova (CA05 do cancelamento, CA06 da retirada).
- **A migração para PostgreSQL mudou um comportamento de erro.** Com SQLite, um id não numérico (`/api/doacoes/abc/aceitar`) só não encontrava nada; no PostgreSQL ele gera erro de tipo. Foi preciso validar o id antes de ir ao banco para não vazar a mensagem técnica — está coberto em [postgres.test.js](../tests/postgres.test.js).

## Uso de IA

- **Gerado com IA nesta iteração:** a implementação da história de retirada (`retirar` em `doacoes.js`/`repositorio.js`, rota e botão), `tests/retirada.test.js`, a correção do bug de fuso da validade e o teste dele, o script `evidencias/cenarios-integracao.sh` e o rascunho deste documento, do roteiro da demo e da retrospectiva.
- **O que verificamos:** rodamos a suíte completa no PostgreSQL (68 testes passando; o teste do fuso foi rodado antes da correção para confirmar que falhava), executamos os cenários contra o servidor real e conferimos o estado do banco linha a linha. Cada "sim" na tabela aponta para um teste ou uma saída que pode ser reexecutada.
- **O que alteramos:** a primeira execução dos cenários gravou acentos corrompidos ("por��es"). Investigamos e vimos que era o `curl` do Windows convertendo os argumentos para o código de página local, não um problema da aplicação; o script passou a enviar o corpo pela entrada padrão.
