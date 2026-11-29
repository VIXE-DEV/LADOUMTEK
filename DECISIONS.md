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

## Décisions J2 — registre des animaux

- **Portée fonctionnelle** : J2 fournit un registre minimal des animaux, accessible depuis l'administration et l'API. L'application mobile reste hors périmètre; aucun flux de santé, reproduction, vente, authentification ou suppression n'est ajouté.
- **Modèle `Animal`** : identifiant UUID généré, numéro de boucle obligatoire et unique (1 à 64 caractères), nom facultatif (120 caractères maximum), sexe `FEMALE`/`MALE`, date de naissance facultative au format date, et horodatages de création/modification. Le nom vide est normalisé en `null`; la boucle est débarrassée des espaces périphériques.
- **Persistance** : table PostgreSQL `animals`, enum `AnimalSex` et migration additive; aucun enregistrement n'est inséré ou supprimé par la migration. Les champs DB utilisent `snake_case` et la table un nom pluriel.
- **API** : `GET /api/animals`, `GET /api/animals/:id`, `POST /api/animals` et `PATCH /api/animals/:id`. La liste est triée par numéro de boucle. Une boucle déjà utilisée donne HTTP 409, une cible inexistante HTTP 404, un UUID mal formé ou une entrée invalide HTTP 400; une mise à jour sans champ est refusée. Aucun endpoint de suppression n'est fourni afin de préserver les fiches.
- **Contrat partagé** : types de requête et réponse exportés depuis `@ladoumtek/shared` et utilisés par l'API et l'administration. L'entrée TypeScript du package pointe vers `src/index.ts` pour que les vérifications des workspaces ne dépendent pas de la présence préalable de `dist`; l'entrée runtime reste `dist/index.js`.
- **Administration** : écran `/animals` pour consulter, créer et modifier les fiches, avec états de chargement, liste vide et erreur. L'URL API du navigateur est configurable par `NEXT_PUBLIC_API_URL` (défaut `http://localhost:3001`). L'API n'autorise par défaut que l'origine d'administration locale `http://localhost:3000`, remplaçable avec `ADMIN_ORIGIN`.
- **Validation** : tests ciblés de validation DTO, sérialisation des dates, normalisation, erreurs not-found/conflict et mises à jour vides; la vérification d'intégration avec PostgreSQL dépend de la disponibilité du service local.

## Sécurité des dépendances J2

- **Analyse et méthode** : l'audit initial comptait 18 vulnérabilités de production. Les manifests, le lockfile et `npm ls` ont confirmé les chemins; aucun `npm audit fix --force` n'a été exécuté. Les upgrades majeurs Prisma, Expo et Next ont été examinés puis appliqués séparément après confirmation.
- **Prisma 7.10.1 appliqué** : mise à jour conjointe de `prisma` et `@prisma/client`, configuration déplacée vers `prisma.config.ts`, générateur/client et imports adaptés, avec `@prisma/adapter-pg`. L'override limité à `@prisma/config` force `effect` 3.22.1, version corrigée. Génération, typecheck, lint, tests, build API et `prisma validate` avec URL temporaire passent.
- **Expo SDK 58.1.0 appliqué** : montée progressive des SDK, dépendances alignées avec `expo install --fix`, React Native 0.88.1, React 19.3.0 et `@types/react` 19.3.0. Metro 0.87.1 n'installe plus `image-size`; PostCSS sous Expo est 8.5.34. React et React DOM 19.3.0 sont partagés à la racine pour éviter le doublon détecté par Expo Doctor. `expo install --check`, Expo Doctor (20/20), typecheck et export Android passent.
- **Next.js 16.4.6 appliqué** : `@next/eslint-plugin-next` aligné en 16.4.6; React et React DOM sont alignés à 19.3.0. La mise à jour des valeurs par défaut de Next a réglé `jsx` à `react-jsx` et ajouté `.next/dev/types/**/*.ts` à `apps/admin/tsconfig.json`. Le build Turbopack produit les routes `/` et `/animals`; lint, typecheck et tests passent. PostCSS sous Next est 8.5.23.
- **Minimatch corrigé avec exception ciblée** : l'audit initial après Expo 58 montrait `expo@58.1.0` → `@expo/fingerprint@0.22.0` → `minimatch@10.2.6`, affecté par GHSA-g3hv-75wg-m249. `@expo/fingerprint` déclare `minimatch ^10.2.6`, alors que la correction minimale est 11.0.1. Après plan et confirmation distincts, un override limité à `@expo/fingerprint` installe Minimatch 11.0.1; Expo reste en SDK 58. Le test isolé CommonJS `Minimatch`/`.match`, Expo Doctor (20/20), `expo install --check`, typecheck et export Android passent, et `npm audit --omit=dev` ne relève plus de vulnérabilité. Cet override sort de la plage semver publiée par fingerprint; il devra être réévalué lors de la prochaine mise à jour amont. Le downgrade proposé par npm vers Expo 52.0.49 a été rejeté car régressif.
- Références : guides officiels [Prisma 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7), [Expo SDK](https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/) et [Next.js 16](https://nextjs.org/docs/app/guides/upgrading/version-16). Aucun changement fonctionnel J3 n'a été entrepris.

## Justification des fichiers

- `package.json`, `package-lock.json` : workspaces npm, commandes racine, dépendances et résolution verrouillée.
- `tsconfig.base.json` : options TypeScript communes aux packages.
- `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `jest.config.cjs` : configuration explicite des outils demandés et exclusion des sorties générées.
- `.gitignore` : exclusion des dépendances, sorties de build, fichier `next-env.d.ts` généré, fichiers locaux d'environnement et caches.
- `.github/workflows/ci.yml` : rejoue les contrôles du socle sur les push et pull requests.
- `docker-compose.yml` : service de base de données PostGIS, persistance, port local et healthcheck; le mot de passe vient de l'environnement.
- `apps/api/package.json`, `apps/api/nest-cli.json`, `apps/api/tsconfig.json` : dépendances (dont celles requises par `ValidationPipe`) et commandes de compilation/API NestJS.
- `apps/api/src/main.ts`, `apps/api/src/app.module.ts` : bootstrap REST, Swagger, validation, CORS d'origine restreinte et modules API.
- `apps/api/src/health.controller.ts`, `apps/api/src/health.controller.spec.ts` : route de santé documentée et test unitaire correspondant.
- `apps/api/src/animals/`, `apps/api/src/prisma/` : endpoints, DTOs, logique métier et cycle de vie du client Prisma pour le registre.
- `apps/api/prisma/schema.prisma` : configuration Prisma/PostgreSQL et modèle animalier.
- `apps/api/prisma/migrations/migration_lock.toml`, `apps/api/prisma/migrations/20261128000000_enable_postgis/migration.sql`, `apps/api/prisma/migrations/20261129120000_create_animals/migration.sql` : verrou PostgreSQL, activation PostGIS et création additive du registre.
- `apps/mobile/package.json`, `apps/mobile/app.json`, `apps/mobile/tsconfig.json`, `apps/mobile/App.tsx` : projet Expo minimal, configuration SDK, vérification TypeScript et écran d'accueil.
- `apps/admin/package.json`, `apps/admin/next.config.ts`, `apps/admin/postcss.config.mjs`, `apps/admin/tsconfig.json` : dépendances et configuration Next.js/Tailwind.
- `apps/admin/src/app/globals.css`, `apps/admin/src/app/layout.tsx`, `apps/admin/src/app/page.tsx`, `apps/admin/src/app/animals/page.tsx` : style global, layout/metadata, accueil et registre animalier.
- `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts` : package partagé, contrats animalier et de santé, et constante applicative.
- `README.md` : instructions d'installation, configuration DB et démarrage local.
- `CHANGELOG.md` : version et contenu livrés au socle J1.
- `docs/TRACABILITE.md` : correspondance entre exigences et fichiers livrés.
- `docs/RAPPORT_J1.md` : périmètre, commandes réellement lancées, résultats et limites des validations.
