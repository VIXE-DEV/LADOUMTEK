CREATE TYPE "AnimalSex" AS ENUM ('FEMALE', 'MALE');

CREATE TABLE "animals" (
    "id" UUID NOT NULL,
    "ear_tag" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120),
    "sex" "AnimalSex" NOT NULL,
    "birth_date" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "animals_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "animals_ear_tag_key" ON "animals"("ear_tag");
