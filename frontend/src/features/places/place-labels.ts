const kinds = [
  ['museums', 'Музей'],
  ['historic', 'История'],
  ['architecture', 'Архитектура'],
  ['religion', 'Архитектура'],
  ['natural', 'Природа'],
  ['cultural', 'Культура'],
  ['gardens_and_parks', 'Парк'],
] as const;

export function placeLabels(value: string) {
  const tags = new Set(value.split(','));
  return [
    ...new Set(
      kinds.filter(([key]) => tags.has(key)).map(([, label]) => label),
    ),
  ].slice(0, 3);
}
