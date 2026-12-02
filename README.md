# Prato Cheio — 202ErrorClub

Projeto da disciplina **Análise, Projeto e Desenvolvimento Ágil**.
Conecta doadores de alimentos excedentes a ONGs, antes que a comida se perca.

> Este repositório é a base do produto que evolui nas três unidades:
> walking skeleton (U1) → incremento guiado pelo projeto (U2) → produto refatorado (U3).

## Integrantes
- Adrian Marcio Roth — @adrianrothh
- Daniela Luisa da Conceição — @daniela-luisa
- Gustavo Franz — @Gusgb4
- Heitor Lopes Reis  —  @dev-heitorreis
- João Henrique Souza Rocha  — @RochaJoaos

## Como rodar

Requisitos: **Node.js 22.13 ou superior** e um **PostgreSQL** acessível por `DATABASE_URL` (a partir da Unidade 3 o banco é PostgreSQL; ver ADR 0001).

> Esta é a **stack preferencial** da disciplina. Se o seu grupo optar por outra, registre o ADR de justificativa e garanta os mesmos compromissos: repositório público com CI verde, rota de saúde, testes por um comando, os três comandos documentados aqui no README e banco relacional migrado para PostgreSQL na Unidade 3.

Os comandos funcionam iguais no cmd e no PowerShell (no Mac/Linux, troque `copy` por `cp`).

**1. Na primeira vez** (com o Docker Desktop aberto):

```
docker run -d --name pratocheio-db -p 5433:5432 -e POSTGRES_USER=pratocheio -e POSTGRES_PASSWORD=pratocheio -e POSTGRES_DB=pratocheio postgres:16-alpine
copy .env.example .env
npm install
npm run db:migrar
```

**2. Para rodar:**

```
npm start
```

Abra http://localhost:3000. Outros comandos: `npm test` (testes) e `npm run dev` (recarrega a cada alteração). Depois de reiniciar o computador, suba o banco de novo com `docker start pratocheio-db`.

O contêiner usa a porta **5433** (e não a padrão 5432) para não colidir com um PostgreSQL que já esteja instalado na máquina.

Os testes rodam no **mesmo PostgreSQL** indicado em `DATABASE_URL` e apagam a tabela `doacoes` antes de cada teste. **Não aponte `DATABASE_URL` para um banco com dados que você queira manter** (use um banco só para desenvolvimento).

## O banco: PostgreSQL

| Unidade | Banco | O que precisa instalar |
|---|---|---|
| 1 — Análise | SQLite (`node:sqlite`, embutido) | nada além do Node |
| 2 — Projeto | SQLite | nada |
| 3 — Construção | **PostgreSQL** (migrado, ADR 0001) | um PostgreSQL acessível por `DATABASE_URL` |

O `src/db.js` foi o único arquivo de infraestrutura que mudou na migração: ele continua expondo `query()` devolvendo `{ rows }`, e o código do projeto segue escrevendo `?` como marcador de parâmetro (o `db.js` converte para `$1`, `$2`…). As regras de negócio e as rotas não mudaram.

Onde o PostgreSQL roda em cada ambiente está nos ADRs: contêiner no CI (ADR 0002) e serviço gerenciado em produção (ADR 0003). O registro da migração e a evidência de que o comportamento se manteve estão em `docs/refatoracoes.md`.

## Estrutura

```
src/server.js        entrypoint (npm start)
src/db.js            conexão (PostgreSQL) e schema do banco
src/app.js           rotas da API
src/doacoes.js       regras de negócio
src/repositorio.js   acesso ao banco (SQL)
src/status.js        estados possíveis de uma doação
public/index.html    interface (funciona no celular)
tests/               testes automatizados
docs/historias/      análise (Trabalho 1) e histórias novas
docs/projeto.md      documento de projeto   (Trabalho 2)
docs/adr/            decisões arquiteturais (Trabalho 2)
docs/validacao.md    validação e testes     (Trabalho 3)
docs/evidencias/     saídas de testes e cenários de integração
docs/refatoracoes.md refatorações feitas    (Trabalho 3)
docs/demo.md         roteiro da demo        (Trabalho 3)
docs/retrospectivas/ retrospectiva de cada iteração
.github/workflows/   pipeline de CI
```

## Como trabalhar (fluxo de Pull Request)

A partir da Unidade 2, **nada entra direto na `main`**:

```bash
git checkout -b historia/ong-aceita-doacao
# ... implementa, escreve o teste, roda npm test ...
git commit -m "ONG aceita uma doação e ela sai da lista"
git push -u origin historia/ong-aceita-doacao
```

Abra o Pull Request no GitHub, preencha o template, espere o **CI ficar verde** e
peça a revisão de **outro integrante**. Só então faça o merge.

## O que já está pronto e o que falta

**Pronto** (verificado em [`docs/validacao.md`](docs/validacao.md)):

| Funcionalidade | Rota |
|---|---|
| Doador publica doação (com validações de campos, quantidade e validade) | `POST /api/doacoes` |
| ONG vê as doações disponíveis | `GET /api/doacoes` |
| ONG aceita uma doação (só uma ONG leva, mesmo em disputa) | `POST /api/doacoes/:id/aceitar` |
| Doador cancela antes do aceite | `POST /api/doacoes/:id/cancelar` |
| Entregador vê as remessas aceitas | `GET /api/entregas/disponiveis` |
| ONG confirma a retirada | `POST /api/doacoes/:id/retirar` |

Tudo sobre PostgreSQL, com 68 testes automatizados e CI a cada push/PR.

**Falta:** autenticação (hoje o nome da ONG é texto livre), limite de doações por ONG (regra 1), devolução automática após X horas sem retirada (regra 3), histórico de eventos com data e hora (Decisão 2 / RNF01) e expiração de doações vencidas. Detalhes e justificativas em [`docs/validacao.md`](docs/validacao.md).

## Uso de IA

A IA pode participar da produção, mas o grupo é responsável por verificar, testar,
corrigir e **defender** o resultado. Registre em cada Pull Request o que foi gerado
com IA e o que vocês alteraram.
