CREATE TYPE "PermissionScope" AS ENUM ('GLOBAL', 'PERSONAL', 'SHEEPFOLD', 'SUBSCRIPTION', 'VETERINARY');
CREATE TYPE "PermissionProfileCode" AS ENUM (
    'ADMIN_TECHNICAL',
    'ADMIN_LEVEL_3',
    'ADMIN_LEVEL_2',
    'ADMIN_LEVEL_1',
    'SHEEPFOLD_ADMIN',
    'SHEEPFOLD_MANAGER',
    'VETERINARIAN',
    'USER_GENERIC'
);

CREATE TABLE "permission_modules" (
    "id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" VARCHAR(500),
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "permission_modules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "module_id" UUID NOT NULL,
    "code" VARCHAR(160) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" VARCHAR(500),
    "scope" "PermissionScope" NOT NULL DEFAULT 'GLOBAL',
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "permission_profiles" (
    "id" UUID NOT NULL,
    "code" "PermissionProfileCode" NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" VARCHAR(500),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "protected" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "permission_profiles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "permission_profile_grants" (
    "id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    CONSTRAINT "permission_profile_grants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "account_permission_profiles" (
    "id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "profile_id" UUID NOT NULL,
    "scope" "PermissionScope" NOT NULL DEFAULT 'GLOBAL',
    "scope_id" UUID,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "assigned_by_account_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "account_permission_profiles_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "permission_audits" (
    "id" UUID NOT NULL,
    "profile_code" VARCHAR(64) NOT NULL,
    "permission_code" VARCHAR(160),
    "action" VARCHAR(32) NOT NULL DEFAULT 'PERMISSION_UPDATE',
    "target_account_id" UUID,
    "scope" VARCHAR(32),
    "previous_value" BOOLEAN,
    "new_value" BOOLEAN,
    "previous_state" JSONB,
    "new_state" JSONB,
    "actor_account_id" UUID NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "confirmed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "permission_audits_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "permission_modules_code_key" ON "permission_modules"("code");
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");
CREATE INDEX "permissions_module_id_active_idx" ON "permissions"("module_id", "active");
CREATE UNIQUE INDEX "permission_profiles_code_key" ON "permission_profiles"("code");
CREATE UNIQUE INDEX "permission_profile_grants_profile_id_permission_id_key"
    ON "permission_profile_grants"("profile_id", "permission_id");
CREATE INDEX "permission_profile_grants_permission_id_idx"
    ON "permission_profile_grants"("permission_id");
CREATE UNIQUE INDEX "account_permission_profiles_account_id_profile_id_scope_scope_id_key"
    ON "account_permission_profiles"("account_id", "profile_id", "scope", "scope_id");
CREATE INDEX "account_permission_profiles_account_id_active_idx"
    ON "account_permission_profiles"("account_id", "active");
CREATE INDEX "account_permission_profiles_profile_id_active_idx"
    ON "account_permission_profiles"("profile_id", "active");
CREATE INDEX "permission_audits_profile_code_created_at_idx"
    ON "permission_audits"("profile_code", "created_at");
CREATE INDEX "permission_audits_permission_code_created_at_idx"
    ON "permission_audits"("permission_code", "created_at");

ALTER TABLE "permissions"
    ADD CONSTRAINT "permissions_module_id_fkey"
    FOREIGN KEY ("module_id") REFERENCES "permission_modules"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "permission_profile_grants"
    ADD CONSTRAINT "permission_profile_grants_profile_id_fkey"
    FOREIGN KEY ("profile_id") REFERENCES "permission_profiles"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "permission_profile_grants"
    ADD CONSTRAINT "permission_profile_grants_permission_id_fkey"
    FOREIGN KEY ("permission_id") REFERENCES "permissions"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account_permission_profiles"
    ADD CONSTRAINT "account_permission_profiles_account_id_fkey"
    FOREIGN KEY ("account_id") REFERENCES "accounts"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account_permission_profiles"
    ADD CONSTRAINT "account_permission_profiles_profile_id_fkey"
    FOREIGN KEY ("profile_id") REFERENCES "permission_profiles"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "account_permission_profiles"
    ADD CONSTRAINT "account_permission_profiles_assigned_by_account_id_fkey"
    FOREIGN KEY ("assigned_by_account_id") REFERENCES "accounts"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "permission_audits"
    ADD CONSTRAINT "permission_audits_actor_account_id_fkey"
    FOREIGN KEY ("actor_account_id") REFERENCES "accounts"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "permission_modules" ("id", "code", "name", "description") VALUES
('10000000-0000-4000-8000-000000000001', 'accounts', 'Comptes/utilisateurs', 'Gestion des comptes et utilisateurs'),
('10000000-0000-4000-8000-000000000002', 'sheepfolds', 'Bergeries', 'Gestion des bergeries'),
('10000000-0000-4000-8000-000000000003', 'animals', 'Moutons', 'Gestion des moutons'),
('10000000-0000-4000-8000-000000000004', 'louma', 'Louma', 'Marché Louma'),
('10000000-0000-4000-8000-000000000005', 'veterinarians', 'Vétérinaires', 'Accès vétérinaire'),
('10000000-0000-4000-8000-000000000006', 'alerts', 'Alertes', 'Configuration et réception des alertes'),
('10000000-0000-4000-8000-000000000007', 'feed', 'Fil', 'Fil public'),
('10000000-0000-4000-8000-000000000008', 'administration', 'Administration', 'Administration de l’application'),
('10000000-0000-4000-8000-000000000009', 'payments', 'Paiements', 'Tarifs et paiements'),
('10000000-0000-4000-8000-00000000000a', 'management', 'Module Gestion', 'Fonctionnalités de gestion'),
('10000000-0000-4000-8000-00000000000b', 'settings', 'Paramètres', 'Paramètres de l’application'),
('10000000-0000-4000-8000-00000000000c', 'audit', 'Audit', 'Consultation de l’audit');

INSERT INTO "permissions" ("id", "module_id", "code", "name", "scope") VALUES
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','accounts.manage','Gérer tous les comptes','GLOBAL'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','accounts.manage_levels_1_2','Gérer les niveaux 1 à 2','GLOBAL'),
('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','accounts.manage_designated','Gérer ses administrateurs désignés','GLOBAL'),
('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','accounts.manage_self','Modifier son propre profil','PERSONAL'),
('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000002','sheepfolds.manage','Gérer toutes les bergeries','GLOBAL'),
('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000002','sheepfolds.block','Bloquer une bergerie','GLOBAL'),
('20000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000002','sheepfolds.manage_owned','Gérer sa propre bergerie','SHEEPFOLD'),
('20000000-0000-4000-8000-000000000008','10000000-0000-4000-8000-000000000002','sheepfolds.view','Consulter les bergeries','GLOBAL'),
('20000000-0000-4000-8000-000000000009','10000000-0000-4000-8000-000000000002','sheepfolds.assign_managers','Désigner les gestionnaires','SHEEPFOLD'),
('20000000-0000-4000-8000-00000000000a','10000000-0000-4000-8000-000000000003','animals.manage','Gérer tous les moutons','GLOBAL'),
('20000000-0000-4000-8000-00000000000b','10000000-0000-4000-8000-000000000003','animals.manage_owned','Gérer les moutons de sa bergerie','SHEEPFOLD'),
('20000000-0000-4000-8000-00000000000c','10000000-0000-4000-8000-000000000003','animals.delete_owned','Supprimer les moutons de sa bergerie','SHEEPFOLD'),
('20000000-0000-4000-8000-00000000000d','10000000-0000-4000-8000-000000000003','animals.view','Consulter les moutons','GLOBAL'),
('20000000-0000-4000-8000-00000000000e','10000000-0000-4000-8000-000000000004','louma.manage','Vendre/transférer sur Louma','PERSONAL'),
('20000000-0000-4000-8000-00000000000f','10000000-0000-4000-8000-000000000004','louma.view','Consulter Louma','GLOBAL'),
('20000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000004','louma.view_seller_contact','Voir les coordonnées des vendeurs','GLOBAL'),
('20000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000005','veterinarians.manage','Accès complet à l’espace vétérinaire','VETERINARY'),
('20000000-0000-4000-8000-000000000012','10000000-0000-4000-8000-000000000005','veterinarians.view','Consulter les vétérinaires','SUBSCRIPTION'),
('20000000-0000-4000-8000-000000000013','10000000-0000-4000-8000-000000000006','alerts.configure','Configurer les zones/postes','GLOBAL'),
('20000000-0000-4000-8000-000000000014','10000000-0000-4000-8000-000000000006','alerts.receive_all','Recevoir toutes les alertes','GLOBAL'),
('20000000-0000-4000-8000-000000000015','10000000-0000-4000-8000-000000000006','alerts.receive_proximity','Recevoir les alertes de proximité','PERSONAL'),
('20000000-0000-4000-8000-000000000016','10000000-0000-4000-8000-000000000007','feed.manage','Gérer le fil','GLOBAL'),
('20000000-0000-4000-8000-000000000017','10000000-0000-4000-8000-000000000007','feed.view','Consulter le fil','GLOBAL'),
('20000000-0000-4000-8000-000000000018','10000000-0000-4000-8000-000000000008','administration.manage','Administration globale','GLOBAL'),
('20000000-0000-4000-8000-000000000019','10000000-0000-4000-8000-000000000008','administration.manage_sheepfold','Administration limitée à sa bergerie','SHEEPFOLD'),
('20000000-0000-4000-8000-00000000001a','10000000-0000-4000-8000-000000000009','payments.configure','Paramétrer tarifs/paiements','GLOBAL'),
('20000000-0000-4000-8000-00000000001b','10000000-0000-4000-8000-000000000009','payments.pay','Payer','PERSONAL'),
('20000000-0000-4000-8000-00000000001c','10000000-0000-4000-8000-00000000000a','management.access','Accès complet au module Gestion','GLOBAL'),
('20000000-0000-4000-8000-00000000001d','10000000-0000-4000-8000-00000000000b','settings.manage','Gérer les paramètres','GLOBAL'),
('20000000-0000-4000-8000-00000000001e','10000000-0000-4000-8000-00000000000c','audit.view','Consulter l’audit','GLOBAL'),
('20000000-0000-4000-8000-00000000001f','10000000-0000-4000-8000-00000000000c','audit.manage','Gérer l’audit','GLOBAL');

INSERT INTO "permissions" ("id", "module_id", "code", "name", "description", "scope") VALUES
('20000000-0000-4000-8000-000000000020','10000000-0000-4000-8000-000000000003','ANIMAL_VIEW','Voir les moutons','Consulter les moutons selon le périmètre applicable','GLOBAL'),
('20000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000003','ANIMAL_CREATE','Créer des moutons','Créer des moutons dans le périmètre applicable','SHEEPFOLD'),
('20000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000003','ANIMAL_UPDATE','Modifier des moutons','Modifier des moutons dans le périmètre applicable','SHEEPFOLD'),
('20000000-0000-4000-8000-000000000023','10000000-0000-4000-8000-000000000003','ANIMAL_DELETE','Supprimer des moutons','Supprimer des moutons explicitement autorisés','SHEEPFOLD'),
('20000000-0000-4000-8000-000000000024','10000000-0000-4000-8000-000000000003','ANIMAL_TRANSFER','Transférer des moutons','Transférer des moutons selon Louma et le périmètre','PERSONAL'),
('20000000-0000-4000-8000-000000000025','10000000-0000-4000-8000-000000000003','ANIMAL_PHOTO_VIEW','Voir les photos','Voir les photos selon le périmètre applicable','GLOBAL'),
('20000000-0000-4000-8000-000000000026','10000000-0000-4000-8000-000000000003','ANIMAL_PHOTO_CREATE','Ajouter des photos','Ajouter des photos dans le périmètre applicable','SHEEPFOLD'),
('20000000-0000-4000-8000-000000000027','10000000-0000-4000-8000-000000000003','ANIMAL_PHOTO_REPLACE','Remplacer des photos','Remplacer des photos dans le périmètre applicable','SHEEPFOLD'),
('20000000-0000-4000-8000-000000000028','10000000-0000-4000-8000-000000000003','ANIMAL_PHOTO_DELETE','Supprimer des photos','Supprimer explicitement des photos','SHEEPFOLD'),
('20000000-0000-4000-8000-000000000029','10000000-0000-4000-8000-000000000002','SHEEPFOLD_VIEW','Voir les bergeries','Consulter les bergeries selon le périmètre applicable','GLOBAL'),
('20000000-0000-4000-8000-00000000002a','10000000-0000-4000-8000-000000000002','SHEEPFOLD_CREATE','Créer une bergerie','Créer une fiche de bergerie soumise à modération','PERSONAL'),
('20000000-0000-4000-8000-00000000002b','10000000-0000-4000-8000-000000000002','SHEEPFOLD_UPDATE','Modifier une bergerie','Modifier une bergerie dans le périmètre applicable','SHEEPFOLD'),
('20000000-0000-4000-8000-00000000002c','10000000-0000-4000-8000-000000000002','SHEEPFOLD_DELETE','Supprimer une bergerie','Suppression explicitement autorisée','GLOBAL'),
('20000000-0000-4000-8000-00000000002d','10000000-0000-4000-8000-000000000002','SHEEPFOLD_MEMBER_MANAGE','Gérer les membres','Désigner ou révoquer les membres d’une bergerie','SHEEPFOLD'),
('20000000-0000-4000-8000-00000000002e','10000000-0000-4000-8000-000000000002','SHEEPFOLD_MODERATE','Modérer les bergeries','Approuver ou rejeter les fiches et brouillons','GLOBAL');

INSERT INTO "permission_profiles" ("id", "code", "name", "description") VALUES
('30000000-0000-4000-8000-000000000001','ADMIN_TECHNICAL','Administrateur technique','Accès technique complet'),
('30000000-0000-4000-8000-000000000002','ADMIN_LEVEL_3','Administrateur Niveau 3','Administration globale désignée'),
('30000000-0000-4000-8000-000000000003','ADMIN_LEVEL_2','Administrateur Niveau 2','Administration globale limitée'),
('30000000-0000-4000-8000-000000000004','ADMIN_LEVEL_1','Administrateur Niveau 1','Administration opérationnelle'),
('30000000-0000-4000-8000-000000000005','SHEEPFOLD_ADMIN','Administrateur de bergerie','Administration de sa bergerie'),
('30000000-0000-4000-8000-000000000006','SHEEPFOLD_MANAGER','Gestionnaire de bergerie','Gestion de sa bergerie'),
('30000000-0000-4000-8000-000000000007','VETERINARIAN','Vétérinaire','Accès vétérinaire'),
('30000000-0000-4000-8000-000000000008','USER_GENERIC','Utilisateur générique','Accès générique');

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
CROSS JOIN "permissions" permission
WHERE profile.code = 'ADMIN_TECHNICAL';

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON (
    permission.code IN (
        'accounts.manage_levels_1_2','accounts.manage_designated','accounts.manage_self',
        'sheepfolds.manage','sheepfolds.block','animals.manage','louma.manage','louma.view','louma.view_seller_contact',
        'veterinarians.manage','veterinarians.view','alerts.configure','alerts.receive_all',
        'feed.manage','feed.view','administration.manage','payments.configure','management.access','settings.manage','audit.view'
    )
)
WHERE profile.code = 'ADMIN_LEVEL_3';

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'accounts.manage_levels_1_2','accounts.manage_self','sheepfolds.block','animals.manage','louma.manage','louma.view','louma.view_seller_contact',
    'veterinarians.manage','veterinarians.view','alerts.configure','alerts.receive_all','feed.manage','feed.view',
    'administration.manage','payments.configure','management.access','settings.manage','audit.view'
)
WHERE profile.code = 'ADMIN_LEVEL_2';

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'accounts.manage_levels_1_2','accounts.manage_self','sheepfolds.manage','sheepfolds.block','animals.manage',
    'louma.manage','louma.view','louma.view_seller_contact','veterinarians.manage','veterinarians.view',
    'alerts.configure','alerts.receive_all','feed.manage','feed.view','administration.manage','payments.configure',
    'management.access','settings.manage','audit.view'
)
WHERE profile.code = 'ADMIN_LEVEL_1';

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'accounts.manage_self','sheepfolds.manage_owned','sheepfolds.view','sheepfolds.assign_managers',
    'animals.manage_owned','animals.view','louma.manage','louma.view','louma.view_seller_contact',
    'veterinarians.view','alerts.receive_proximity','feed.view','administration.manage_sheepfold',
    'payments.pay','management.access'
)
WHERE profile.code = 'SHEEPFOLD_ADMIN';

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'accounts.manage_self','sheepfolds.view','animals.manage_owned','animals.view','louma.manage','louma.view','louma.view_seller_contact',
    'veterinarians.view','alerts.receive_proximity','feed.view','management.access'
)
WHERE profile.code = 'SHEEPFOLD_MANAGER';

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'accounts.manage_self','sheepfolds.view','animals.view','louma.view','louma.view_seller_contact',
    'veterinarians.manage','alerts.receive_proximity','feed.view'
)
WHERE profile.code = 'VETERINARIAN';

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'accounts.manage_self','sheepfolds.view','animals.view','louma.view','louma.view_seller_contact',
    'veterinarians.view','alerts.receive_proximity','feed.view'
)
WHERE profile.code = 'USER_GENERIC';

INSERT INTO "account_permission_profiles"
    ("id", "account_id", "profile_id", "scope", "scope_id", "active", "assigned_by_account_id")
SELECT gen_random_uuid(), role_grant.account_id, profile.id,
       CASE
           WHEN role_grant.role = 'VETERINARIAN' THEN 'VETERINARY'::"PermissionScope"
           WHEN role_grant.role IN ('SHEEPFOLD_ADMIN','SHEEPFOLD_MANAGER') THEN 'SHEEPFOLD'::"PermissionScope"
           ELSE 'GLOBAL'::"PermissionScope"
       END,
       CASE
           WHEN role_grant.role IN ('SHEEPFOLD_ADMIN','SHEEPFOLD_MANAGER') THEN role_grant.scope_id
           ELSE NULL
       END,
       true,
       role_grant.assigned_by_account_id
FROM "account_role_grants" role_grant
JOIN "permission_profiles" profile
  ON profile.code::text =
     CASE role_grant.role
         WHEN 'ADMIN_TECHNICAL' THEN 'ADMIN_TECHNICAL'
         WHEN 'ADMIN_LEVEL_3' THEN 'ADMIN_LEVEL_3'
         WHEN 'ADMIN_LEVEL_2' THEN 'ADMIN_LEVEL_2'
         WHEN 'ADMIN_LEVEL_1' THEN 'ADMIN_LEVEL_1'
         WHEN 'SHEEPFOLD_ADMIN' THEN 'SHEEPFOLD_ADMIN'
         WHEN 'SHEEPFOLD_MANAGER' THEN 'SHEEPFOLD_MANAGER'
         WHEN 'VETERINARIAN' THEN 'VETERINARIAN'
         ELSE 'USER_GENERIC'
     END;

INSERT INTO "account_permission_profiles"
    ("id", "account_id", "profile_id", "scope", "active")
SELECT gen_random_uuid(), account.id, profile.id, 'GLOBAL', true
FROM "accounts" account
JOIN "permission_profiles" profile ON profile.code = 'USER_GENERIC'
WHERE NOT EXISTS (
    SELECT 1 FROM "account_permission_profiles" assigned
    WHERE assigned.account_id = account.id
);

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'ANIMAL_VIEW','ANIMAL_CREATE','ANIMAL_UPDATE','ANIMAL_DELETE','ANIMAL_TRANSFER',
    'ANIMAL_PHOTO_VIEW','ANIMAL_PHOTO_CREATE','ANIMAL_PHOTO_REPLACE','ANIMAL_PHOTO_DELETE',
    'SHEEPFOLD_VIEW','SHEEPFOLD_CREATE','SHEEPFOLD_UPDATE','SHEEPFOLD_DELETE',
    'SHEEPFOLD_MEMBER_MANAGE','SHEEPFOLD_MODERATE'
)
WHERE profile.code IN ('ADMIN_LEVEL_3','ADMIN_LEVEL_2','ADMIN_LEVEL_1')
AND NOT EXISTS (
    SELECT 1 FROM "permission_profile_grants" existing
    WHERE existing.profile_id = profile.id
      AND existing.permission_id = permission.id
);

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'ANIMAL_VIEW','ANIMAL_CREATE','ANIMAL_UPDATE','ANIMAL_TRANSFER',
    'ANIMAL_PHOTO_VIEW','ANIMAL_PHOTO_CREATE','ANIMAL_PHOTO_REPLACE',
    'SHEEPFOLD_VIEW','SHEEPFOLD_UPDATE','SHEEPFOLD_MEMBER_MANAGE'
)
WHERE profile.code = 'SHEEPFOLD_ADMIN'
AND NOT EXISTS (
    SELECT 1 FROM "permission_profile_grants" existing
    WHERE existing.profile_id = profile.id
      AND existing.permission_id = permission.id
);

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'ANIMAL_VIEW','ANIMAL_CREATE','ANIMAL_UPDATE','ANIMAL_TRANSFER',
    'ANIMAL_PHOTO_VIEW','ANIMAL_PHOTO_CREATE','ANIMAL_PHOTO_REPLACE',
    'SHEEPFOLD_VIEW'
)
WHERE profile.code = 'SHEEPFOLD_MANAGER'
AND NOT EXISTS (
    SELECT 1 FROM "permission_profile_grants" existing
    WHERE existing.profile_id = profile.id
      AND existing.permission_id = permission.id
);

INSERT INTO "permission_profile_grants" ("id", "profile_id", "permission_id")
SELECT gen_random_uuid(), profile.id, permission.id
FROM "permission_profiles" profile
JOIN "permissions" permission ON permission.code IN (
    'ANIMAL_VIEW','ANIMAL_PHOTO_VIEW','SHEEPFOLD_VIEW'
)
WHERE profile.code IN ('VETERINARIAN','USER_GENERIC')
AND NOT EXISTS (
    SELECT 1 FROM "permission_profile_grants" existing
    WHERE existing.profile_id = profile.id
      AND existing.permission_id = permission.id
);
