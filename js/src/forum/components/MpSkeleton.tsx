import type Mithril from 'mithril';

declare const m: any;

type Variant = 'list' | 'cards' | 'detail' | 'product' | 'cart' | 'checkout' | 'order' | 'store' | 'bundle' | 'course' | 'seller';

interface Attrs {
  variant?: Variant;
  count?: number;
  /** `false` quando o skeleton já está dentro de um card — evita moldura dupla. */
  frame?: boolean;
  /**
   * Produto entregue via Composer: a página real mostra a banda com o
   * `composer require` entre o hero e as abas. Só marque quando a ROTA garante
   * o pacote (`/extension/{vendor}/{name}`); em `/item/{slug}` não dá para saber.
   */
  composer?: boolean;
}

/**
 * Skeleton de carregamento do marketplace.
 *
 * Cada variante desenha o ESQUELETO DA PÁGINA REAL: usa os MESMOS containers
 * (`MpProduct-hero`, `MpCart-grid`, `MpOrderDetail-grid`…) do conteúdo que vai
 * substituir, trocando só as folhas por blocos de shimmer. Como o grid, o gap e
 * o padding são os mesmos, cada bloco nasce no tamanho e na POSIÇÃO em que o
 * conteúdo vai aparecer — a troca não empurra nada na tela.
 *
 * Por isso não existe "skeleton genérico bonito": ao criar uma variante nova,
 * copie a árvore de containers da view e substitua texto/mídia por `MpSkel`.
 *
 *   <MpSkeleton variant="product" />   detalhe do produto (hero + 2 colunas)
 *   <MpSkeleton variant="cart" />      carrinho (itens + resumo)
 *   <MpSkeleton variant="checkout" />  checkout (form + resumo)
 *   <MpSkeleton variant="order" />     detalhe do pedido
 *   <MpSkeleton variant="store" />     painel do vendedor
 *   <MpSkeleton variant="cards" />     grade da loja
 *   <MpSkeleton variant="list" />      lista de linhas
 *   <MpSkeleton variant="detail" />    cartão de detalhe simples (fallback)
 */
export default class MpSkeleton {
  view(vnode: Mithril.Vnode<Attrs>) {
    const variant = vnode.attrs.variant || 'list';
    const count = vnode.attrs.count ?? this.defaultCount(variant);
    const frame = vnode.attrs.frame !== false;
    const composer = vnode.attrs.composer === true;

    // aria-hidden: é placeholder visual; quem usa leitor de tela ouve o estado
    // de carregamento da página, não a árvore de blocos vazios.
    return (
      <div className={'MpSkel-wrap MpSkel-wrap--' + variant} aria-hidden="true">
        {this.renderVariant(variant, count, frame, composer)}
      </div>
    );
  }

  private defaultCount(variant: Variant): number {
    if (variant === 'cards') return 6;
    if (variant === 'list') return 5;
    if (variant === 'cart') return 3;
    if (variant === 'order') return 2;
    return 1;
  }

  private renderVariant(variant: Variant, count: number, frame: boolean, composer: boolean) {
    switch (variant) {
      case 'product':
        return this.product(composer);
      case 'cart':
        return this.cart(count);
      case 'checkout':
        return this.checkout();
      case 'order':
        return this.order(count);
      case 'store':
        return this.store();
      case 'bundle':
        return this.bundle(count);
      case 'course':
        return this.course(count);
      case 'seller':
        return this.seller(count);
      case 'cards':
        return this.cards(count);
      case 'detail':
        return this.detail(frame);
      default:
        return this.list(count);
    }
  }

  /**
   * Empilha blocos irmãos sem criar caixa: o wrapper é `display: contents`,
   * então o layout é idêntico ao de devolver os elementos soltos — e sem
   * fragmento com key (o Mithril quebra quando irmãos misturam keyed/unkeyed).
   */
  private stack(...children: Mithril.Children[]) {
    return <div className="MpSkel-stack">{children}</div>;
  }

  /** Bloco de shimmer. `mods` são sufixos de `MpSkel--`. */
  private b(...mods: string[]) {
    return <div className={['MpSkel', ...mods.map((mod) => 'MpSkel--' + mod)].join(' ')} />;
  }

  private repeat(n: number, render: (i: number) => Mithril.Children) {
    return Array.from({ length: n }).map((_, i) => render(i));
  }

  private chips(n: number) {
    return <div className="MpSkel-chips">{this.repeat(n, (i) => this.b('chip', i % 2 ? 'chip-sm' : 'chip-md'))}</div>;
  }

  /** Linha "rótulo à esquerda, valor à direita" — resumos, totais, info cards. */
  private pair(short = false) {
    return (
      <div className="MpSkel-pair">
        {this.b('line', short ? 'w-30' : 'w-40')}
        {this.b('line', 'w-20')}
      </div>
    );
  }

  // ── Produto: hero (ícone 88 + título + chips | preço + CTA) + 2 colunas ──
  private product(composer: boolean) {
    return this.stack(
      this.b('back'),

      <section className="MpProduct-hero">
        <div className="MpProduct-heroLeft">
          {this.b('productIcon')}
          <div className="MpProduct-heroMeta">
            {this.b('title')}
            {this.b('line', 'w-40')}
            {this.chips(3)}
          </div>
        </div>
        <div className="MpProduct-heroRight">
          {this.b('price')}
          {this.b('line', 'w-50')}
          {this.b('cta')}
        </div>
      </section>,

      // Banda do `composer require`: fica entre o hero e as abas nos produtos
      // entregues por pacote.
      composer ? (
        <div className="MpProduct-composerHint">
          <div className="MpSkel-composerText">
            {this.b('cardIcon')}
            <div className="MpSkel-composerLines">
              {this.b('line', 'tx-md')}
              {this.b('line', 'w-70')}
            </div>
          </div>
          {this.b('command')}
        </div>
      ) : null,

      <div className="MpProduct-cols">
        <main className="MpProduct-main">
          <div className="MpSkel-tabs">{this.repeat(4, (i) => this.b('tab', i === 3 ? 'w-30' : 'w-20'))}</div>
          {/* A aba aberta é uma .MpProduct-section: texto na página, sem moldura. */}
          <div className="MpProduct-section">
            {this.b('title', 'w-30')}
            {this.b('line')}
            {this.b('line')}
            {this.b('line', 'w-60')}
          </div>
          {/* A visão geral sempre termina na seção de screenshots (galeria ou
              a caixa "sem screenshots"), que ocupa a maior parte da dobra. */}
          <div className="MpProduct-section">
            {this.b('title', 'w-20')}
            {this.b('gallery')}
          </div>
        </main>
        <aside className="MpProduct-sidebar">
          <div className="MpProduct-card">
            {this.b('title', 'w-50')}
            {this.pair()}
            {this.pair()}
            {this.pair(true)}
          </div>
          <div className="MpProduct-card">
            {this.b('title', 'w-40')}
            {this.pair()}
            {this.pair(true)}
          </div>
        </aside>
      </div>
    );
  }

  // ── Carrinho: itens (ícone 64 + nome/meta + qtd + preço) + resumo ──
  private cart(count: number) {
    return (
      <div className="MpCart-grid">
        <main className="MpCart-main">
          <div className="MpCart-items">
            {this.repeat(count, (i) => (
              <div key={String(i)} className="MpSkel-cartItem">
                {this.b('cartIcon')}
                <div className="MpSkel-cartBody">
                  {this.b('line', 'w-60')}
                  {this.b('line', 'w-30')}
                </div>
                {this.b('qty')}
                {this.b('amount')}
              </div>
            ))}
          </div>
        </main>
        <aside className="MpCart-side">
          <div className="MpSkel-card">
            {this.b('title', 'w-50')}
            {this.pair()}
            {this.pair(true)}
            {this.b('total')}
            {this.b('cta')}
          </div>
        </aside>
      </div>
    );
  }

  // ── Checkout: seções numeradas do form + resumo lateral ──
  private checkout() {
    return (
      <div className="MpCheckout-form">
        <main className="MpCheckout-main">
          {this.repeat(3, (i) => (
            <div key={String(i)} className="MpSkel-card">
              <div className="MpSkel-sectionHead">
                {this.b('num')}
                {this.b('title', 'w-40')}
              </div>
              {this.b('field')}
              <div className="MpSkel-fieldRow">
                {this.b('field')}
                {this.b('field')}
              </div>
            </div>
          ))}
        </main>
        <aside className="MpCheckout-side">
          <div className="MpSkel-card">
            {this.b('title', 'w-50')}
            {this.pair()}
            {this.pair()}
            {this.b('total')}
            {this.b('cta')}
          </div>
        </aside>
      </div>
    );
  }

  // ── Detalhe do pedido: hero (ref + status + total) + itens + resumo ──
  private order(count: number) {
    return this.stack(
      this.b('back'),

      <section className="MpSkel-orderHero">
        <div className="MpSkel-orderHeroMain">
          {this.b('title', 'w-40')}
          {this.b('line', 'w-30')}
        </div>
        <div className="MpSkel-orderHeroSide">
          {this.b('chip', 'chip-md')}
          {this.b('price')}
        </div>
      </section>,

      <div className="MpOrderDetail-grid">
        <main className="MpOrderDetail-main">
          <div className="MpSkel-card">
            {this.b('title', 'w-30')}
            {this.repeat(count, (i) => (
              <div key={String(i)} className="MpSkel-orderItem">
                {this.b('cartIcon')}
                <div className="MpSkel-cartBody">
                  {this.b('line', 'w-60')}
                  {this.b('line', 'w-30')}
                </div>
                {this.b('amount')}
              </div>
            ))}
          </div>
        </main>
        <aside className="MpOrderDetail-side">
          <div className="MpSkel-card">
            {this.b('title', 'w-50')}
            {this.pair()}
            {this.pair()}
            {this.b('total')}
          </div>
        </aside>
      </div>
    );
  }

  // ── Painel do vendedor: banda de status + analytics + form da loja ──
  private store() {
    return this.stack(
      <div className="MpSkel-card MpSkel-card--band">
        <div className="MpSkel-pair">
          {this.b('line', 'w-20')}
          {this.b('chip', 'chip-md')}
        </div>
      </div>,

      <div className="MpSkel-card">
        {this.b('title', 'w-30')}
        <div className="MpSkel-statGrid">{this.repeat(6, () => this.b('stat'))}</div>
      </div>,

      <div className="MpSkel-card">
        {this.b('title', 'w-40')}
        <div className="MpSkel-logoRow">
          {this.b('logo')}
          {this.b('cta', 'w-30')}
        </div>
        {this.b('field')}
        {this.b('textarea')}
        {this.b('cta', 'w-30')}
      </div>
    );
  }

  // ── Bundle: hero (capa 220 + chips/título/preço) + produtos do pacote ──
  private bundle(count: number) {
    return this.stack(
      this.b('back'),

      <header className="MpBundle-hero">
        {this.b('bundleIcon')}
        <div className="MpBundle-heroBody">
          {this.chips(2)}
          {this.b('title', 'w-60')}
          {this.b('line')}
          {this.b('line', 'w-50')}
          {this.b('price')}
          {this.b('cta', 'w-50')}
        </div>
      </header>,

      <div className="MpSkel-list">
        {this.repeat(count + 2, (i) => (
          <div key={String(i)} className="MpSkel-row">
            {this.b('cardIcon')}
            <div className="MpSkel-rowText">
              {this.b('line', 'w-50')}
              {this.b('line', 'w-30')}
            </div>
            {this.b('amount')}
          </div>
        ))}
      </div>
    );
  }

  // ── Curso: banner + workspace (aula à esquerda, lista de aulas à direita) ──
  private course(count: number) {
    return this.stack(
      <div className="MpSkel-courseBanner">
        {this.b('line', 'w-30')}
        {this.b('title', 'w-50')}
        {this.chips(3)}
      </div>,

      <div className="MpCoursePlayer-workspace">
        <div className="MpCoursePlayer-left">
          {this.b('video')}
          <div className="MpSkel-card">
            {this.b('title', 'w-50')}
            {this.b('line')}
            {this.b('line', 'w-60')}
          </div>
        </div>
        <aside className="MpCoursePlayer-right">
          <div className="MpSkel-card">
            {this.b('title', 'w-50')}
            {this.repeat(count + 3, (i) => (
              <div key={String(i)} className="MpSkel-pair">
                {this.b('line', 'w-60')}
                {this.b('chip', 'chip-sm')}
              </div>
            ))}
          </div>
        </aside>
      </div>
    );
  }

  // ── Grade da loja: espelha o MpShop-card (ícone + título + chips + preço) ──
  private cards(count: number) {
    return (
      <div className="MpShop-grid">
        {this.repeat(count, (i) => (
          <div key={String(i)} className="MpShop-card MpShop-card--skel">
            <div className="MpShop-cardHead">
              {this.b('cardIcon')}
              <div className="MpShop-cardMain">
                {this.b('line', 'w-70')}
                {this.chips(2)}
              </div>
              {this.b('pricePill')}
            </div>
            {this.b('line')}
            {this.b('line', 'w-50')}
            <div className="MpShop-cardFoot">
              {this.b('line', 'tx-md')}
              {this.b('line', 'tx-sm')}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ── Lista genérica: linha com ícone + duas linhas de texto ──
  private list(count: number) {
    return (
      <div className="MpSkel-list">
        {this.repeat(count, (i) => (
          <div key={String(i)} className="MpSkel-row">
            {this.b('avatar')}
            <div className="MpSkel-rowText">
              {this.b('line', 'w-60')}
              {this.b('line', 'w-30')}
            </div>
            {this.b('amount')}
          </div>
        ))}
      </div>
    );
  }

  // ── Perfil da loja: identidade centralizada + statline + grade ──
  private seller(count: number) {
    return this.stack(
      <header className="MpSkel-sellerId">
        {this.b('logo', 'centered')}
        {this.b('title', 'w-40', 'centered')}
        {this.b('line', 'w-30', 'centered')}
        <div className="MpSkel-chips MpSkel-chips--centered">{this.repeat(3, () => this.b('chip', 'chip-sm'))}</div>
      </header>,

      <div className="MpSellerProfile-grid">
        {this.repeat(count + 2, (i) => (
          <div key={String(i)} className="MpSellerProfile-card">
            <div className="MpSellerProfile-cover">{this.b('fill')}</div>
            <div className="MpSellerProfile-cardBody">
              {this.b('line', 'w-70')}
              {this.b('line', 'w-40')}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ── Fallback: detalhe simples (cabeçalho + parágrafo + ação) ──
  private detail(frame: boolean) {
    const body = this.stack(
      <div className="MpSkel-sectionHead">
        {this.b('avatar')}
        {this.b('title', 'w-50')}
      </div>,
      this.b('line'),
      this.b('line'),
      this.b('line', 'w-60'),
      this.b('cta', 'w-40')
    );

    return <div className="MpSkel-detail">{frame ? <div className="MpSkel-card">{body}</div> : body}</div>;
  }
}
