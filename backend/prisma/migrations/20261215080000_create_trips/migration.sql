CREATE TABLE "trips" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "budget" DECIMAL(14,2),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "trips_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "trip_cities" (
    "trip_id" UUID NOT NULL,
    "city_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "trip_cities_pkey" PRIMARY KEY ("trip_id", "city_id")
);

CREATE INDEX "trips_owner_id_created_at_idx" ON "trips"("owner_id", "created_at");
CREATE UNIQUE INDEX "trip_cities_trip_id_position_key" ON "trip_cities"("trip_id", "position");
CREATE INDEX "trip_cities_city_id_idx" ON "trip_cities"("city_id");
ALTER TABLE "trips" ADD CONSTRAINT "trips_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "trip_cities" ADD CONSTRAINT "trip_cities_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "trip_cities" ADD CONSTRAINT "trip_cities_city_id_fkey" FOREIGN KEY ("city_id") REFERENCES "cities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
