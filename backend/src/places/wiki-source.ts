export function wikipediaPage(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' ||
      !/^[a-z]{2,3}(?:-[a-z]+)?\.wikipedia\.org$/.test(url.hostname) ||
      url.username ||
      url.password ||
      url.port ||
      !url.pathname.startsWith('/wiki/')
    )
      return null;
    const title = decodeURIComponent(url.pathname.slice(6));
    if (!title || title.length > 500) return null;
    return {
      origin: url.origin,
      title,
      url: `${url.origin}/wiki/${encodeURIComponent(title)}`,
    };
  } catch {
    return null;
  }
}

export function plainMetadata(value: string) {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-f]+);/gi, (entity) => {
      const named: Record<string, string> = {
        '&amp;': '&',
        '&lt;': '<',
        '&gt;': '>',
        '&quot;': '"',
        '&apos;': "'",
        '&nbsp;': ' ',
      };
      if (named[entity.toLowerCase()]) return named[entity.toLowerCase()]!;
      const code = entity.toLowerCase().startsWith('&#x')
        ? Number.parseInt(entity.slice(3, -1), 16)
        : Number.parseInt(entity.slice(2, -1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1000);
}

export function imageUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      ['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname.startsWith('/wikipedia/commons/') &&
      /\.(?:png|jpe?g|webp)$/i.test(url.pathname)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function licenseUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.hostname !== 'creativecommons.org' ||
      url.username ||
      url.password ||
      url.port ||
      !/^\/(?:licenses|publicdomain)\//.test(url.pathname)
    )
      return null;
    url.protocol = 'https:';
    return url.href;
  } catch {
    return null;
  }
}

export function providerImage(value: string | undefined, sourceUrl: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    const allowed =
      (url.hostname === 'all.culture.ru' &&
        url.pathname.startsWith('/uploads/')) ||
      (url.hostname === 'data.opentripmap.com' &&
        url.pathname.startsWith('/images/'));
    if (
      !allowed ||
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !/\.(?:png|jpe?g|webp)$/i.test(url.pathname)
    )
      return null;
    return {
      imageUrl: url.href,
      imageAuthor: null,
      imageLicense: null,
      imageLicenseUrl: null,
      imageSourceUrl: sourceUrl,
    };
  } catch {
    return null;
  }
}
