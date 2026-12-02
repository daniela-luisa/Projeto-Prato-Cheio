# Roteiro da demo — Prato Cheio

*Trabalho 3 · 3 minutos · outra pessoa precisa conseguir reproduzir só lendo isto*

## Antes de começar

Requisitos: Node.js 22.13+ e Docker Desktop **aberto** (ícone da baleia parado na bandeja).

Rode um comando por vez, na pasta do projeto, no cmd ou no PowerShell (no Mac/Linux, troque `copy` por `cp`):

```
docker run -d --name pratocheio-db -p 5433:5432 -e POSTGRES_USER=pratocheio -e POSTGRES_PASSWORD=pratocheio -e POSTGRES_DB=pratocheio postgres:16-alpine
copy .env.example .env
npm install
npm run db:migrar
npm start
```

Deixe o `npm start` rodando e abra http://localhost:3000. Para os comandos do roteiro (passos 8, 10 e 11), abra **um segundo terminal**.

**Se der erro:**

| Erro | O que fazer |
|---|---|
| `Conflict. The container name "/pratocheio-db" is already in use` | O banco já existe: `docker start pratocheio-db` |
| `ECONNREFUSED` | O banco não está no ar: `docker start pratocheio-db`. Se continuar, feche o terminal e abra outro (a extensão de Python do VS Code copia um `.env` antigo para dentro do terminal) |
| `EADDRINUSE ... 3000` | Já tem um `npm start` rodando em outro terminal: feche-o |

**Para repetir a demo do zero** (depois do `db:migrar`): `docker exec pratocheio-db psql -U pratocheio -c "TRUNCATE doacoes RESTART IDENTITY"`

Deixe abertos: o navegador em `http://localhost:3000`, um terminal na pasta do projeto e a aba **Actions** do GitHub com o último run verde.

## Roteiro (3 minutos)

| Tempo | O que mostrar | O que se prova |
|---|---|---|
| 0:00–0:20 | O problema em uma frase | por que o produto existe |
| 0:20–1:50 | Ciclo completo: publicar → aceitar → entregar → retirar | o produto executa ponta a ponta, com PostgreSQL |
| 1:50–2:30 | Casos de erro: validade vencida e cancelar depois do aceite | o limite foi pensado |
| 2:30–3:00 | Testes/CI verdes e o que falta | vocês sabem onde estão |

## Passo a passo reproduzível

**0:00 — O problema**

1. Falar: *"Restaurantes jogam fora comida que ainda está boa. O Prato Cheio conecta o doador à ONG antes que o alimento estrague."*
2. Mostrar a tela vazia: em "Doações disponíveis" aparece **"Nenhuma doação disponível."** (critério 4 da U1).

**0:20 — Ciclo completo (navegador)**

3. Preencher *Tipo* = `Sopa de legumes`, *Quantidade* = `20 porções`, *Validade* = qualquer data futura → **Publicar**.
   → Aparece "Doação publicada." e a sopa surge em **Doações disponíveis**.
4. Publicar uma segunda: `Pão francês`, `50 unidades`, data futura.
5. Na sopa, clicar **Aceitar**.
   → "Doação aceita."; a sopa **sai** de Disponíveis e **aparece** em **Remessas para entrega** com "ONG: Minha ONG".
6. Na sopa (em Remessas para entrega), clicar **Confirmar retirada** → **Cancelar** na caixa de confirmação.
   → Nada muda (a requisição nem é enviada).
7. Clicar **Confirmar retirada** de novo → **OK**.
   → "Retirada confirmada."; a sopa sai de Remessas para entrega.
8. No terminal, mostrar que está no PostgreSQL:
   ```bash
   docker exec pratocheio-db psql -U pratocheio -c "SELECT id, tipo, status, ong FROM doacoes"
   ```
   → a sopa aparece com `status = retirada` e `ong = Minha ONG`: o registro não foi apagado.

**1:50 — Casos de erro**

9. Publicar `Leite`, `10 L`, com **a data de ontem**.
   → Mensagem **"validade já vencida"**; nada é publicado (critério 1 da U1).
10. Aceitar o **Pão francês**. Depois, simular o doador tentando desistir:
    ```bash
    curl -X POST http://localhost:3000/api/doacoes/2/cancelar
    ```
    → `{"erro":"doação já aceita. Entre em contato com a coordenação para solicitar o cancelamento"}` (regra de negócio 2).
    *(Use o id que aparece no `SELECT` do passo 8, se não for 2.)*

**2:30 — Evidências e limitações**

11. No segundo terminal: `npm test` → **68 testes passando** (ou mostrar a aba Actions com o CI verde). Deixe para o fim: os testes apagam as doações da demo e deixam duas de teste ("Nova" e "Antiga") no banco.
12. Falar as limitações (detalhes em [validacao.md](validacao.md)):
    - **Não há login:** qualquer um pode aceitar ou cancelar qualquer doação; o nome da ONG é texto livre.
    - **Não implementado:** limite de doações por ONG (regra 1) e devolução automática após X horas sem retirada (regra 3).
    - **Sem histórico com data e hora** de cada mudança (Decisão 2 / RNF01) e a validade não é reavaliada depois de publicada.

## Testado por

Outro integrante executou este roteiro sem ajuda: **[Adrian]**, em **[02/12/26]**.
Se ele travou em algum passo, o roteiro está incompleto — corrija antes de entregar.
