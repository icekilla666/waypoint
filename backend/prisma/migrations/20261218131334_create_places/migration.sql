ALTER TABLE "activities" ADD COLUMN     "place_id" UUID;

CREATE TABLE "places" (
    "id" UUID NOT NULL,
    "provider_id" VARCHAR(128) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "kinds" VARCHAR(1000) NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "description_url" TEXT,
    "source_url" TEXT NOT NULL,
    "image_url" TEXT,
    "image_author" TEXT,
    "image_license" VARCHAR(200),
    "image_license_url" TEXT,
    "image_source_url" TEXT,
    "fetched_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "places_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "places_provider_id_key" ON "places"("provider_id");

CREATE INDEX "activities_place_id_idx" ON "activities"("place_id");

ALTER TABLE "activities" ADD CONSTRAINT "activities_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "places"("id") ON DELETE SET NULL ON UPDATE CASCADE;

