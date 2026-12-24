export function localDate(now: Date) {
  return [
    String(now.getFullYear()).padStart(4, '0'),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

export function startLabel(start: string, today: string) {
  const days = dayOffset(today, start);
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

export function dateAt(start: string, offset: number) {
  const value = new Date(start);
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}

export function dayOffset(start: string, date: string) {
  return (Date.parse(date) - Date.parse(start)) / 86_400_000;
}

export function selectedDate(start: string, end: string, preferred: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(preferred) ||
    preferred < start ||
    preferred > end
  )
    return start;
  const offset = dayOffset(start, preferred);
  return Number.isInteger(offset) && dateAt(start, offset) === preferred
    ? preferred
    : start;
}

export function dayWindow(
  start: string,
  end: string,
  date: string,
  size: 3 | 7 = 7,
) {
  const count = dayOffset(start, end) + 1;
  const index = dayOffset(start, date);
  const first = Math.max(
    0,
    Math.min(index - Math.floor(size / 2), count - size),
  );
  return Array.from({ length: Math.min(count, size) }, (_, i) => ({
    date: dateAt(start, first + i),
    number: first + i + 1,
  }));
}
