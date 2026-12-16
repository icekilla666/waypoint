CREATE TYPE "ExpenseCategory" AS ENUM ('TRANSPORT', 'ACCOMMODATION', 'FOOD', 'ACTIVITIES', 'SHOPPING', 'OTHER');

CREATE TABLE "expenses" (
    "id" UUID NOT NULL,
    "trip_id" UUID NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "date" DATE,
    "planned_amount" DECIMAL(14,2),
    "actual_amount" DECIMAL(14,2),
    "notes" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "expenses_planned_nonnegative" CHECK ("planned_amount" IS NULL OR "planned_amount" >= 0),
    CONSTRAINT "expenses_actual_nonnegative" CHECK ("actual_amount" IS NULL OR "actual_amount" >= 0),
    CONSTRAINT "expenses_amount_present" CHECK ("planned_amount" IS NOT NULL OR "actual_amount" IS NOT NULL)
);

CREATE INDEX "expenses_trip_id_created_at_idx" ON "expenses"("trip_id", "created_at");
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_trip_id_fkey" FOREIGN KEY ("trip_id") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
