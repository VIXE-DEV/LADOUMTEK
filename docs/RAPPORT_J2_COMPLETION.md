# Rapport de complétion J2 corrigé — Comptes et habilitations

**Date :** 2026-11-30
**Branche de travail :** `j3-fonctionnalites-suivantes`
**Base fonctionnelle :** J2 animaux, commit `d351510`
**Périmètre :** comptes, profils, sessions, autorisations et fil public minimal. J3 n'est pas commencé.

## Fonctionnalités livrées

- Inscription avec username, PIN à six chiffres, nom, prénoms, adresse, téléphone, email, situation professionnelle et statut éleveur. Adresse et situation restent libres, en l'absence de référentiel fourni.
- Vérification de l'adresse email, connexion, révocation de session et limitation des tentatives. Le PIN est conservé comme chaîne afin de préserver les zéros initiaux; son empreinte est dérivée par scrypt avec sel aléatoire et `AUTH_PEPPER`.
- Sessions générique et administrateur; la session abonnée exige une attribution scoped valide. Les rôles administrateur technique, niveaux 1 à 3, administrateur/gestionnaire de bergerie et vétérinaire sont modélisés. Les attributions scoped ne sont pas exposées avant J3.
- Selon la matrice confirmée : les administrateurs niveaux 1 à 3 peuvent gérer les animaux et modérer le fil; seul l'administrateur technique peut gérer comptes et habilitations administratives. Le rôle technique n'est jamais attribuable via l'API.
- Sessions opaques révocables, stockées sous forme d'empreinte en base. Web : cookie `HttpOnly`, inactivité serveur et UI de 10 minutes. Mobile : bearer token dans SecureStore, verrouillage local après 10 minutes via l'authentification configurée sur le téléphone, expiration serveur après 24 heures d'inactivité.
- Migration des comptes, grants de rôle, sessions, vérifications email, tentatives de connexion, fil et propriété des animaux. Les animaux existants restent sans propriétaire jusqu'au provisionnement initial explicite; celui-ci crée l'administrateur technique et rattache les animaux orphelins dans une transaction. Aucun compte réel ou mot de passe par défaut n'est créé.
- Publications publiques textuelles soumises à modération, sans images, commentaires ni réactions.

## Migration et configuration

La migration est `apps/api/prisma/migrations/20261130120000_accounts_sessions_authorization/migration.sql`. Elle a été appliquée à la base locale et à la base isolée de test. La colonne propriétaire des animaux est nullable avant provisionnement pour permettre une migration sans inventer d'identité.

Secrets et services requis :

- `AUTH_PEPPER` : secret aléatoire d'au moins 32 caractères, à fournir par le gestionnaire de secrets.
- Variables SMTP : nécessaires à la livraison réelle des codes email. Aucun serveur SMTP n'était configuré dans l'environnement de validation.
- `INITIAL_ADMIN_*` : identifiants transmis au moment du provisionnement, jamais inclus dans le dépôt. La commande refuse un second provisionnement si un administrateur technique existe déjà.
- `J2_TEST_DATABASE_URL` : URL dédiée aux tests PostgreSQL; les tests ne doivent pas viser une base de production.

## Résultats de validation

| Contrôle             | Résultat                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Formatage            | Réussi (`npx prettier --check .`); les deux fichiers animaux signalés ont été formatés.                                                                                                                                              |
| ESLint               | Réussi (`npm run lint`).                                                                                                                                                                                                             |
| Typecheck            | Réussi pour admin, API, mobile et shared (`npm run typecheck`).                                                                                                                                                                      |
| Tests                | Suite principale : 8 suites réussies, 28 tests passés. La suite PostgreSQL dédiée a ensuite réussi séparément sur une base temporaire isolée : provisionnement admin, backfill, inscription, email et session.                       |
| Build web/API/shared | Réussi (`npm run build`), Next.js 16.4.6.                                                                                                                                                                                            |
| Prisma               | `prisma validate` réussi avec `apps/api/prisma/schema.prisma` et une URL temporaire; les trois migrations ont été déployées avec succès sur une base PostgreSQL 16 isolée.                                                           |
| Audit production     | `npm audit --omit=dev` : 0 vulnérabilité.                                                                                                                                                                                            |
| Expo / Android       | `expo install --check` réussi; `expo export --platform android` a produit le bundle.                                                                                                                                                 |
| Web                  | Serveur de production Next démarré localement; `/`, `/login`, `/register`, `/verify-email`, `/animals`, `/feed` et `/accounts` répondent HTTP 200. Les endpoints et flux d'auth sont également couverts par les tests HTTP.          |
| PostgreSQL           | Conteneur local PostgreSQL 16/PostGIS déjà actif et sain. `docker compose ps` ne peut pas interpoler sa configuration sans `POSTGRES_PASSWORD`; le test a utilisé une base et un rôle temporaires isolés, supprimés après exécution. |
| `git diff --check`   | Réussi.                                                                                                                                                                                                                              |

## Limites

- Le transport SMTP réel n'a pas été validé; les tests utilisent un expéditeur simulé. Le flux nécessite une configuration SMTP pour l'usage réel.
- Pas de validation sur appareil Android/iOS ni de biométrie réelle; l'export Android et le parcours mobile logiciel sont les validations disponibles sous Linux.
- L'URL API doit être configurée pour un téléphone physique; `localhost` n'y pointe pas vers le poste de développement.
- Aucun administrateur de production n'a été provisionné. Le provisionnement devra être effectué par un opérateur avec des secrets hors dépôt.
- Pas de bergeries, de rôles scoped attribuables, de fiches mouton complètes, de généalogie, de photos, ni de fonctionnalités sanitaires, reproduction ou commercialisation : ces éléments relèvent de J3 ou d'un jalon ultérieur.
- Aucun `npm audit fix --force`, changement de versions majeures existantes, commit, push ou PR n'a été effectué.
