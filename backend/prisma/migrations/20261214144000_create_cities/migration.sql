CREATE TABLE "cities" (
    "id" UUID NOT NULL,
    "provider_id" VARCHAR(512) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "country" VARCHAR(200),
    "country_code" VARCHAR(2),
    "region" VARCHAR(200),
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "cities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "cities_provider_id_key" ON "cities"("provider_id");
