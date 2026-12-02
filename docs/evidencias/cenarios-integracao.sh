#!/usr/bin/env bash
# Cenários de integração do Prato Cheio contra o sistema rodando de verdade
# (npm start + PostgreSQL). Cada passo mostra a requisição, o status HTTP e o corpo.
#
# Uso (com o servidor no ar e o banco vazio):
#   bash docs/evidencias/cenarios-integracao.sh > docs/evidencias/cenarios-integracao.txt
#
# Opcional: BASE=http://outro-host:3000 bash docs/evidencias/cenarios-integracao.sh

BASE="${BASE:-http://localhost:3000}"
FUTURA=$(date -d "+30 days" +%F)
VENCIDA=$(date -d "-1 day" +%F)
TMP=$(mktemp -d)

passo() {
  local metodo="$1" caminho="$2" corpo="$3"
  echo "\$ $metodo $caminho ${corpo:+$corpo}"
  if [ -n "$corpo" ]; then
    # O corpo vai pela entrada padrão: no Windows, passar acentos como argumento
    # do curl corrompe o UTF-8.
    printf '%s' "$corpo" | curl -s -w '\n-> HTTP %{http_code}\n' -X "$metodo" "$BASE$caminho" \
      -H 'Content-Type: application/json' --data-binary @-
  else
    curl -s -w '\n-> HTTP %{http_code}\n' -X "$metodo" "$BASE$caminho"
  fi
  echo
}

id_de() { sed -n 's/.*"id":\([0-9]*\).*/\1/p' | head -1; }

publicar() {
  printf '{"tipo":"%s","quantidade":"%s","validade":"%s"}' "$1" "$2" "$FUTURA" |
    curl -s -X POST "$BASE/api/doacoes" -H 'Content-Type: application/json' --data-binary @- | id_de
}

echo "Execução: $(date '+%Y-%m-%d %H:%M:%S') · servidor: $BASE"
passo GET /api/saude
echo

echo "=============================================================="
echo "CENÁRIO 1 — Ciclo completo: publicar → ONG vê → aceita → entrega → retirada"
echo "(funcionalidades: publicação, listagem, aceite, entregador, retirada)"
echo "=============================================================="
passo GET /api/doacoes
passo POST /api/doacoes "{\"tipo\":\"Sopa de legumes\",\"quantidade\":\"20 porções\",\"validade\":\"$FUTURA\"}"
SOPA=$(curl -s "$BASE/api/doacoes" | id_de)
passo GET /api/doacoes
passo POST "/api/doacoes/$SOPA/aceitar" '{"ong":"ONG Esperança"}'
passo GET /api/doacoes
passo GET /api/entregas/disponiveis
passo POST "/api/doacoes/$SOPA/retirar"
passo GET /api/entregas/disponiveis
echo

echo "=============================================================="
echo "CENÁRIO 2 — Cancelamento x aceite entre doador e ONG"
echo "(funcionalidades: cancelamento, aceite, regra de negócio 2)"
echo "=============================================================="
PAO=$(publicar "Pão francês" "50 unidades")
ARROZ=$(publicar "Arroz" "5 kg")
passo POST "/api/doacoes/$PAO/cancelar"
echo "# ONG tenta aceitar a doação que o doador acabou de cancelar:"
passo POST "/api/doacoes/$PAO/aceitar" '{"ong":"ONG Vida"}'
passo POST "/api/doacoes/$ARROZ/aceitar" '{"ong":"ONG Vida"}'
echo "# Doador tenta cancelar depois que a ONG aceitou:"
passo POST "/api/doacoes/$ARROZ/cancelar"
passo GET /api/doacoes
echo

echo "=============================================================="
echo "CENÁRIO 3 — Disputa: duas ONGs aceitam a mesma doação ao mesmo tempo"
echo "(funcionalidades: aceite concorrente + trava do UPDATE no PostgreSQL)"
echo "=============================================================="
FRUTA=$(publicar "Frutas" "3 caixas")
echo "\$ POST /api/doacoes/$FRUTA/aceitar (ONG A) e (ONG B) em paralelo"
curl -s -w '  -> HTTP %{http_code}\n' -X POST "$BASE/api/doacoes/$FRUTA/aceitar" \
  -H 'Content-Type: application/json' -d '{"ong":"ONG A"}' > "$TMP/a.txt" &
curl -s -w '  -> HTTP %{http_code}\n' -X POST "$BASE/api/doacoes/$FRUTA/aceitar" \
  -H 'Content-Type: application/json' -d '{"ong":"ONG B"}' > "$TMP/b.txt" &
wait
echo "ONG A: $(cat "$TMP/a.txt")"
echo "ONG B: $(cat "$TMP/b.txt")"
echo
echo

echo "=============================================================="
echo "CENÁRIO 4 (ERRO) — Entradas inválidas são recusadas sem gravar nada"
echo "=============================================================="
passo POST /api/doacoes "{\"tipo\":\"Leite\",\"quantidade\":\"10 L\",\"validade\":\"$VENCIDA\"}"
passo POST /api/doacoes '{"tipo":"Leite"}'
passo POST /api/doacoes "{\"tipo\":\"Leite\",\"quantidade\":\"0\",\"validade\":\"$FUTURA\"}"
passo POST /api/doacoes/999/aceitar '{"ong":"ONG Vida"}'
passo POST /api/doacoes/abc/retirar
passo POST "/api/doacoes/$SOPA/retirar"
