# Decisions techniques — J1

Ce document justifie les choix et les changements réalisés pour le socle J1. Le dépôt ne contenait auparavant qu'un README minimal; le contenu de celui-ci a été remplacé par la documentation d'accueil du monorepo.

## Structure et outillage

- **Monorepo npm workspaces** (`apps/*`, `packages/*`) : utilise npm, déjà disponible avec Node.js, sans ajouter un orchestrateur ou une dépendance de monorepo non nécessaire au socle.
- **TypeScript strict** : configuration partagée à la racine et configurations spécifiques aux outils qui en ont besoin; les applications restent indépendamment compilables.
- **ESLint 9, Prettier, Jest et GitHub Actions** : établissent les contrôles demandés et un workflow CI sur push et pull request. Jest cible ici les tests unitaires TypeScript de l'API.
- **Node.js 24 / npm** : version de runtime retenue pour le développement local et la CI.

## Applications et données

- **API NestJS** : application REST minimale, port 3001 par défaut, préfixe REST `api`, endpoint de santé `GET /health` et Swagger UI sur `/api/docs`. `class-validator` et `class-transformer` sont inclus pour rendre fonctionnel le `ValidationPipe` global.
- **Prisma 6** : schéma PostgreSQL et génération de client isolés dans `apps/api`. La migration initiale active PostGIS; les modèles métier et types géospatiaux ne sont pas définis avant leur besoin fonctionnel.
- **PostgreSQL 16 avec image PostGIS 3.4** : versionnée dans Docker Compose pour fournir une base reproductible localement. Le mot de passe est exigé via variable d'environnement et n'est pas stocké dans le dépôt.
- **Application mobile Expo/React Native** : écran d'accueil statique minimal, sans navigation, appels réseau ou flux métier J2.
- **Administration Next.js et Tailwind CSS 4** : page d'accueil statique et style de base uniquement. Tailwind 4 est utilisé avec son plugin PostCSS dédié.
- **Package `@ladoumtek/shared`** : point de départ typé pour les contrats et constantes partagés; aucun contrat métier prématuré.

## Portée

- Les documents README, changelog, traçabilité et rapport J1 rendent explicites le démarrage, les fichiers livrés, les décisions et les validations.
- Aucune branche n'a été créée ni poussée. Aucun secret ou fichier `.env` n'est inclus.
- Aucune fonctionnalité J2 n'est implémentée.

## Justification des fichiers

- `package.json`, `package-lock.json` : workspaces npm, commandes racine, dépendances et résolution verrouillée.
- `tsconfig.base.json` : options TypeScript communes aux packages.
- `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `jest.config.cjs` : configuration explicite des outils demandés et exclusion des sorties générées.
- `.gitignore` : exclusion des dépendances, sorties de build, fichier `next-env.d.ts` généré, fichiers locaux d'environnement et caches.
- `.github/workflows/ci.yml` : rejoue les contrôles du socle sur les push et pull requests.
- `docker-compose.yml` : service de base de données PostGIS, persistance, port local et healthcheck; le mot de passe vient de l'environnement.
- `apps/api/package.json`, `apps/api/nest-cli.json`, `apps/api/tsconfig.json` : dépendances (dont celles requises par `ValidationPipe`) et commandes de compilation/API NestJS.
- `apps/api/src/main.ts`, `apps/api/src/app.module.ts` : bootstrap REST, Swagger, validation et module API minimal.
- `apps/api/src/health.controller.ts`, `apps/api/src/health.controller.spec.ts` : route de santé documentée et test unitaire correspondant.
- `apps/api/prisma/schema.prisma` : configuration Prisma/PostgreSQL de départ.
- `apps/api/prisma/migrations/migration_lock.toml`, `apps/api/prisma/migrations/20261128000000_enable_postgis/migration.sql` : verrou du provider PostgreSQL et activation explicite de l'extension.
- `apps/mobile/package.json`, `apps/mobile/app.json`, `apps/mobile/tsconfig.json`, `apps/mobile/App.tsx` : projet Expo minimal, configuration SDK, vérification TypeScript et écran d'accueil.
- `apps/admin/package.json`, `apps/admin/next.config.ts`, `apps/admin/postcss.config.mjs`, `apps/admin/tsconfig.json` : dépendances et configuration Next.js/Tailwind.
- `apps/admin/src/app/globals.css`, `apps/admin/src/app/layout.tsx`, `apps/admin/src/app/page.tsx` : style global, layout/metadata et page d'administration minimale.
- `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts` : package partagé et premier contrat/constante sans règles métier.
- `README.md` : instructions d'installation, configuration DB et démarrage local.
- `CHANGELOG.md` : version et contenu livrés au socle J1.
- `docs/TRACABILITE.md` : correspondance entre exigences et fichiers livrés.
- `docs/RAPPORT_J1.md` : périmètre, commandes réellement lancées, résultats et limites des validations.
