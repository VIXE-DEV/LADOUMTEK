# Rapport J1 — socle technique

## Périmètre réalisé

Initialisation du monorepo npm TypeScript demandé : `apps/api` (NestJS, REST, Swagger, Prisma), `apps/mobile` (Expo/React Native), `apps/admin` (Next.js/Tailwind), `packages/shared`, PostgreSQL/PostGIS avec Docker Compose, configurations de qualité et CI, ainsi que la documentation J1.

Le dépôt était initialement sans code ni configuration, à l'exception du README de la tâche précédente. Celui-ci a été remplacé. Aucun travail J2, aucune branche et aucun secret n'ont été ajoutés.

## Vérifications réellement exécutées

À compléter avec les commandes réellement exécutées et leurs résultats pendant cette tâche. Une validation non lancée ne doit pas être présentée comme réussie.

| Vérification                 | Commande                                                          | Résultat                                                                                                                   |
| ---------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Runtime                      | `node --version`, `npm --version`                                 | Node.js v24.22.2, npm 11.19.1                                                                                              |
| Installation des dépendances | `npm install`                                                     | Réussi; npm a signalé 19 vulnérabilités (13 modérées, 6 élevées)                                                           |
| Génération du client Prisma  | `npx prisma generate --schema apps/api/prisma/schema.prisma`      | Réussi avec Prisma 6.19.3                                                                                                  |
| Lint                         | `npm run lint`                                                    | Réussi                                                                                                                     |
| Tests Jest                   | `npm test`                                                        | Réussi : 1 suite, 1 test                                                                                                   |
| Vérification TypeScript      | `npm run typecheck`                                               | Réussi pour admin, API, mobile et shared                                                                                   |
| Formatage                    | `npm run format:check`                                            | Réussi après `npm run format`; la première vérification a trouvé 4 fichiers à reformater                                   |
| Build applications           | `npm run build`                                                   | Réussi pour Next.js, NestJS et shared; aucun script de build mobile n'est défini                                           |
| Smoke test HTTP              | Lancement de `apps/api/dist/main.js` via Node, puis requêtes HTTP | Réussi : `GET /health` retourne `200 {"status":"ok"}` et `GET /api/docs` retourne `200`                                    |
| Configuration Docker Compose | `POSTGRES_PASSWORD=validation-only docker compose config --quiet` | Réussi; configuration validée, base non démarrée                                                                           |
| Audit des dépendances        | `npm audit --audit-level=high`                                    | 19 alertes : 13 modérées, 6 élevées, aucune critique                                                                       |
| Correctifs audit non majeurs | `npm audit fix`                                                   | Aucun correctif supplémentaire applicable sans changement majeur; les 19 alertes persistent                                |
| Diff whitespace              | `git diff --check`                                                | Réussi                                                                                                                     |
| État Git final               | `git status --short --branch`                                     | Branche `main` existante, aucun changement de branche; modifications limitées aux fichiers du socle listés en fin de tâche |

### Observations

- `npm install` a signalé des scripts d'installation bloqués par npm pour Prisma et Scarf; l'exécution explicite de `prisma generate` a réussi.
- Le premier smoke test a détecté l'absence de `class-validator` et `class-transformer`, nécessaires au `ValidationPipe`; ces dépendances ont été ajoutées et le smoke test a ensuite réussi.
- Le premier build Next.js signalait l'absence du plugin ESLint Next. La configuration du plugin a été corrigée; un build ultérieur a réussi sans ce warning.
- Les alertes audit concernent notamment Prisma/Expo/Next et des dépendances transitives. npm propose des montées majeures vers Prisma 7, Expo 58, Next 16 et Nest CLI 12; elles n'ont pas été forcées dans ce socle.
- La commande Compose valide uniquement le YAML/résolution de configuration; aucun serveur PostgreSQL ni test de connexion n'a été lancé.

## Limites du socle

- L'API n'inclut que le endpoint de santé; les modèles et endpoints métier restent hors J1.
- Le client Prisma et les tests de base ne nécessitent pas de serveur de base de données en fonctionnement.
- L'exécution du mobile sur simulateur/appareil et le démarrage de PostgreSQL dépendent de la présence des outils Docker/Expo dans l'environnement.
