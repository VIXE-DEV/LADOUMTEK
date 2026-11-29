# Changelog

Les changements notables du projet sont documentés dans ce fichier.

## [0.3.0] - 2026-11-30

### Ajoute

- J2 corrigé : inscription complète, vérification email, connexion et sessions révocables.
- Profils générique, administrateur technique et niveaux 1 à 3; gestion technique des comptes et habilitations.
- Contrôles d'autorisation sur les écritures animales et endpoints de modération.
- Sessions web par cookie HttpOnly avec timeout d'inactivité; sessions mobiles SecureStore, verrou local et expiration serveur.
- Rattachement des fiches animales existantes à l'administrateur initial via la commande de provisionnement.
- Fil public textuel soumis à modération.
- Interfaces d'inscription/connexion/fil et app mobile avec verrouillage local.
- Migration Prisma, tests d'API et test PostgreSQL isolé pour les flux d'authentification.

## [0.2.0] - 2026-11-29

### Ajoute

- Registre des animaux dans l'API et l'administration : création, consultation et modification des fiches.
- Modèle Prisma Animal avec numéro de boucle unique et migration PostgreSQL additive.
- Contrat partagé pour les entrées et réponses du registre.
- Documentation des décisions et des vérifications J2.

## [0.1.0] - 2026-11-28

### Ajoute

- Socle monorepo TypeScript avec les workspaces API, mobile, administration et shared.
- API NestJS avec route de sante et documentation Swagger.
- Applications minimale Expo et Next.js avec Tailwind CSS.
- Configuration Prisma, migration d'activation PostGIS et PostgreSQL Compose.
- ESLint, Prettier, Jest et workflow GitHub Actions.
- Documentation technique et rapport de validation J1.
