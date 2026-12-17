CREATE TYPE "SheepfoldStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "SheepfoldDraftStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "sheepfolds" (
    "id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "owner_account_id" UUID NOT NULL,
    "duplicate_warning" BOOLEAN NOT NULL DEFAULT false,
    "status" "SheepfoldStatus" NOT NULL DEFAULT 'PENDING',
    "moderator_account_id" UUID,
    "moderated_at" TIMESTAMP(3),
    "moderation_reason" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sheepfolds_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sheepfold_drafts" (
    "id" UUID NOT NULL,
    "sheepfold_id" UUID NOT NULL,
    "author_account_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "status" "SheepfoldDraftStatus" NOT NULL DEFAULT 'PENDING',
    "moderator_account_id" UUID,
    "moderated_at" TIMESTAMP(3),
    "moderation_reason" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sheepfold_drafts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sheepfold_audits" (
    "id" UUID NOT NULL,
    "sheepfold_id" UUID NOT NULL,
    "actor_account_id" UUID NOT NULL,
    "draft_id" UUID,
    "action" VARCHAR(32) NOT NULL,
    "reason" VARCHAR(500),
    "changes" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sheepfold_audits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "animal_transfers" (
    "id" UUID NOT NULL,
    "animal_id" UUID NOT NULL,
    "from_sheepfold_id" UUID,
    "to_sheepfold_id" UUID NOT NULL,
    "performed_by_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_transfers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "animal_audits" (
    "id" UUID NOT NULL,
    "animal_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "action" VARCHAR(32) NOT NULL,
    "changes" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "animal_audits_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "animals"
    ADD COLUMN "sheepfold_id" UUID,
    ADD COLUMN "father_id" UUID,
    ADD COLUMN "mother_id" UUID;

CREATE INDEX "sheepfold_status_name_idx" ON "sheepfolds"("status", "name");
CREATE INDEX "sheepfold_drafts_sheepfold_status_idx" ON "sheepfold_drafts"("sheepfold_id", "status");
CREATE INDEX "sheepfold_audits_sheepfold_created_idx" ON "sheepfold_audits"("sheepfold_id", "created_at");
CREATE INDEX "animal_transfers_animal_created_idx" ON "animal_transfers"("animal_id", "created_at");
CREATE INDEX "animal_audits_animal_created_idx" ON "animal_audits"("animal_id", "created_at");
CREATE INDEX "animals_sheepfold_id_idx" ON "animals"("sheepfold_id");

ALTER TABLE "sheepfolds"
    ADD CONSTRAINT "sheepfolds_owner_account_id_fkey"
    FOREIGN KEY ("owner_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sheepfold_drafts"
    ADD CONSTRAINT "sheepfold_drafts_author_account_id_fkey"
    FOREIGN KEY ("author_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sheepfold_drafts"
    ADD CONSTRAINT "sheepfold_drafts_sheepfold_id_fkey"
    FOREIGN KEY ("sheepfold_id") REFERENCES "sheepfolds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sheepfold_audits"
    ADD CONSTRAINT "sheepfold_audits_sheepfold_id_fkey"
    FOREIGN KEY ("sheepfold_id") REFERENCES "sheepfolds"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sheepfold_audits"
    ADD CONSTRAINT "sheepfold_audits_actor_account_id_fkey"
    FOREIGN KEY ("actor_account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "sheepfold_audits"
    ADD CONSTRAINT "sheepfold_audits_draft_id_fkey"
    FOREIGN KEY ("draft_id") REFERENCES "sheepfold_drafts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "animals"
    ADD CONSTRAINT "animals_sheepfold_id_fkey"
    FOREIGN KEY ("sheepfold_id") REFERENCES "sheepfolds"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "animals"
    ADD CONSTRAINT "animals_father_id_fkey"
    FOREIGN KEY ("father_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "animals"
    ADD CONSTRAINT "animals_mother_id_fkey"
    FOREIGN KEY ("mother_id") REFERENCES "animals"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "animal_transfers"
    ADD CONSTRAINT "animal_transfers_animal_id_fkey"
    FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "animal_transfers"
    ADD CONSTRAINT "animal_transfers_from_sheepfold_id_fkey"
    FOREIGN KEY ("from_sheepfold_id") REFERENCES "sheepfolds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "animal_transfers"
    ADD CONSTRAINT "animal_transfers_to_sheepfold_id_fkey"
    FOREIGN KEY ("to_sheepfold_id") REFERENCES "sheepfolds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "animal_transfers"
    ADD CONSTRAINT "animal_transfers_performed_by_id_fkey"
    FOREIGN KEY ("performed_by_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "animal_audits"
    ADD CONSTRAINT "animal_audits_animal_id_fkey"
    FOREIGN KEY ("animal_id") REFERENCES "animals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "animal_audits"
    ADD CONSTRAINT "animal_audits_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
