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

## Qualite

```sh
npm run lint
npm test
npm run typecheck
npm run format:check
```

Le rapport des validations effectuees pour J1 se trouve dans [docs/RAPPORT_J1.md](docs/RAPPORT_J1.md). Les decisions de portee et de configuration sont dans [DECISIONS.md](DECISIONS.md); le suivi des exigences se trouve dans [docs/TRACABILITE.md](docs/TRACABILITE.md).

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

J1 etablit le socle technique uniquement. Aucun flux metier de J2 n'est inclus.
