# Fontes do gerador de imagem OG

`OgImageController` renderiza as imagens Open Graph dos produtos com a
extensão GD e precisa de um arquivo `.ttf` para desenhar texto
(`imagettftext`). Ele procura, **nesta ordem de prioridade**:

1. Um TTF empacotado **aqui** (`resources/fonts/`).
2. Fontes do sistema (Windows, distros Linux comuns, macOS).

Em imagens Docker mínimas / Alpine **não há fonte de sistema alguma** — sem
um TTF empacotado, `font()` devolve `null` e as imagens OG são renderizadas
**sem nenhum texto** (título, fornecedor, descrição). A imagem ainda é
gerada, apenas silenciosamente sem texto.

## Como fechar essa dependência

Coloque três arquivos neste diretório (são os candidatos de prioridade
máxima em `OgImageController::font()`):

| Arquivo                     | Uso                          |
|-----------------------------|------------------------------|
| `marketplace-regular.ttf`   | corpo / fornecedor / descrição |
| `marketplace-bold.ttf`      | título e inicial do ícone     |
| `marketplace-mono.ttf`      | estatísticas e nome do pacote |

Use uma fonte com licença permissiva que **possa ser redistribuída** junto
da extensão — por exemplo, qualquer família sob a **SIL Open Font License**
(Nunito, Inter, Noto Sans, DejaVu Sans). Para o estilo `mono`, uma fonte
monoespaçada OFL (JetBrains Mono, DejaVu Sans Mono).

Não há fonte versionada no repositório por questão de licenciamento — a
escolha e a inclusão do arquivo ficam a cargo do operador/distribuidor.
Enquanto este diretório estiver vazio, o controller cai nas fontes de
sistema automaticamente.
