export function formatMoney(value: string, currency: string) {
  const negative = value.startsWith('-');
  const unsigned = negative ? value.slice(1) : value;
  const [whole, fraction = '00'] = unsigned.split('.');
  const parts = new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).formatToParts(BigInt(whole ?? '0'));
  return `${negative ? '−' : ''}${parts.map((part) => (part.type === 'fraction' ? fraction.padEnd(2, '0') : part.value)).join('')}`;
}
