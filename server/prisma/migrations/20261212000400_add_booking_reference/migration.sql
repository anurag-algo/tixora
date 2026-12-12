-- AlterTable
ALTER TABLE "bookings" ADD COLUMN "booking_reference" TEXT;

-- Backfill any existing rows safely before setting NOT NULL
UPDATE "bookings" SET "booking_reference" = 'BKG-LEGACY-' || "id" WHERE "booking_reference" IS NULL;

ALTER TABLE "bookings" ALTER COLUMN "booking_reference" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "bookings_booking_reference_key" ON "bookings"("booking_reference");
