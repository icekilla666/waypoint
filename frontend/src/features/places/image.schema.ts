import { z } from 'zod';

export const imageSchema = z.object({
  url: z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      ((['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(
        url.hostname,
      ) &&
        url.pathname.startsWith('/wikipedia/commons/')) ||
        (url.hostname === 'all.culture.ru' &&
          url.pathname.startsWith('/uploads/')) ||
        (url.hostname === 'data.opentripmap.com' &&
          url.pathname.startsWith('/images/'))) &&
      !url.username &&
      !url.password &&
      !url.port &&
      /\.(?:png|jpe?g|webp)$/i.test(url.pathname)
    );
  }),
  author: z.string().nullable(),
  license: z.string().nullable(),
  licenseUrl: z.url().nullable(),
  sourceUrl: z.url(),
});
