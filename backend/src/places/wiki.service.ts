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
const commonsSchema = z.object({
  query: z.object({
    pages: z.record(
      z.string(),
      z.object({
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
                LicenseUrl: z
                  .object({ value: z.string().max(100_000) })
                  .optional(),
              }),
            }),
          )
          .optional(),
      }),
    ),
  }),
});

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
  private readonly cityPhotos = new Map<
    string,
    { expiresAt: number; photo: Promise<PlaceImage | null> }
  >();

  cityPhoto(city: { name: string; latitude: number; longitude: number }) {
    const key = JSON.stringify([city.name, city.latitude, city.longitude]);
    const cached = this.cityPhotos.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.photo;
    if (this.cityPhotos.size >= 256) {
      const oldest = this.cityPhotos.keys().next().value;
      if (oldest !== undefined) this.cityPhotos.delete(oldest);
    }
    const entry = {
      expiresAt: Date.now() + 60_000,
      photo: this.loadCityPhoto(city).then((image) => {
        if (image) entry.expiresAt = Date.now() + 24 * 3600_000;
        return image;
      }),
    };
    this.cityPhotos.set(key, entry);
    return entry.photo;
  }

  private async loadCityPhoto(city: {
    name: string;
    latitude: number;
    longitude: number;
  }) {
    if (city.name.includes('|')) return null;
    const parsed = z
      .object({
        query: z.object({
          pages: z.record(
            z.string(),
            z.object({
              pageimage: z.string().max(500),
              coordinates: z.array(
                z.object({
                  lat: z.number().min(-90).max(90),
                  lon: z.number().min(-180).max(180),
                  globe: z.literal('earth'),
                }),
              ),
            }),
          ),
        }),
      })
      .safeParse(
        await this.request('https://ru.wikipedia.org', {
          prop: 'coordinates|pageimages',
          titles: city.name,
          piprop: 'name',
          redirects: '1',
        }),
      );
    if (!parsed.success) return null;
    const page = Object.values(parsed.data.query.pages)[0];
    const point = page?.coordinates[0];
    if (
      !page ||
      !point ||
      placeDistance(city, { latitude: point.lat, longitude: point.lon }) > 10000
    )
      return null;
    return (await this.photo(page.pageimage)).image;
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
    const parsed = commonsSchema.safeParse(
      await this.request('https://commons.wikimedia.org', {
        prop: 'imageinfo',
        titles: `File:${filename}`,
        iiprop: 'url|extmetadata',
        iiurlwidth: '800',
      }),
    );
    if (!parsed.success) return { image: null, unavailable: true };
    const info = Object.values(parsed.data.query.pages)[0]?.imageinfo?.[0];
    if (!info) return { image: null, unavailable: false };
    const url = imageUrl(info.thumburl) ?? imageUrl(info.url);
    const author = plainMetadata(info.extmetadata.Artist?.value ?? '');
    const name = plainMetadata(info.extmetadata.LicenseShortName?.value ?? '');
    const sourceUrl = `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(filename)}`;
    const license =
      licenseUrl(info.extmetadata.LicenseUrl?.value) ??
      (name.toLowerCase() === 'public domain' ? sourceUrl : null);
    if (!url || !license || !author || !name)
      return { image: null, unavailable: false };
    return {
      image: {
        imageUrl: url,
        imageAuthor: author,
        imageLicense: name.slice(0, 200),
        imageLicenseUrl: license,
        imageSourceUrl: sourceUrl,
      },
      unavailable: false,
    };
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
