import type { Prisma } from '../generated/prisma/client';
import { placeSelect } from './place.schema';

export function presentPlace(
  place: Prisma.PlaceGetPayload<{ select: typeof placeSelect }>,
) {
  const {
    imageUrl,
    imageAuthor,
    imageLicense,
    imageLicenseUrl,
    imageSourceUrl,
    fetchedAt,
    ...rest
  } = place;
  return {
    ...rest,
    image:
      imageUrl &&
      imageAuthor &&
      imageLicense &&
      imageLicenseUrl &&
      imageSourceUrl
        ? {
            url: imageUrl,
            author: imageAuthor,
            license: imageLicense,
            licenseUrl: imageLicenseUrl,
            sourceUrl: imageSourceUrl,
          }
        : null,
    fetchedAt,
  };
}
