import type { Prisma } from '../generated/prisma/client';
import { placeSelect } from './place.schema';

export const imageSelect = {
  imageUrl: true,
  imageAuthor: true,
  imageLicense: true,
  imageLicenseUrl: true,
  imageSourceUrl: true,
} as const;

export function presentImage(
  image: Prisma.PlaceGetPayload<{ select: typeof imageSelect }>,
) {
  return image.imageUrl && image.imageSourceUrl
    ? {
        url: image.imageUrl,
        author: image.imageAuthor,
        license: image.imageLicense,
        licenseUrl: image.imageLicenseUrl,
        sourceUrl: image.imageSourceUrl,
      }
    : null;
}

export function presentPlace(
  place: Prisma.PlaceGetPayload<{ select: typeof placeSelect }>,
) {
  const {
    id,
    providerId,
    name,
    kinds,
    latitude,
    longitude,
    description,
    descriptionUrl,
    sourceUrl,
    fetchedAt,
  } = place;
  return {
    id,
    providerId,
    name,
    kinds,
    latitude,
    longitude,
    description,
    descriptionUrl,
    sourceUrl,
    image: presentImage(place),
    fetchedAt,
  };
}
