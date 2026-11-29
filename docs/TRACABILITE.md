# Traçabilité J1 — socle technique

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

## Fichiers de configuration racine

- `package.json` : workspaces npm et commandes qualité.
- `tsconfig.base.json` : options TypeScript communes.
- `eslint.config.mjs`, `.prettierrc.json` : lint et formatage.
- `jest.config.cjs` : exécution des tests TypeScript.
- `.github/workflows/ci.yml` : contrôles automatisés.
- `docker-compose.yml` : base locale PostgreSQL/PostGIS.
