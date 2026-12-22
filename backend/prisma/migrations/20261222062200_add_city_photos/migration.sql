ALTER TABLE "cities"
ADD COLUMN "image_url" TEXT,
ADD COLUMN "image_author" TEXT,
ADD COLUMN "image_license" VARCHAR(200),
ADD COLUMN "image_license_url" TEXT,
ADD COLUMN "image_source_url" TEXT,
ADD COLUMN "image_fetched_at" TIMESTAMPTZ(3);
