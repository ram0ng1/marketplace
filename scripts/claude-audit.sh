#!/usr/bin/env bash
# Auditoria estática do §48 do CLAUDE.md. Roda os checks de invariantes
# de §0–§55 que dá pra detectar sem julgamento de IA, calcula o Quality
# Score pela §48.3, e imprime o relatório no formato §48.8 (resumo
# executivo + tabela de findings + veredito).
#
# Stdout: markdown pronto pra colar em comentário de PR ou no
# $GITHUB_STEP_SUMMARY. Saída: 0 sempre — relatório é informativo, não
# bloqueia merge. A CI decide se quer usar como gate.

set -uo pipefail

ROOT="${1:-.}"
cd "$ROOT" || exit 1

CRIT=0
ALTO=0
MED=0
BAIXO=0

declare -a ACHADOS

adicionar_achado() {
    local sev="$1" secao="$2" titulo="$3" detalhe="$4"
    case "$sev" in
        crit)  CRIT=$((CRIT+1));   icone="🔴 crítico" ;;
        alto)  ALTO=$((ALTO+1));   icone="🟠 alto" ;;
        med)   MED=$((MED+1));     icone="🟡 médio" ;;
        baixo) BAIXO=$((BAIXO+1)); icone="⚪ baixo" ;;
    esac
    ACHADOS+=("| $icone | $secao | $titulo | $detalhe |")
}

# §51 — Zero // inline (exclui URLs e o license-stub do cliente)
contagem_51=$(grep -rnE '^[[:space:]]*//[^/]' src extend.php migrations 2>/dev/null \
    | grep -v "license-stub.php.tpl" \
    | grep -vE '(://|http:|https:|ftp:)' | wc -l | tr -d ' ')
if [ "$contagem_51" -gt 0 ]; then
    adicionar_achado med "§51" "Comentários \`//\` inline" "$contagem_51 ocorrências (esperado 0)"
fi

# §41 — Facades\Log (ignora Log:: que sejam nomes de model)
contagem_41=$(grep -rnE '(Illuminate\\Support\\Facades\\Log|^use Log;|[^a-zA-Z_]Log::(debug|info|warning|error|critical|alert|emergency|notice))' src 2>/dev/null \
    | wc -l | tr -d ' ')
if [ "$contagem_41" -gt 0 ]; then
    adicionar_achado med "§41" "Uso de \`Facades\\Log\` em vez de PSR-3" "$contagem_41 ocorrências"
fi

# §52 — getenv() / $_ENV / $_SERVER['HTTP_'] em src/ (exclui license-stub)
contagem_52=$(grep -rnE '(getenv\(|\$_ENV\[|\$_SERVER\['"'"'HTTP_)' src 2>/dev/null \
    | grep -v "license-stub.php.tpl" | wc -l | tr -d ' ')
if [ "$contagem_52" -gt 0 ]; then
    adicionar_achado alto "§52" "Leituras de variáveis de ambiente na extensão" "$contagem_52 ocorrências"
fi

# §45 — Migrations em tabelas do core Flarum
contagem_45=$(grep -rnE "Schema::table\('(users|discussions|posts|discussion_user|groups|tags)'" migrations 2>/dev/null | wc -l | tr -d ' ')
if [ "$contagem_45" -gt 0 ]; then
    adicionar_achado alto "§45" "Migration alterando tabela do core" "$contagem_45 ocorrências (esperado 0 — usar companion table)"
fi

# §44 — Estado estático em descendentes de AbstractModel
contagem_44=$(grep -rnE '^[[:space:]]+(protected|private|public) static \$' src 2>/dev/null \
    | grep -v "STRIPE_API_VERSION\|MAX_BYTES\|ALLOWED\|SUBDIR\|CONNECT_TIMEOUT\|TIMEOUT\|FAILED_BACKOFF\|TYPE\|resetWhen\|resetJsCacheFor" \
    | wc -l | tr -d ' ')
if [ "$contagem_44" -gt 0 ]; then
    adicionar_achado alto "§44" "Estado estático em models" "$contagem_44 ocorrências suspeitas"
fi

# §10 — Capsule\Manager / DB::table como entrypoint de query
contagem_10=$(grep -rnE '(Illuminate\\Database\\Capsule\\Manager|^use DB;|[^a-zA-Z_]DB::table\()' src 2>/dev/null | wc -l | tr -d ' ')
if [ "$contagem_10" -gt 0 ]; then
    adicionar_achado med "§10" "\`Capsule\\Manager\` / \`DB::\` como entrypoint de query" "$contagem_10 ocorrências (preferir Eloquent ou ConnectionInterface)"
fi

# §17 — ApiKey unbound (user_id NULL) — checa só se há criação programática
contagem_17=$(grep -rnE 'ApiKey::(create|generate)|new ApiKey\(' src 2>/dev/null | wc -l | tr -d ' ')
if [ "$contagem_17" -gt 0 ]; then
    adicionar_achado crit "§17" "Criação programática de ApiKey" "$contagem_17 ocorrências (revisar se user_id está bound — senão vira master-key footgun)"
fi

# §47 — JS createContextualFragment / new Function / eval em código source
contagem_47=$(grep -rnE '(createContextualFragment|\beval\s*\(|new Function\s*\()' js/src 2>/dev/null | wc -l | tr -d ' ')
if [ "$contagem_47" -gt 0 ]; then
    adicionar_achado crit "§47" "Execução dinâmica de código no JS" "$contagem_47 ocorrências (superfície de XSS)"
fi

# §53 — handle() / fire() / process() com mais de 100 linhas
contagem_53=0
for f in $(find src/Api/Controller -name '*.php' 2>/dev/null); do
    while IFS= read -r tamanho; do
        if [ "$tamanho" -gt 100 ]; then
            contagem_53=$((contagem_53+1))
        fi
    done < <(awk '
        /^[[:space:]]*(public|protected) function (handle|fire|process)\(/ {start=NR; inside=1; depth=0}
        inside && /\{/ {depth++}
        inside && /\}/ {depth--; if (depth==0) {print NR-start; inside=0}}
    ' "$f" 2>/dev/null)
done
if [ "$contagem_53" -gt 0 ]; then
    adicionar_achado med "§53" "Fat handlers (handle/fire/process > 100 linhas)" "$contagem_53 ocorrências"
fi

# §38.4 — serializeToForum com payload potencialmente grande (html/svg/json)
contagem_384=$(grep -nE "serializeToForum.*('html'|'svg'|'json'|'_html'|'_svg')" extend.php 2>/dev/null | wc -l | tr -d ' ')
if [ "$contagem_384" -gt 0 ]; then
    adicionar_achado baixo "§38.4" "\`serializeToForum\` com payload tipo html/svg/json" "$contagem_384 chaves (validar tamanho — vai pra todo request)"
fi

# §42 — console.log em js/dist (artefato de release vazando)
contagem_42=$(grep -lE 'console\.(log|debug|warn)\(' js/dist/forum.js js/dist/admin.js 2>/dev/null | wc -l | tr -d ' ')
if [ "$contagem_42" -gt 0 ]; then
    adicionar_achado baixo "§42" "\`console.*\` em \`js/dist/\`" "$contagem_42 bundle(s) afetado(s)"
fi

# ---- Calcular Quality Score conforme §48.3 ----
# Caps: crítico -25 cada (sem cap), alto cap -24, médio cap -12, baixo cap -6
ded_crit=$((CRIT * 25))
ded_alto=$((ALTO * 8));   [ "$ded_alto"  -gt 24 ] && ded_alto=24
ded_med=$((MED * 3));     [ "$ded_med"   -gt 12 ] && ded_med=12
ded_baixo=$((BAIXO * 2)); [ "$ded_baixo" -gt 6 ]  && ded_baixo=6

ded_total=$((ded_crit + ded_alto + ded_med + ded_baixo))
score=$((100 - ded_total))
[ "$score" -lt 20 ] && score=20

# ---- Veredito conforme §48.4 ----
total=$((CRIT + ALTO + MED + BAIXO))
if [ "$CRIT" -gt 0 ]; then
    veredito="**Reprovado — risco alto demais para produção.**"
elif [ "$score" -ge 80 ] && [ "$ALTO" -eq 0 ]; then
    veredito="**Aprovado — pode ir pra produção com segurança.**"
elif [ "$score" -ge 75 ]; then
    veredito="**Aprovado com ressalvas — pode precisar de ajustes antes de produção.**"
else
    veredito="**Reprovado — risco alto demais para produção.**"
fi

# ---- Saída em markdown ----
cat <<EOF
## Auditoria estática CLAUDE.md §48

> $veredito

- **Quality Score:** ${score}/100
- **Achados:** ${total} no total · 🔴 ${CRIT} · 🟠 ${ALTO} · 🟡 ${MED} · ⚪ ${BAIXO}
- **Executado em:** $(date -u +"%Y-%m-%d %H:%M:%S UTC")
- **Commit:** \`${GITHUB_SHA:-local}\`

### Achados

EOF

if [ "$total" -eq 0 ]; then
    echo "Nenhuma violação detectada pelos checks estáticos. Auditoria semântica (IDOR, lógica de negócio, N+1 dinâmico, etc.) precisa de revisão humana ou IA."
else
    echo "| Severidade | § | Título | Detalhe |"
    echo "|---|---|---|---|"
    for linha in "${ACHADOS[@]}"; do
        echo "$linha"
    done
fi

cat <<'EOF'

### Breakdown do score

| Severidade | Quantidade | Dedução | Cap (§48.3) |
|---|---|---|---|
EOF
echo "| 🔴 crítico | ${CRIT} | -${ded_crit} | sem cap |"
echo "| 🟠 alto | ${ALTO} | -${ded_alto} | -24 |"
echo "| 🟡 médio | ${MED} | -${ded_med} | -12 |"
echo "| ⚪ baixo | ${BAIXO} | -${ded_baixo} | -6 |"
echo "| **Total** | **${total}** | **-${ded_total}** | piso 20 |"

cat <<'EOF'

### Escopo dos checks estáticos

| § | Invariante verificado |
|---|---|
| §10 | `Capsule\Manager` / `DB::table()` como entrypoint de query |
| §17 | Criação programática de `ApiKey` (footgun de master-key) |
| §41 | `Illuminate\Support\Facades\Log` em vez de PSR-3 `LoggerInterface` |
| §42 | `console.log` / `debugger` em `js/dist/` (artefato vazando pra release) |
| §44 | Estado estático em descendentes de `AbstractModel` |
| §45 | Migrations alterando tabelas do core do Flarum |
| §47 | `createContextualFragment` / `eval` / `new Function` no JS |
| §51 | Comentários `//` inline em PHP source |
| §52 | Leituras de env var (`getenv` / `$_ENV` / `$_SERVER['HTTP_']`) |
| §53 | `handle()` / `fire()` / `process()` com mais de 100 linhas |
| §38.4 | `serializeToForum` com payload tipo html/svg/json |

Estes são checks **estáticos** — não cobrem IDOR, lógica de autorização,
N+1 dinâmico, ou qualquer coisa que precise de execução. Para auditoria
completa conforme §48 (vibe score + análise per-finding), rode
`/security-review` ou auditoria por IA manual.
EOF
