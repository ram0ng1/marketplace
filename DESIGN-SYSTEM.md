# Design System do Marketplace

Referência dos tokens, convenções e mecânica de dark mode usados pelo LESS
do fórum e do admin. O objetivo é ter **uma fonte única de verdade** para
cor, superfície, borda, sombra, raio e status — evitando paletas paralelas.

> Regra de ouro: **nunca use cores literais** (`#fff`, `#888`, `#b23`…) em
> componentes. Sempre consuma um token `--mp-*` (ou seu alias `--sc-*` no
> admin). Assim o dark mode e a identidade da marca são herdados de graça.

---

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `less/common/tokens.less` | **Fonte única.** Declara todos os `--mp-*` no `:root`, define os mixins de dark mode e aplica os gatilhos do fórum. |
| `less/common/ui-kit.less` | Componentes compartilhados (botões, chips, badges base). |
| `less/common/badges.less` | Badges de status (pedido, assinatura). |
| `less/admin/shadcn.less` | Declara os aliases `--sc-*` (admin) apontando para os `--mp-*`. Não define paleta própria. |
| `less/admin/dark.less` | Dark mode do painel admin (`body.MarketplaceAdmin--dark`), consumindo os mixins de `tokens.less`. |
| `less/forum/dark-mode.less` | Overrides de dark mode das páginas da loja para casos que ainda usam cor literal na regra base. |

---

## Escala de tokens (`--mp-*`)

Todos derivam do tema **Avocado** quando presente, com fallback embutido.

### Superfícies
- `--mp-surface` — fundo de seção / base.
- `--mp-surface-alt` — variação (hover, header de tabela).
- `--mp-surface-raised` — cards, modais (o "papel" elevado).
- `--mp-surface-hover` — hover de superfícies neutras (ghost, chip, count).

### Bordas
- `--mp-border` — borda padrão de cards/divisores.
- `--mp-border-soft` — divisor sutil.
- `--mp-border-strong` — borda de mais contraste.
- `--mp-input-border` / `--mp-input-border-hover` — inputs (mais contraste que cards).

### Texto
- `--mp-text` — título / texto primário.
- `--mp-text-soft` — corpo.
- `--mp-muted` / `--mp-muted-strong` — texto secundário / terciário.

### Marca / accent
- `--mp-accent`, `--mp-accent-soft`, `--mp-accent-strong`, `--mp-accent-contrast`.

### Sombras, raios, transições
- `--mp-shadow-sm` · `--mp-shadow` · `--mp-shadow-hover` · `--mp-shadow-focus`.
- `--mp-radius-xs` `sm` (base) `--mp-radius` `--mp-radius-lg` `--mp-radius-full`.
- `--mp-t-fast` · `--mp-t-mid`.

---

## Trios semânticos

Cada cor de status tem **3 papéis** e deve ser usada SEMPRE como par
(`-soft` de fundo + `-strong` de texto), nunca como valor literal:

| Papel | Uso |
| --- | --- |
| `--mp-X` | base sólida (dot, ícone de acento, CTA). |
| `--mp-X-soft` | fundo translúcido (chip / badge / realce). |
| `--mp-X-strong` | texto legível sobre o `-soft`. |

Cores disponíveis (`X`): `danger`, `warning`, `success`, `info`, `violet`,
`sky`, `neutral` (este só tem `-soft`/`-strong`), além de `accent`.

```less
// ✅ Correto — herda dark mode automaticamente
.MpReportCard-status.is-pending {
  background: var(--mp-warning-soft);
  color: var(--mp-warning-strong);
}

// ❌ Errado — cor morta, não vira dark, quebra a identidade
.MpReportCard-status.is-pending { background: #fdecc8; color: #7a5b00; }
```

Por que funciona no dark: o `-strong` **clareia** e o `-soft` ganha **mais
alpha** nos overrides dark (ver mixin abaixo). Nenhum override por componente
é necessário.

---

## Aliases do admin (`--sc-*`)

O CSS do admin usa nomes `--sc-*` por toda parte. Eles são **apenas alias**
dos `--mp-*` (declarados em `admin/shadcn.less`), então herdam a mesma cor e
o mesmo dark mode. Mapa principal:

| `--sc-*` | resolve para |
| --- | --- |
| `--sc-bg` | `--mp-surface-raised` |
| `--sc-bg-muted` | `--mp-surface` |
| `--sc-bg-hover` | `--mp-surface-hover` |
| `--sc-border` / `--sc-border-strong` | `--mp-border` / `--mp-border-strong` |
| `--sc-text` / `--sc-text-muted` / `--sc-text-subtle` | `--mp-text` / `--mp-muted` / `--mp-muted-strong` |
| `--sc-shadow*` | `--mp-shadow*` |
| `--sc-radius*` | `--mp-radius*` |

> Não invente nomes `--sc-*` fora dessa lista. Tokens como `--sc-surface` /
> `--sc-muted` **não existem** — se usados, caem em fallback e perdem dark mode.

---

## Dark mode

Três gatilhos ativam o dark, todos consumindo os **mesmos mixins**:

- `[data-theme^=dark]` e `body.dark-mode` — fórum (`tokens.less`).
- `body.MarketplaceAdmin--dark` — painel admin (`admin/dark.less`).

Os overrides ficam em dois mixins em `tokens.less`:

- **`.mp-dark-tokens()`** — fallback estático (rgba). Funciona em qualquer
  browser sem `color-mix`. Cobre superfícies, bordas, inputs, sombras, os
  `-soft`/`-strong` de todos os status, tooltip e botões "dark".
- **`.mp-dark-tokens-colormix(@base; @raised)`** — enhancement progressivo:
  superfícies e accent derivados por `color-mix` a partir do tema.
  - Fórum: `@base = var(--body-bg)`, `@raised = var(--control-bg, …)`.
  - Admin: `@base = #14151a` literal (o `--body-bg` do painel admin é claro).

`--mp-text` e `--mp-muted` **não** entram nos mixins: no fórum eles herdam do
Flarum core; no admin são definidos explicitamente (o painel fica light por
baixo).

### Como adicionar dark a um componente novo

Na maioria dos casos, **nada a fazer** — se você só usou tokens `--mp-*` /
`--sc-*`, o dark já vem de graça. Só escreva override em `forum/dark-mode.less`
ou `admin/dark.less` quando a regra base depender de uma cor literal ou de
uma variável do Flarum core que precise de ajuste.

---

## Cache busting (admin)

`less/admin.less` começa com um comentário `// asset-rev: <data><letra>`.
Mudanças em arquivos `@import`-ados não alteram o mtime do entry, então o CDN
serviria CSS antigo. **Sempre bump esse marcador** ao editar qualquer LESS do
admin (ex.: `2026-07-15a` → `2026-07-15b`).
