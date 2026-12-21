export function localDate(now: Date) {
  return [
    String(now.getFullYear()).padStart(4, '0'),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export function startLabel(start: string, today: string) {
  const days = (Date.parse(start) - Date.parse(today)) / 86_400_000;
  if (days < 0) return 'В пути';
  if (!days) return 'Сегодня';
  if (days === 1) return 'Завтра';
  return new Intl.RelativeTimeFormat('ru-RU')
    .format(days, 'day')
    .replace(/^через/, 'Через');
}

export function dateRange(start: string, end: string) {
  const formatter = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return formatter
    .formatRange(new Date(start), new Date(end))
    .replace(/\s+г\./g, '')
    .replaceAll('.', '');
}
