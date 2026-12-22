import { Injectable } from '@nestjs/common';
import { setTimeout } from 'node:timers/promises';
import { z } from 'zod';
import { readResponse } from '../common/read-response';
import { placeDistance } from './place-distance';
import {
  imageUrl,
  licenseUrl,
  plainMetadata,
  wikipediaPage,
} from './wiki-source';

const wikiSchema = z.object({
  query: z.object({
    pages: z.record(
      z.string(),
      z.object({
        extract: z.string().max(100_000).optional(),
        pageimage: z.string().max(500).optional(),
      }),
    ),
  }),
});
const fileSchema = z.object({
  title: z.string().optional(),
  imageinfo: z
    .array(
      z.object({
        thumburl: z.string().optional(),
        url: z.string(),
        extmetadata: z.object({
          Artist: z.object({ value: z.string().max(100_000) }).optional(),
          LicenseShortName: z
            .object({ value: z.string().max(100_000) })
            .optional(),
          LicenseUrl: z.object({ value: z.string().max(100_000) }).optional(),
        }),
      }),
    )
    .optional(),
});
const previewSchema = z.object({
  title: z.string().optional(),
  pageimage: z.string().max(500),
  coordinates: z.array(
    z.object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      globe: z.literal('earth'),
    }),
  ),
});
const aliases = z
  .array(z.object({ from: z.string(), to: z.string() }))
  .optional();
const batchSchema = z.object({
  query: z.object({
    pages: z.record(z.string(), z.unknown()),
    normalized: aliases,
    redirects: aliases,
  }),
});
type Location = {
  providerId?: string;
  name: string;
  latitude: number;
  longitude: number;
  wikidata?: string;
};
const entitySchema = z.object({
  claims: z.object({
    P18: z
      .array(
        z.object({
          rank: z.string().optional(),
          mainsnak: z.object({
            datavalue: z.object({ value: z.string().max(500) }).optional(),
          }),
        }),
      )
      .optional(),
  }),
});

function titleKey(title: string) {
  return title.replaceAll('_', ' ').trim().normalize('NFC');
}

function batchPages<T extends { title?: string }>(
  raw: unknown,
  schema: z.ZodType<T>,
  titles: string[],
) {
  const result = batchSchema.safeParse(raw);
  if (!result.success) return null;
  const { pages, normalized, redirects } = result.data.query;
  const renamed = new Map(
    [...(normalized ?? []), ...(redirects ?? [])].map((item) => [
      titleKey(item.from),
      titleKey(item.to),
    ]),
  );
  const values = new Map<string, T>();
  for (const page of Object.values(pages)) {
    const parsed = schema.safeParse(page);
    if (!parsed.success) continue;
    const name =
      parsed.data.title ?? (titles.length === 1 ? titles[0] : undefined);
    if (name) values.set(titleKey(name), parsed.data);
  }
  return titles.map((title) => {
    let key = titleKey(title);
    for (let i = 0; i < 3 && renamed.has(key); i++) key = renamed.get(key)!;
    return values.get(key);
  });
}

export type PlaceImage = {
  imageUrl: string;
  imageAuthor: string;
  imageLicense: string;
  imageLicenseUrl: string;
  imageSourceUrl: string;
};

@Injectable()
export class WikiService {
  private nextRequestAt = 0;

  private readonly previews = new Map<
    string,
    { expiresAt: number; photo: Promise<PlaceImage | null> }
  >();

  async cityPhoto(city: Location) {
    return (await this.previewPhotos([city], 10000))[0] ?? null;
  }

  cachedPhoto(providerId: string) {
    const cached = this.previews.get('place:' + providerId);
    return cached && cached.expiresAt > Date.now() ? cached.photo : null;
  }

  async previewPhotos(locations: Location[], radius: number) {
    const keys = locations.map(({ name, latitude, longitude, providerId }) =>
      providerId
        ? 'place:' + providerId
        : JSON.stringify([name, latitude, longitude, radius]),
    );
    const missing = new Map<string, Location>();
    const pending = new Map<string, Promise<PlaceImage | null>>();
    for (const [index, key] of keys.entries()) {
      const cached = this.previews.get(key);
      if (cached && cached.expiresAt > Date.now())
        pending.set(key, cached.photo);
      else missing.set(key, locations[index]!);
    }
    if (missing.size) {
      const batch = this.loadPreviews([...missing.values()], radius);
      for (const [index, key] of [...missing.keys()].entries()) {
        if (this.previews.size >= 2048)
          this.previews.delete(this.previews.keys().next().value!);
        const entry = {
          expiresAt: Date.now() + 60_000,
          photo: batch.then((results) => {
            const image = results?.[index] ?? null;
            if (results)
              entry.expiresAt =
                Date.now() + (image ? 24 * 3600_000 : 30 * 60_000);
            return image;
          }),
        };
        this.previews.set(key, entry);
        pending.set(key, entry.photo);
      }
    }
    return Promise.all(keys.map((key) => pending.get(key)!));
  }

  private async entityFiles(ids: string[]) {
    const files = new Map<string, string>();
    if (!ids.length) return files;
    const parsed = z
      .object({ entities: z.record(z.string(), z.unknown()) })
      .safeParse(
        await this.request(
          'https://www.wikidata.org',
          {
            action: 'wbgetentities',
            ids: ids.join('|'),
            props: 'claims',
          },
          8 * 1024 * 1024,
          4000,
        ),
      );
    if (!parsed.success) return files;
    for (const id of ids) {
      const entity = entitySchema.safeParse(parsed.data.entities[id]);
      const claims = entity.data?.claims.P18;
      const file = (
        claims?.find((c) => c.rank === 'preferred') ??
        claims?.find((c) => c.rank !== 'deprecated')
      )?.mainsnak.datavalue?.value;
      if (file && !file.includes('|')) files.set(id, file);
    }
    return files;
  }

  private async loadPreviews(locations: Location[], radius: number) {
    const ids = [
      ...new Set(
        locations.flatMap((item) => (item.wikidata ? [item.wikidata] : [])),
      ),
    ];
    const entities = await this.entityFiles(ids);
    const names = [
      ...new Set(
        locations
          .filter((item) => !item.wikidata || !entities.has(item.wikidata))
          .map((location) => location.name)
          .filter((name) => name && !name.includes('|')),
      ),
    ];
    const pages = names.length
      ? batchPages(
          await this.request('https://ru.wikipedia.org', {
            prop: 'coordinates|pageimages',
            titles: names.join('|'),
            piprop: 'name',
            pilimit: 'max',
            colimit: 'max',
            redirects: '1',
          }),
          previewSchema,
          names,
        )
      : [];
    if (!pages && !entities.size) return null;
    const files = locations.map((location) => {
      const known = location.wikidata && entities.get(location.wikidata);
      if (known) return known;
      const page = pages?.[names.indexOf(location.name)];
      const point = page?.coordinates[0];
      if (
        !page ||
        !point ||
        page.pageimage.includes('|') ||
        placeDistance(location, { latitude: point.lat, longitude: point.lon }) >
          radius
      )
        return null;
      return page.pageimage;
    });
    const filenames = [...new Set(files.filter((file) => file !== null))];
    if (!filenames.length) return locations.map(() => null);
    const photos = await this.photos(filenames);
    if (!photos) return null;
    return files.map((file) =>
      file ? (photos[filenames.indexOf(file)] ?? null) : null,
    );
  }

  async article(value: string) {
    const page = wikipediaPage(value);
    if (!page) return null;
    const raw = await this.request(
      page.origin,
      {
        prop: 'extracts',
        titles: page.title,
        explaintext: '1',
        exlimit: '1',
        exsectionformat: 'wiki',
        redirects: '1',
      },
      4 * 1024 * 1024,
      6000,
    );
    const parsed = z
      .object({
        query: z.object({
          pages: z.record(
            z.string(),
            z.object({ extract: z.string().max(500_000).optional() }),
          ),
        }),
      })
      .safeParse(raw);
    if (!parsed.success) return null;
    return Object.values(parsed.data.query.pages)[0]?.extract?.trim() ?? '';
  }

  async enrich(value: string | undefined) {
    const page = wikipediaPage(value);
    if (!page)
      return {
        description: '',
        descriptionUrl: null,
        image: null,
        imageUnavailable: false,
      };
    const parsed = wikiSchema.safeParse(
      await this.request(page.origin, {
        prop: 'extracts|pageimages',
        titles: page.title,
        exintro: '1',
        explaintext: '1',
        piprop: 'name',
        redirects: '1',
      }),
    );
    if (!parsed.success)
      return {
        description: '',
        descriptionUrl: page.url,
        image: null,
        imageUnavailable: true,
      };
    const article = Object.values(parsed.data.query.pages)[0];
    const photo = article?.pageimage
      ? await this.photo(article.pageimage)
      : { image: null, unavailable: false };
    return {
      description: article?.extract?.trim().slice(0, 20000) ?? '',
      descriptionUrl: page.url,
      image: photo.image,
      imageUnavailable: photo.unavailable,
    };
  }

  private async photo(
    filename: string,
  ): Promise<{ image: PlaceImage | null; unavailable: boolean }> {
    const photos = await this.photos([filename]);
    return { image: photos?.[0] ?? null, unavailable: !photos };
  }

  private async photos(filenames: string[]) {
    const titles = filenames.map((file) => 'File:' + file);
    const pages = batchPages(
      await this.request(
        'https://commons.wikimedia.org',
        {
          prop: 'imageinfo',
          titles: titles.join('|'),
          iiprop: 'url|extmetadata',
          iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
          iiurlwidth: '800',
          redirects: '1',
        },
        3 * 1024 * 1024,
        4000,
      ),
      fileSchema,
      titles,
    );
    return pages?.map((page, index) => {
      const info = page?.imageinfo?.[0];
      if (!info) return null;
      const filename = page?.title?.replace(/^File:/, '') ?? filenames[index]!;
      const url = imageUrl(info.thumburl) ?? imageUrl(info.url);
      const author = plainMetadata(info.extmetadata.Artist?.value ?? '');
      const name = plainMetadata(
        info.extmetadata.LicenseShortName?.value ?? '',
      );
      const sourceUrl = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(filename)}`;
      const license =
        licenseUrl(info.extmetadata.LicenseUrl?.value) ??
        (name.toLowerCase() === 'public domain' ? sourceUrl : null);

      if (!url || !license || !author || !name) return null;
      return {
        imageUrl: url,
        imageAuthor: author,
        imageLicense: name.slice(0, 200),
        imageLicenseUrl: license,
        imageSourceUrl: sourceUrl,
      };
    });
  }

  private async request(
    origin: string,
    params: Record<string, string>,
    maxBytes = 1024 * 1024,
    timeoutMs = 2500,
  ): Promise<unknown> {
    const now = Date.now();
    const wait = Math.max(0, this.nextRequestAt - now);
    if (wait > 2000) return null;
    this.nextRequestAt = now + wait + 500;
    if (wait) await setTimeout(wait);
    const url = new URL('/w/api.php', origin);
    url.search = new URLSearchParams({
      action: 'query',
      format: 'json',
      maxlag: '5',
      ...params,
    }).toString();
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'error',
        headers: {
          'User-Agent':
            'Waypoint/0.1 (https://github.com/icekilla666/waypoint)',
        },
      });
      if (!response.ok) {
        if (response.status === 429) {
          const seconds = Number(response.headers.get('retry-after'));
          this.nextRequestAt = Math.max(
            this.nextRequestAt,
            Date.now() +
              (Number.isFinite(seconds) && seconds > 0 ? seconds : 60) * 1000,
          );
        }
        await response.body?.cancel();
        return null;
      }
      return JSON.parse(
        (await readResponse(response, maxBytes)).toString(),
      ) as unknown;
    } catch {
      return null;
    }
  }
}
