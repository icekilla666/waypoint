import { Injectable } from '@nestjs/common';
import { setTimeout } from 'node:timers/promises';
import { z } from 'zod';
import { readResponse } from '../common/read-response';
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

  async enrich(value: string | undefined) {
    const page = wikipediaPage(value);
    if (!page) return { description: '', descriptionUrl: null, image: null };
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
      return { description: '', descriptionUrl: page.url, image: null };
    const article = Object.values(parsed.data.query.pages)[0];
    return {
      description: article?.extract?.trim().slice(0, 20000) ?? '',
      descriptionUrl: page.url,
      image: article?.pageimage ? await this.photo(article.pageimage) : null,
    };
  }

  private async photo(filename: string): Promise<PlaceImage | null> {
    const parsed = commonsSchema.safeParse(
      await this.request('https://commons.wikimedia.org', {
        prop: 'imageinfo',
        titles: `File:${filename}`,
        iiprop: 'url|extmetadata',
        iiurlwidth: '800',
      }),
    );
    if (!parsed.success) return null;
    const info = Object.values(parsed.data.query.pages)[0]?.imageinfo?.[0];
    if (!info) return null;
    const url = imageUrl(info.thumburl ?? info.url);
    const license = licenseUrl(info.extmetadata.LicenseUrl?.value);
    const author = plainMetadata(info.extmetadata.Artist?.value ?? '');
    const name = plainMetadata(info.extmetadata.LicenseShortName?.value ?? '');
    if (!url || !license || !author || !name) return null;
    return {
      imageUrl: url,
      imageAuthor: author,
      imageLicense: name.slice(0, 200),
      imageLicenseUrl: license,
      imageSourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(filename)}`,
    };
  }

  private async request(
    origin: string,
    params: Record<string, string>,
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
        signal: AbortSignal.timeout(2500),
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
        (await readResponse(response, 1024 * 1024)).toString(),
      ) as unknown;
    } catch {
      return null;
    }
  }
}
