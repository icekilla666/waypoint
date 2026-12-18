const kilometers = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export function formatDistance(meters: number) {
  return meters < 1000
    ? `${Math.round(meters)} м`
    : `${kilometers.format(meters / 1000)} км`;
}

export function formatDuration(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const remainder = minutes % 60;
  return [
    days ? `${days} д` : '',
    hours ? `${hours} ч` : '',
    remainder || !minutes ? `${remainder} мин` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
