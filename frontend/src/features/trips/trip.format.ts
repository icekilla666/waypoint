export function formatTripDate(value: string) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .formatToParts(new Date(`${value}T00:00:00.000Z`))
    .filter((part) => ['day', 'month', 'year'].includes(part.type))
    .map((part) => part.value)
    .join(' ');
}

export function formatTripBudget(value: string | null, currency: string) {
  if (value === null) return 'Не указан';
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export function formatTripDuration(startDate: string, endDate: string) {
  const days =
    Math.round((Date.parse(endDate) - Date.parse(startDate)) / 86_400_000) + 1;
  const plural = new Intl.PluralRules('ru-RU').select(days);
  return `${days} ${plural === 'one' ? 'день' : plural === 'few' ? 'дня' : 'дней'}`;
}
