/**
 * Mascara dados sensíveis no corpo de uma mensagem do chat de suporte antes de
 * exibir: números de cartão (13-19 dígitos, com ou sem espaço/traço), CPF e
 * CNPJ formatados. Mantém e-mail/telefone intactos (frequentes e legítimos no
 * suporte). A mensagem original NÃO é alterada no banco — o mascaramento é só
 * na renderização, para o outro lado não ver o dado por engano.
 */
export function maskSensitive(text: string): string {
  if (!text) return text;
  let out = text;

  // CPF: 000.000.000-00
  out = out.replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '•••.•••.•••-••');

  // CNPJ: 00.000.000/0000-00
  out = out.replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '••.•••.•••/••••-••');

  // Cartão / sequências longas de dígitos (13-19), com separadores opcionais.
  // Preserva só os 4 últimos, como um recibo.
  out = out.replace(/\b(?:\d[ -]?){12,18}\d\b/g, (m: string) => {
    const digits = m.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return m;
    return '•••• •••• •••• ' + digits.slice(-4);
  });

  return out;
}
