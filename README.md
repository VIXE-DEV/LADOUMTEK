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

L'administration propose un registre des animaux sur `/animals` : consultation, création et modification d'une fiche. Chaque fiche comporte un numéro de boucle unique, le sexe, et, facultativement, un nom et une date de naissance. Les fiches ne peuvent pas encore être supprimées.

L'API expose :

- `GET /api/animals` et `GET /api/animals/:id`
- `POST /api/animals` et `PATCH /api/animals/:id`

La page admin utilise `NEXT_PUBLIC_API_URL` (défaut `http://localhost:3001`). L'API accepte l'origine `http://localhost:3000` par défaut; configurer `ADMIN_ORIGIN` si l'admin est servi depuis une autre origine. Ces écrans J2 ne comportent pas encore d'authentification.

## Qualite

```sh
npm run lint
npm test
npm run typecheck
npm run format:check
```

Les rapports des validations se trouvent dans [docs/RAPPORT_J1.md](docs/RAPPORT_J1.md) et [docs/RAPPORT_J2.md](docs/RAPPORT_J2.md). Les decisions de portee et de configuration sont dans [DECISIONS.md](DECISIONS.md); le suivi des exigences se trouve dans [docs/TRACABILITE.md](docs/TRACABILITE.md).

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

J1 etablit le socle technique; le registre animalier constitue le premier flux métier J2. Les fonctions de santé, reproduction, vente et le client mobile restent hors périmètre.
