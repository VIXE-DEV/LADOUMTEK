# Changelog

Les changements notables du projet sont documentés dans ce fichier.

## [Unreleased] - J3

### Ajoute

- J3.1 final: permissions atomiques ANIMAL_* et SHEEPFOLD_* ajoutées au catalogue,
  services animaux/bergeries harmonisés avec le garde central, écran comptes
  structuré pour l’attribution/révocation et audit des changements.

- J3.1 dynamique : catalogue central des modules/permissions, profils protégés,
  périmètres, attributions/révocations, garde NestJS et audit étendu.
- Écran admin `/permissions` et attribution dynamique depuis `/accounts`.
- Mécanisme déclaratif `registerCatalogModule()` pour les permissions futures.

- API J3 des bergeries, rôles scoped, modération et avertissements de doublons.
- Généalogie des animaux avec contrôles de sexe, chronologie, cycles et profondeur maximale.
- Transferts de bergerie atomiques avec journal de transfert et audit.
- Album photo API : conversion WebP, plafond de 12 photos actives, remplacement conservant les anciennes versions et accès administrateur aux archives.
- Interface admin des animaux : pedigree quatre générations, album photo, initiation et historique des transferts.
- Interface admin des bergeries : statuts et modération des brouillons, recherche de comptes actifs et gestion autorisée des rôles scoped.
- Tests UI/API des parcours et permissions; tests PostgreSQL J2/J3 et restauration DB + fichiers photo reproductibles dans un conteneur PostGIS jetable.

### Corrige

- Suppression du contournement de transfert via `PATCH /animals/:id`.
- Refus des données métier au rôle administrateur technique et masquage des fiches de bergerie hors portée.
- Alignement du chemin de stockage et du chemin de lecture des photos.

### Partiel ou absent

- La configuration dynamique des droits des profils administrateur (décisions validées 17–18) n'est pas implémentée; la hiérarchie et la matrice restent statiques.
- La restauration a été éprouvée avec des données synthétiques, pas avec une copie représentative assainie.
- Le runner PostgreSQL isolé utilise désormais un mot de passe temporaire aléatoire et sa relance J3 du 2026-12-01 passe 2 suites/4 tests avec restauration DB/photo synthétique.
- Le précontrôle du 2026-12-01 n'a trouvé ni sauvegarde J2 assainie ni archive photo cohérente; les migrations représentatives n'ont pas été lancées.
- Aucune extension mobile J3 n'est exigée par les décisions validées; aucune n'a été commencée.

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
