export function visibleCards<T extends { image: { url: string } | null }>(
  items: T[],
  list: boolean,
  failed: ReadonlySet<string>,
) {
  const withPhotos: T[] = [];
  const withoutPhotos: T[] = [];
  for (const item of items) {
    if (item.image && !failed.has(item.image.url)) withPhotos.push(item);
    else if (list) withoutPhotos.push(item);
  }
  return withPhotos.concat(withoutPhotos);
}
