# Traçabilité J1 — socle technique

Les tableaux J1/J2 ci-dessous sont historiques. L'état actuel des exigences J3
est détaillé dans la section suivante.

| Exigence J1                               | Fichiers principaux                                                | État                                |
| ----------------------------------------- | ------------------------------------------------------------------ | ----------------------------------- |
| Monorepo TypeScript                       | `package.json`, `tsconfig.base.json`                               | Livré                               |
| API NestJS, REST, OpenAPI/Swagger, Prisma | `apps/api/package.json`, `apps/api/src/`, `apps/api/prisma/`       | Livré                               |
| Route de santé                            | `apps/api/src/health.controller.ts` (`GET /health`)                | Livré                               |
| Mobile React Native + Expo                | `apps/mobile/`                                                     | Écran minimal livré                 |
| Admin Next.js + Tailwind CSS              | `apps/admin/`                                                      | Page minimale livrée                |
| Package shared                            | `packages/shared/`                                                 | Contrat de santé et constante       |
| Documentation                             | `README.md`, `DECISIONS.md`, `CHANGELOG.md`, `docs/`               | Livré                               |
| PostgreSQL + PostGIS                      | `docker-compose.yml`, `apps/api/prisma/migrations/`                | Image PostGIS et migration          |
| Docker Compose                            | `docker-compose.yml`                                               | Service base avec healthcheck       |
| ESLint, Prettier, Jest                    | `eslint.config.mjs`, `.prettierrc.json`, `jest.config.cjs`         | Configurés                          |
| GitHub Actions                            | `.github/workflows/ci.yml`                                         | Validation sur push et pull request |
| Rapport détaillé des tests J1             | `docs/RAPPORT_J1.md`                                               | Résultats réels consignés           |
| Pas de secret dans le dépôt               | Compose exige `POSTGRES_PASSWORD` par environnement; `.env` ignoré | Respecté                            |
| Pas de J2 / branche                       | Portée limitée au socle; aucune opération de branche               | Respecté                            |

## Traçabilité J2 — registre des animaux

| Exigence J2                           | Fichiers principaux                                                                          | État                           |
| ------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------ |
| Fiche animal persistée                | `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261129120000_create_animals/` | Livré                          |
| Contrat TypeScript partagé            | `packages/shared/src/index.ts`                                                               | Livré                          |
| Liste et détail API                   | `apps/api/src/animals/animals.controller.ts`, `apps/api/src/animals/animals.service.ts`      | Livré                          |
| Création et mise à jour API           | `apps/api/src/animals/dto/`, `apps/api/src/animals/animals.service.ts`                       | Livré                          |
| Validation de boucle unique et champs | `apps/api/src/animals/dto/`, `apps/api/src/animals/animals.service.ts`                       | Livré                          |
| Interface admin liste/création/modif. | `apps/admin/src/app/animals/page.tsx`                                                        | Livré                          |
| Pas de suppression ni de flux J3      | Endpoints animaux et interface admin                                                         | Respecté                       |
| Tests et résultats J2                 | `apps/api/src/animals/animals.service.spec.ts`, `docs/RAPPORT_J2.md`                         | Tests réussis; DB non démarrée |

## Traçabilité J2 corrigé — comptes et habilitations

| Exigence                                             | Fichiers principaux                                                                                                                                                       | État                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Inscription avec tous les champs de la spécification | `apps/api/src/auth/dto/register-account.dto.ts`, `apps/api/src/auth/auth.service.ts`, `packages/shared/src/index.ts`                                                      | Livré; situation professionnelle et adresse en texte libre             |
| Username unique et PIN numérique à six chiffres      | `apps/api/src/auth/`, `apps/api/prisma/schema.prisma`                                                                                                                     | Livré; scrypt avec sel et pepper; limite anti-bruteforce               |
| Vérification email à l'inscription                   | `apps/api/src/auth/email.service.ts`, `apps/api/src/auth/auth.service.ts`                                                                                                 | Livré; code temporaire, SMTP à configurer                              |
| Sessions générique, abonnée, administrateur          | `apps/api/src/auth/auth.service.ts`, `apps/api/prisma/schema.prisma`                                                                                                      | Livré; sessions abonnée refusées sans rôle scoped                      |
| Rôles administrateur technique et niveaux 1 à 3      | `apps/api/src/auth/admin-accounts.controller.ts`, `apps/admin/src/app/accounts/page.tsx`                                                                                  | Livré; l'administrateur technique gère les comptes/rôles               |
| Rôles bergerie et vétérinaire                        | `apps/api/prisma/schema.prisma`                                                                                                                                           | Enum/grants prêts; attribution scoped reportée à J3                    |
| Autorisation API                                     | `apps/api/src/auth/session.guard.ts`, `apps/api/src/auth/roles.guard.ts`, `apps/api/src/animals/animals.controller.ts`, `apps/api/src/feed/feed.controller.ts`            | Livré; écriture animale/modération réservées aux sessions admin        |
| Inactivité web de 10 minutes                         | `apps/api/src/auth/auth.service.ts`, `apps/admin/src/components/session-provider.tsx`                                                                                     | Livré; vérification serveur et déconnexion UI                          |
| Stockage sécurisé et verrou local mobile             | `apps/mobile/App.tsx`, `apps/mobile/app.json`, `apps/mobile/package.json`                                                                                                 | Livré; verrou local 10 min, expiration serveur 24 h                    |
| Propriétaire des animaux J2                          | `apps/api/prisma/migrations/20261130120000_accounts_sessions_authorization/migration.sql`, `apps/api/src/auth/auth.service.ts`, `apps/api/src/scripts/provision-admin.ts` | Colonne nullable migrée; backfill lors du provisionnement initial      |
| Partage public avec modération                       | `apps/api/src/feed/`, `apps/admin/src/app/feed/page.tsx`, `apps/mobile/App.tsx`                                                                                           | Livré; texte seulement et publication différée                         |
| Tests et rapport de complétion                       | `apps/api/src/auth/*.spec.ts`, `apps/api/src/feed/feed.service.spec.ts`, `docs/RAPPORT_J2_COMPLETION.md`                                                                  | Tests unitaires, HTTP et PostgreSQL dédiés                             |
| Pas de J3                                            | Schéma/API/écrans J2                                                                                                                                                      | Pas de bergerie, généalogie, album/photo, santé, reproduction ou vente |

## Traçabilité J3 — bergeries, autorisations et album

| Exigence J3                                                                | Fichiers principaux                                                                                                                                                                            | État                                                                                                                                                       |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Matrice des rôles et contrôle des routes de lecture/écriture               | `apps/api/src/animals/animals.controller.ts`, `apps/api/src/animals/animals.service.ts`, `apps/api/src/sheepfolds/sheepfolds.controller.ts`, `apps/api/src/sheepfolds/sheepfolds.service.ts`   | Livré côté API; session active requise, rôles scoped, propriété et statut vérifiés; aucun accès métier au rôle technique                                   |
| Isolation des ressources et fiches approuvées/en attente/rejetées          | `apps/api/src/animals/animals.service.ts`, `apps/api/src/sheepfolds/sheepfolds.service.ts`, `apps/api/src/auth/auth.integration.spec.ts`, `apps/api/src/sheepfolds/sheepfolds.service.spec.ts` | Livré et testé côté API; ressources hors portée masquées en 404                                                                                            |
| Transfert autorisé, atomique et audité                                     | `apps/api/src/animals/animals.controller.ts`, `apps/api/src/animals/animals.service.ts`, `apps/api/src/auth/auth.integration.spec.ts`                                                          | Livré; route dédiée, transaction sérialisable, historique et audit; tests refus session absente/révoquée, rôle et bergerie incorrects, ressource manquante |
| Propriétaire de bergerie, rôles scoped, révocation, doublons et modération | `apps/api/src/sheepfolds/`, `apps/api/prisma/schema.prisma`, `apps/api/src/sheepfolds/sheepfolds.service.spec.ts`                                                                              | Livré côté API; créations et changements soumis à modération, doublons avertis; attribution/révocation auditée                                             |
| Généalogie                                                                 | `apps/api/src/animals/animals.service.ts`, `apps/api/src/animals/animals.service.spec.ts`                                                                                                      | Livré côté API; maximum trois générations d'ancêtres, sexe, chronologie et cycles testés                                                                   |
| Photos, stockage et conservation après remplacement                        | `apps/api/src/animals/animals.controller.ts`, `apps/api/src/animals/animals.service.ts`, `apps/api/src/animals/dto/animal-photo.dto.ts`, migrations J3 et tests animaux                        | Livré côté API; plafond 12 actives, tri fixe, import et remplacement; archives conservées et accessibles aux administrateurs métier                        |
| Écrans d'administration J3                                                 | `apps/admin/src/app/animals/animal-workflows.tsx`, `apps/admin/src/app/sheepfolds/`                                                                                                            | Livré pour album, pedigree, transferts, brouillons/modération et rôles scoped; tests UI JSDOM des parcours, états, erreurs et rôles sans accès             |
| Extension mobile J3                                                        | `apps/mobile/`                                                                                                                                                                                 | Absente et hors périmètre confirmé; non commencée                                                                                                          |
| Configuration dynamique des profils administrateur                         | `apps/admin/src/app/accounts/page.tsx`, `apps/api/src/auth/`                                                                                                                                   | Partiel et dans le périmètre validé (décisions 17–18); attribution des niveaux existante, configuration dynamique non implémentée                          |
| Migration J2 vers J3 et conservation de données                            | `scripts/test-j3-postgres.sh`, `scripts/j3-sanitized-j2-fixture.sql`, `apps/api/src/j3.postgres.integration.spec.ts`, migrations                                                               | Fixture synthétique J2 testée; précontrôle représentatif bloqué: aucun dump/photo assaini trouvé; étapes représentatives non lancées                       |
| Plan de retour arrière                                                     | `docs/RAPPORT_J3.md`                                                                                                                                                                           | Documenté; aucun script inverse, retour J2 par restauration complète pré-J3 de la base et des fichiers                                                     |
| Rapport des validations                                                    | `docs/RAPPORT_J3.md`                                                                                                                                                                           | Livré; commandes réellement exécutées, preuves, limites, états partiels et procédure de reprise consignés                                                  |

## Traçabilité J3.1 — habilitations dynamiques

| Exigence J3.1                    | Fichiers principaux                                                                                                                                                                                       | État                                                                                        |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Catalogue central atomique       | `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261201150000_dynamic_permissions_j31/migration.sql`, `apps/api/src/auth/permission.service.ts`                                             | Livré: modules, permissions, profils, attributions et périmètres persistés                  |
| Garde central de permissions     | `apps/api/src/auth/permissions.guard.ts`, `apps/api/src/auth/require-permission.decorator.ts`, `apps/api/src/auth/permission.service.ts`                                                                  | Livré côté API pour les contrôleurs animaux, bergeries, fil et administration               |
| Matrice dynamique                | `apps/admin/src/app/permissions/page.tsx`, `apps/api/src/auth/permissions.controller.ts`                                                                                                                  | Livré avec filtres, cases, confirmation, motif et historique                                |
| Attribution/révocation dynamique | `apps/admin/src/app/accounts/page.tsx`, `apps/api/src/auth/permissions.controller.ts`, `apps/api/src/auth/dto/assign-permission-profile.dto.ts`, `apps/api/src/auth/dto/revoke-permission-profile.dto.ts` | Livré côté API avec périmètre et audit; interface expose l’attribution sans s’y limiter     |
| Hiérarchie et autosurélévation   | `apps/api/src/auth/permission.service.ts`, `apps/api/src/auth/permission.service.spec.ts`                                                                                                                 | Livré dans le noyau testé; les anciens contrôleurs doivent encore être migrés vers ce noyau |
| Audit des modifications          | `apps/api/prisma/schema.prisma`, migration J3.1                                                                                                                                                           | Livré pour la matrice et les attributions/révocations; format étendu                        |
| Nouvelle permission déclarative  | `PermissionService.registerCatalogModule()`                                                                                                                                                               | Livré comme mécanisme; une nouvelle permission reste non attribuée                          |
| PostgreSQL J3.1                  | migration J3.1 et script J3 existant                                                                                                                                                                      | Vérifié synthétiquement; reproduction représentative en base réelle encore requise          |

### Harmonisation J3.1 — moutons et bergeries

- `ANIMAL_VIEW`, `ANIMAL_CREATE`, `ANIMAL_UPDATE`, `ANIMAL_DELETE`,
  `ANIMAL_TRANSFER`, `ANIMAL_PHOTO_VIEW`, `ANIMAL_PHOTO_CREATE`,
  `ANIMAL_PHOTO_REPLACE` et `ANIMAL_PHOTO_DELETE` sont cataloguées.
- `SHEEPFOLD_VIEW`, `SHEEPFOLD_CREATE`, `SHEEPFOLD_UPDATE`,
  `SHEEPFOLD_DELETE`, `SHEEPFOLD_MEMBER_MANAGE` et
  `SHEEPFOLD_MODERATE` sont cataloguées.
- Les services animaux/bergeries demandent ces permissions au service central;
  propriété, statut, upload et filiation restent des conditions métier.
- Aucun endpoint de suppression mouton/bergerie/photo n’est actuellement
  exposé. Les permissions DELETE sont donc cataloguées mais non appliquées
  à un endpoint jusqu’à validation fonctionnelle.

Contrôleurs présents mais encore hérités:

- Contrôleurs métier Louma, paiements, alertes, vétérinaires, module Gestion, paramètres et audit: aucun contrôleur métier dédié n’existe dans `apps/api/src` actuellement.
- Les services animaux/bergeries utilisent encore en partie les anciens rôles J3; ils ne doivent pas être déclarés complètement migrés jusqu’à remplacement intégral de ces règles internes par `PermissionService`.

## Fichiers de configuration racine

- `package.json` : workspaces npm et commandes qualité.
- `tsconfig.base.json` : options TypeScript communes.
- `eslint.config.mjs`, `.prettierrc.json` : lint et formatage.
- `jest.config.cjs` : exécution des tests TypeScript.
- `.github/workflows/ci.yml` : contrôles automatisés.
- `docker-compose.yml` : base locale PostgreSQL/PostGIS.
