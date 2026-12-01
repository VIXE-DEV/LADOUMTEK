CREATE TABLE "animal_photos" (
    "id" UUID NOT NULL,
    "animal_id" UUID NOT NULL,
    "importer_id" UUID NOT NULL,
    "caption" VARCHAR(500),
    "storage_path" VARCHAR(1000) NOT NULL,
    "mime_type" VARCHAR(32) NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_photos_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "animal_photos_one_primary_per_animal"
ON "animal_photos"("animal_id")
WHERE "is_primary";

CREATE INDEX "animal_photos_animal_id_created_at_idx"
ON "animal_photos"("animal_id", "created_at");

ALTER TABLE "animal_photos"
ADD CONSTRAINT "animal_photos_animal_id_fkey"
FOREIGN KEY ("animal_id") REFERENCES "animals"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "animal_photos"
ADD CONSTRAINT "animal_photos_importer_id_fkey"
FOREIGN KEY ("importer_id") REFERENCES "accounts"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
