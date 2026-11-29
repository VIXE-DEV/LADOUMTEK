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

## Fichiers de configuration racine

- `package.json` : workspaces npm et commandes qualité.
- `tsconfig.base.json` : options TypeScript communes.
- `eslint.config.mjs`, `.prettierrc.json` : lint et formatage.
- `jest.config.cjs` : exécution des tests TypeScript.
- `.github/workflows/ci.yml` : contrôles automatisés.
- `docker-compose.yml` : base locale PostgreSQL/PostGIS.
