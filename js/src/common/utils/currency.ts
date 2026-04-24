import app from 'flarum/common/app';

export function currency(): {
  symbol: string;
  code: string;
  position: 'before' | 'after';
  decimal: string;
  thousand: string;
} {
  return {
    symbol: app.forum.attribute<string>('marketplace_currency_symbol') ?? 'R$',
    code: app.forum.attribute<string>('marketplace_currency') ?? 'BRL',
    position: (app.forum.attribute<string>('marketplace_currency_position') as any) ?? 'before',
    decimal: app.forum.attribute<string>('marketplace_decimal_separator') ?? ',',
    thousand: app.forum.attribute<string>('marketplace_thousand_separator') ?? '.',
  };
}

export function formatMoney(amount: number | string): string {
  const c = currency();
  const n = Number(amount) || 0;
  const fixed = n.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const intWithThou = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, c.thousand);
  const formatted = intWithThou + c.decimal + decPart;
  return c.position === 'after' ? `${formatted} ${c.symbol}` : `${c.symbol} ${formatted}`;
}
