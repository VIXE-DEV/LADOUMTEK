CREATE TYPE "AnimalPhotoStatus" AS ENUM ('ACTIVE', 'REPLACED');

ALTER TABLE "animal_photos"
ADD COLUMN "status" "AnimalPhotoStatus" NOT NULL DEFAULT 'ACTIVE';

DROP INDEX "animal_photos_one_primary_per_animal";

CREATE UNIQUE INDEX "animal_photos_one_primary_per_animal"
ON "animal_photos"("animal_id")
WHERE "is_primary" AND "status" = 'ACTIVE';
