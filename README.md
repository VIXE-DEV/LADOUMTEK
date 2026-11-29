# LADOUMTEK

Monorepo TypeScript pour la gestion de bergerie et d'elevage. Le socle J1 comprend une API NestJS, une application mobile Expo, une interface d'administration Next.js, un package partage et PostgreSQL avec PostGIS.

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
- Le rôle administrateur technique initial est créé uniquement par la commande documentée ci-dessous. Il peut activer/suspendre les comptes et attribuer les niveaux administrateur 1 à 3. Les niveaux 1 à 3 peuvent gérer les animaux et modérer le fil public. Les rôles administrateur/gestionnaire de bergerie et vétérinaire restent définis mais leur attribution scoped est différée à J3.
- Le fil public (`/feed`) contient uniquement du texte; les contributions de comptes génériques restent en attente jusqu'à leur modération.
- L'administration propose le registre des animaux sur `/animals`. Tout visiteur peut consulter les fiches publiques; la création et la modification exigent une session administrateur. Chaque animal existant sans propriétaire est attribué au premier administrateur technique provisionné. Les fiches ne peuvent pas encore être supprimées.

L'API expose notamment :

- Authentification : `POST /api/auth/accounts`, `POST /api/auth/email-verification`, `POST /api/auth/sessions/web`, `POST /api/auth/sessions/mobile`, `GET /api/auth/session` et `DELETE /api/auth/session`.
- Comptes : `GET /api/admin/accounts`, `PATCH /api/admin/accounts/:id/status`, `POST /api/admin/accounts/:id/roles`, `DELETE /api/admin/accounts/:id/roles`.
- Animaux : `GET /api/animals`, `GET /api/animals/:id`, `POST /api/animals`, `PATCH /api/animals/:id`.
- Fil public : `GET /api/feed`, `POST /api/feed/posts`, `GET /api/feed/moderation/pending`, `PATCH /api/feed/moderation/:id`.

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
npm audit --omit=dev
```

Le test PostgreSQL dédié est activé uniquement avec `J2_TEST_DATABASE_URL` pointant vers une base de test isolée; il vérifie les migrations, le provisionnement initial, le rattachement des animaux existants et les parcours d'email/session. Les rapports des validations se trouvent dans [docs/RAPPORT_J1.md](docs/RAPPORT_J1.md), [docs/RAPPORT_J2.md](docs/RAPPORT_J2.md) et [docs/RAPPORT_J2_COMPLETION.md](docs/RAPPORT_J2_COMPLETION.md). Les décisions de portée et de configuration sont dans [DECISIONS.md](DECISIONS.md); le suivi des exigences se trouve dans [docs/TRACABILITE.md](docs/TRACABILITE.md).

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

J1 etablit le socle technique; J2 corrigé couvre les comptes et habilitations, le registre minimal des animaux et un fil public textuel. Les fiches bergerie/mouton complètes, la généalogie, les photos, la santé, la reproduction et la vente restent hors périmètre et ne sont pas commencées.
