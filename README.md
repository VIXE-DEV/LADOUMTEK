# LADOUMTEK

Monorepo TypeScript pour la gestion de bergerie et d'elevage. Le socle J1 comprend une API NestJS, une application mobile Expo, une interface d'administration Next.js, un package partage et PostgreSQL avec PostGIS.

## Habilitations dynamiques J3.1

- L'API NestJS possède un catalogue central de modules, permissions et profils,
  ainsi qu'un guard de permissions et un journal d'audit.
- Les écrans `/permissions` et `/accounts` permettent la consultation, l'attribution
  et la révocation dans les limites de l'API.
- Les services animaux et bergeries utilisent les permissions dynamiques pour
  les opérations métier; les règles de propriété, statut et périmètre restent
  des conditions indépendantes.
- Louma, paiements, alertes, vétérinaires, Module Gestion, paramètres et audit
  sont catalogués. Ils ne sont pas déclarés protégés sans contrôleur métier dédié.
- L'application mobile n'est pas modifiée.

## Prerequis

- Node.js 24 et npm 11
- Docker Compose v2 (pour la base locale)

## Demarrage

1. Definir un mot de passe local dans l'environnement du shell, sans l'ajouter au depot :

   ```sh
   export POSTGRES_PASSWORD='choisir-un-mot-de-passe-local'
   ```

2. Demarrer PostgreSQL/PostGIS et installer les dependances :

   ```sh
   docker compose up -d db
   npm install
   ```

3. Configurer `DATABASE_URL` dans l'environnement pour Prisma, puis generer le client :

   ```sh
   export DATABASE_URL="postgresql://${POSTGRES_USER:-ladoumtek}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB:-ladoumtek}?schema=public"
   ```

   Le nom d'utilisateur et la base par defaut sont `ladoumtek`.

4. Appliquer la migration PostGIS, generer le client Prisma et lancer les applications depuis la racine :

   ```sh
   npm run prisma:migrate:deploy --workspace=@ladoumtek/api
   npm run prisma:generate --workspace=@ladoumtek/api
   npm run start:dev --workspace=@ladoumtek/api
   npm run start --workspace=@ladoumtek/mobile
   npm run dev --workspace=@ladoumtek/admin
   ```

   L'API est disponible sur `http://localhost:3001`; son controle de sante est sur `/health` et sa documentation OpenAPI sur `/api/docs`. L'admin est sur `http://localhost:3000`. Expo affiche les instructions de connexion pour le simulateur/appareil.

## Fonctionnalités J2

Le jalon J2 corrigé fournit les comptes et habilitations. L'inscription demande un nom d'utilisateur, un mot de passe numérique à 6 chiffres, le nom, les prénoms, l'adresse, le téléphone, l'email, la situation professionnelle et le statut éleveur. Le nom d'utilisateur et l'email sont uniques; l'email est vérifié lors de l'inscription. Les comptes ont initialement le profil `USER_GENERIC`.

- La page `/register` crée un compte et `/verify-email` valide le code envoyé par email; `/login` ouvre une session générique, abonnée ou administrateur selon les rôles accordés.
- Les sessions web utilisent un cookie `HttpOnly`, `SameSite=Lax`, et expirent après 10 minutes d'inactivité. Sur mobile, le jeton est gardé dans le stockage sécurisé, l'écran se verrouille après 10 minutes d'inactivité via l'authentification locale du téléphone et la session serveur expire après 24 heures d'inactivité.
- Le rôle administrateur technique initial est créé uniquement par la commande documentée ci-dessous. Il peut activer/suspendre les comptes et attribuer les niveaux administrateur 1 à 3; il n'a pas d'accès métier J3. Les niveaux 1 à 3 peuvent gérer les animaux et modérer le fil public. J3 ajoute les rôles scoped de bergerie (propriétaire/copropriétaire, gestionnaire et vétérinaire).
- Le fil public (`/feed`) contient uniquement du texte; les contributions de comptes génériques restent en attente jusqu'à leur modération.
- Le registre J2 des animaux sur `/animals` est conservé. Depuis J3, toutes les routes de données animales exigent une session active; les fiches ne sont lisibles que par les administrateurs métier, les membres autorisés de la bergerie ou les comptes connectés lorsqu'elle est approuvée. Le rôle technique n'a aucun accès métier.

L'API expose notamment :

- Authentification : `POST /api/auth/accounts`, `POST /api/auth/email-verification`, `POST /api/auth/sessions/web`, `POST /api/auth/sessions/mobile`, `GET /api/auth/session` et `DELETE /api/auth/session`.
- Comptes : `GET /api/admin/accounts`, `PATCH /api/admin/accounts/:id/status`, `POST /api/admin/accounts/:id/roles`, `DELETE /api/admin/accounts/:id/roles`.
- Animaux : `GET /api/animals`, `GET /api/animals/:id`, `POST /api/animals`, `PATCH /api/animals/:id`.
- Fil public : `GET /api/feed`, `POST /api/feed/posts`, `GET /api/feed/moderation/pending`, `PATCH /api/feed/moderation/:id`.

## Fonctionnalités J3

- L'API gère les fiches de bergerie avec approbation/rejet par `ADMIN_LEVEL_2` et supérieur, brouillons des changements, propriétaire principal, rôles scoped révocables et avertissements de doublons similaires. Une fiche non approuvée reste visible au propriétaire, aux membres scoped et aux administrateurs métier seulement.
- Les animaux sont rattachés à une seule bergerie. Le transfert est permis au propriétaire principal ou à un administrateur niveau 1 ou supérieur; le changement d'appartenance, l'historique et l'audit sont enregistrés atomiquement. `PATCH /api/animals/:id` ne permet pas de modifier la bergerie.
- La généalogie conserve père/mère et sexe, contrôle le sexe et la chronologie des parents, les cycles et une profondeur maximale de trois niveaux d'ancêtres (quatre générations en comptant l'animal).
- L'API photo accepte JPEG, PNG et WebP jusqu'à 5 Mo, convertit les imports en WebP, stocke les fichiers localement et limite l'album à 12 photos actives. Un remplacement archive le fichier et les métadonnées précédents; ces archives sont accessibles aux administrateurs métier pour sauvegarde. Les photos actives sont ordonnées photo principale d'abord, puis date d'ajout. La suppression physique et le réordonnancement manuel ne sont pas exposés.
- L'administration expose l'album (import, légende, photo principale et remplacement), le pedigree sur quatre générations, l'initiation et l'historique des transferts, les états/modérations des brouillons de bergerie et la désignation/révocation des rôles scoped. Les routes API restent l'autorité pour les permissions; l'interface masque les commandes non autorisées.
- Aucune extension mobile J3 n'est exigée par les décisions validées et aucune n'a été commencée. La configuration dynamique des droits des profils administrateur n'est pas exposée; les niveaux et leurs permissions restent définis par la matrice documentée dans `DECISIONS.md`.

Routes J3 principales :

- Bergeries : `GET/POST /api/sheepfolds`, `GET/PATCH /api/sheepfolds/:id`, `PATCH /api/sheepfolds/:id/moderation`, `PATCH /api/sheepfolds/:id/drafts/:draftId/moderation`, `POST/DELETE /api/sheepfolds/:id/roles`, `PATCH /api/sheepfolds/:id/owner`.
- Transfert et photos : `POST /api/animals/:id/transfers`, `GET /api/animals/:id/transfers`, `GET/POST /api/animals/:id/photos`, `PATCH /api/animals/:id/photos/:photoId`, `GET /api/animals/:id/photos/:photoId/file`.
- Rôles scoped : `GET /api/sheepfolds/:id/roles`, `GET /api/sheepfolds/:id/role-candidates?search=...`, `POST/DELETE /api/sheepfolds/:id/roles`.

### Configuration de l'authentification

Configurer les variables dans l'environnement du processus API, sans les committer :

- `AUTH_PEPPER` : secret aléatoire d'au moins 32 caractères, nécessaire aux hachages de PIN et aux codes de vérification.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` : transport SMTP pour les codes d'inscription. Les identifiants SMTP sont facultatifs ensemble; si aucun serveur n'est configuré, l'inscription échoue explicitement avec HTTP 503.
- `ADMIN_ORIGIN` : origine(s) web autorisée(s), séparées par des virgules; défaut `http://localhost:3000`.
- `NEXT_PUBLIC_API_URL` : URL API du navigateur, défaut `http://localhost:3001`.
- `EXPO_PUBLIC_API_URL` : URL API mobile, défaut `http://localhost:3001`. Pour un appareil physique, remplacer `localhost` par l'adresse réseau de la machine API.

Après la migration, provisionner l'identité initiale en fournissant `INITIAL_ADMIN_USERNAME`, `INITIAL_ADMIN_PASSWORD`, `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_FIRST_NAMES`, `INITIAL_ADMIN_ADDRESS`, `INITIAL_ADMIN_PHONE`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PROFESSIONAL_SITUATION` et `INITIAL_ADMIN_BREEDER_STATUS` (`NON_BREEDER`, `PROFESSIONAL` ou `AMATEUR`), puis lancer :

```sh
npm run admin:provision --workspace=@ladoumtek/api
```

Cette commande échoue si un administrateur technique existe déjà, n'utilise aucun identifiant par défaut et rattache à ce compte les fiches J2 dont le propriétaire est encore nul.

## Qualite

```sh
npm run lint
npm test
npm run typecheck
npm run format:check
npm run test:postgres:j3
npm audit --omit=dev
```

`npm run test:postgres:j3` démarre un conteneur PostGIS jetable sans volume persistant, applique les migrations J1/J2, restaure une fixture J2 synthétique, déploie J3, exécute les tests PostgreSQL et vérifie une sauvegarde/restauration J3 séparée de la base et des photos. Cette fixture ne remplace pas une copie représentative assainie. La procédure de sauvegarde et de reprise, ainsi que les résultats et limites, figurent dans [docs/RAPPORT_J3.md](docs/RAPPORT_J3.md). Les autres rapports sont [docs/RAPPORT_J1.md](docs/RAPPORT_J1.md), [docs/RAPPORT_J2.md](docs/RAPPORT_J2.md) et [docs/RAPPORT_J2_COMPLETION.md](docs/RAPPORT_J2_COMPLETION.md). Les décisions de portée et de configuration sont dans [DECISIONS.md](DECISIONS.md); le suivi des exigences se trouve dans [docs/TRACABILITE.md](docs/TRACABILITE.md).

La validation sur une copie représentative n'a pas été lancée : aucun dump J2 assaini ni archive photo cohérente n'était disponible au précontrôle du 2026-12-01. La fixture du runner est synthétique et ne constitue pas cette preuve. Avant la prochaine exécution, fournir la paire sauvegarde DB/fichiers autorisée et remplacer le mot de passe fixe du runner par une valeur temporaire générée par exécution.

## Structure

```text
apps/
  admin/       Next.js + Tailwind CSS
  api/         NestJS + REST + Swagger + Prisma
  mobile/      React Native + Expo
packages/
  shared/      Types et utilitaires partages
docs/
```

J1 etablit le socle technique; J2 corrigé couvre les comptes et habilitations, le registre minimal des animaux et un fil public textuel. J3 ajoute les API de bergerie, d'autorisation scoped, de généalogie, de transfert et d'album photo. L'interface d'administration de ces fonctions est partielle; la santé, la reproduction et la vente restent absentes et hors J3.
