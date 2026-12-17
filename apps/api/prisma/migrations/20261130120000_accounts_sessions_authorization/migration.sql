CREATE TYPE "AccountStatus" AS ENUM ('PENDING_EMAIL', 'ACTIVE', 'SUSPENDED');
CREATE TYPE "BreederStatus" AS ENUM ('NON_BREEDER', 'PROFESSIONAL', 'AMATEUR');
CREATE TYPE "AccountRole" AS ENUM (
    'USER_GENERIC',
    'ADMIN_TECHNICAL',
    'ADMIN_LEVEL_1',
    'ADMIN_LEVEL_2',
    'ADMIN_LEVEL_3',
    'SHEEPFOLD_ADMIN',
    'SHEEPFOLD_MANAGER',
    'VETERINARIAN'
);
CREATE TYPE "SessionType" AS ENUM ('GENERIC', 'SUBSCRIBER', 'ADMINISTRATOR');
CREATE TYPE "SessionClient" AS ENUM ('WEB', 'MOBILE');
CREATE TYPE "PublicPostStatus" AS ENUM ('PENDING', 'PUBLISHED', 'REJECTED');

CREATE TABLE "accounts" (
    "id" UUID NOT NULL,
    "username" VARCHAR(32) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "first_names" VARCHAR(160) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "phone" VARCHAR(32) NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "professional_situation" VARCHAR(120) NOT NULL,
    "breeder_status" "BreederStatus" NOT NULL,
    "status" "AccountStatus" NOT NULL DEFAULT 'PENDING_EMAIL',
    "email_verified_at" TIMESTAMP(3),
    "email_verification_failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "email_verification_locked_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "account_role_grants" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "role" "AccountRole" NOT NULL,
    "scope_id" UUID,
    "assigned_by_account_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_role_grants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "account_role_grants_scope_check" CHECK (
        ("role" IN ('SHEEPFOLD_ADMIN', 'SHEEPFOLD_MANAGER', 'VETERINARIAN') AND "scope_id" IS NOT NULL)
        OR
        ("role" NOT IN ('SHEEPFOLD_ADMIN', 'SHEEPFOLD_MANAGER', 'VETERINARIAN') AND "scope_id" IS NULL)
    )
);

CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "account_id" UUID,
    "type" "SessionType" NOT NULL,
    "client" "SessionClient" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_activity_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "email_verifications" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "code_hash" CHAR(64) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "consumed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_verifications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "login_attempts" (
    "subject_hash" CHAR(64) NOT NULL,
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("subject_hash")
);

CREATE TABLE "public_posts" (
    "id" UUID NOT NULL,
    "author_account_id" UUID NOT NULL,
    "content" VARCHAR(2000) NOT NULL,
    "status" "PublicPostStatus" NOT NULL DEFAULT 'PENDING',
    "moderator_account_id" UUID,
    "moderated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "public_posts_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "animals" ADD COLUMN "owner_account_id" UUID;

CREATE UNIQUE INDEX "accounts_username_key" ON "accounts"("username");
CREATE UNIQUE INDEX "accounts_email_key" ON "accounts"("email");
CREATE INDEX "account_role_grants_role_scope_id_idx" ON "account_role_grants"("role", "scope_id");
CREATE UNIQUE INDEX "account_role_grants_global_key"
    ON "account_role_grants"("account_id", "role")
    WHERE "scope_id" IS NULL;
CREATE UNIQUE INDEX "account_role_grants_single_technical_admin_key"
    ON "account_role_grants"("role")
    WHERE "role" = 'ADMIN_TECHNICAL' AND "scope_id" IS NULL;
CREATE UNIQUE INDEX "account_role_grants_account_id_role_scope_id_key"
    ON "account_role_grants"("account_id", "role", "scope_id");
CREATE UNIQUE INDEX "auth_sessions_token_hash_key" ON "auth_sessions"("token_hash");
CREATE INDEX "auth_sessions_account_id_revoked_at_idx" ON "auth_sessions"("account_id", "revoked_at");
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");
CREATE INDEX "email_verifications_account_id_consumed_at_expires_at_idx"
    ON "email_verifications"("account_id", "consumed_at", "expires_at");
CREATE INDEX "public_posts_status_created_at_idx" ON "public_posts"("status", "created_at");
CREATE INDEX "animals_owner_account_id_idx" ON "animals"("owner_account_id");

ALTER TABLE "account_role_grants"
    ADD CONSTRAINT "account_role_grants_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account_role_grants"
    ADD CONSTRAINT "account_role_grants_assigned_by_account_id_fkey"
    FOREIGN KEY ("assigned_by_account_id") REFERENCES "accounts"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "auth_sessions"
    ADD CONSTRAINT "auth_sessions_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "email_verifications"
    ADD CONSTRAINT "email_verifications_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public_posts"
    ADD CONSTRAINT "public_posts_author_account_id_fkey"
    FOREIGN KEY ("author_account_id") REFERENCES "accounts"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public_posts"
    ADD CONSTRAINT "public_posts_moderator_account_id_fkey"
    FOREIGN KEY ("moderator_account_id") REFERENCES "accounts"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "animals"
    ADD CONSTRAINT "animals_owner_account_id_fkey"
    FOREIGN KEY ("owner_account_id") REFERENCES "accounts"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
