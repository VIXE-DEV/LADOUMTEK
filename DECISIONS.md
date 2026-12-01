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

## Décisions J2 corrigé — comptes et habilitations

Les décisions de cette section décrivent le périmètre J2; elles sont
complétées/remplacées pour les ressources J3 par la matrice ci-dessous.

- **Champs d'inscription** : username, PIN, nom, prénoms, adresse, téléphone, email, situation professionnelle et statut éleveur. La situation professionnelle et l'adresse restent des champs texte, faute de référentiel joint. Le username est normalisé en minuscules et unique (3–32 caractères alphanumériques, `.`, `_`, `-`); l'email est normalisé en minuscules et unique; le téléphone n'est pas unique. Les longueurs maximales sont définies dans les DTO et le schéma.
- **Compte et rôles** : les comptes commencent avec `USER_GENERIC`. Les rôles administrateur technique, niveaux 1 à 3, administrateur/gestionnaire de bergerie et vétérinaire sont des grants distincts. En J2, les rôles scoped de bergerie sont représentés mais ne sont pas attribuables, car aucun modèle Bergerie n'existe alors. Une session abonnée ne peut donc pas être créée tant qu'un grant scoped valable n'existe pas.
- **Matrice opérationnelle confirmée** : en J2, les niveaux administrateur 1 à 3 peuvent créer/modifier les animaux et modérer le fil public; seul l'administrateur technique peut lister, activer/suspendre les comptes et accorder/retirer les niveaux 1 à 3. Une contrainte PostgreSQL garantit un seul rôle d'administrateur technique.
- **Administrateur initial** : aucun secret par défaut, compte prérempli ou credential n'est stocké dans le code. La commande `admin:provision` exige les variables `INITIAL_ADMIN_*` et rattache à la première identité technique les animaux J2 dont le propriétaire est nul. Elle échoue si un rôle technique existe déjà.
- **Migration de propriété** : l'ajout de `animals.owner_account_id` est nullable afin qu'une base existante puisse migrer avant de connaître l'identité initiale. La commande de provisionnement effectue le backfill atomique dans sa transaction. Aucune valeur propriétaire n'est inventée par la migration. Les nouveaux animaux sont toujours créés avec l'ID du compte administrateur authentifié.
- **PIN et email** : le PIN numérique à six chiffres est conservé comme chaîne et dérivé avec scrypt, sel aléatoire et secret `AUTH_PEPPER` (minimum 32 caractères). L'email est vérifié une fois à l'inscription avec un code temporaire, non réutilisable, stocké sous forme HMAC; cinq erreurs entraînent un verrouillage de 15 minutes. Le login applique également cinq échecs par username puis un verrouillage de 15 minutes. Aucun OTP n'est demandé à chaque connexion. L'envoi nécessite un serveur SMTP configuré; l'API renvoie HTTP 503 si la configuration manque.
- **Sessions** : les jetons sont opaques et aléatoires; seule leur empreinte SHA-256 est stockée et chaque session peut être révoquée. Une session web utilise le cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production et est rejetée après 10 minutes sans activité API. L'interface web compte également l'inactivité utilisateur et appelle la déconnexion après 10 minutes. Le mobile reçoit un bearer token uniquement depuis son endpoint dédié et le garde dans `expo-secure-store`; l'écran se verrouille après 10 minutes via l'authentification locale du téléphone et le serveur expire la session après 24 heures d'inactivité.
- **Visibilité** : en J2, les profils génériques peuvent lire les fiches animales et les publications approuvées. Seuls les comptes génériques actifs peuvent proposer un texte au fil; il reste invisible jusqu'à modération. Les animaux ne peuvent être créés/modifiés qu'avec une session administrateur. Les autorisations serveur sont appliquées même si l'interface web/mobile est contournée.
- **Fil public J2** : modèle texte seulement, limité à 2 000 caractères, états `PENDING`, `PUBLISHED`, `REJECTED`; aucun média, commentaire, réaction, modification ou suppression de publication n'est ajouté. Cette fonction minimale couvre la demande de partage générique sans publier immédiatement du contenu non modéré.
- **Dépendances ajoutées** : `expo-local-authentication` et `expo-secure-store` alignés sur Expo SDK 58; `cookie` pour lire le cookie de session côté API; Nodemailer 10.6.1, version corrigée choisie pour la nouvelle fonction SMTP, avec ses types intégrés. Les versions majeures existantes et les overrides Expo/Prisma validés n'ont pas été changés.
- **Périmètre exclu en J2** : aucun modèle ni écran J3 (bergeries, affectation scoped, fiche mouton complète, généalogie, album/photo), aucun module santé/reproduction/vente, aucune récupération de mot de passe, aucun OTP à la connexion, aucune attribution de rôle vétérinaire/bergerie avant la modélisation de ces scopes.

## Décisions J3 — matrice d'accès animaux et bergeries

Toutes les routes de données J3 exigent une session serveur valide liée à un
compte actif. Les visiteurs et sessions invitées ne lisent pas les fiches
animales ou les brouillons de bergerie. Une ressource hors portée est renvoyée
comme introuvable afin de ne pas confirmer son existence.

| Rôle                                                             | Lire animaux                                          | Créer/modifier animaux | Transférer animal | Lire bergerie                        | Modifier bergerie                                   | Photos                                                                                            | Modérer / désigner                                                                    |
| ---------------------------------------------------------------- | ----------------------------------------------------- | ---------------------- | ----------------- | ------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Compte générique/abonné connecté                                 | Animaux d'une bergerie approuvée seulement            | Non                    | Non               | Bergeries approuvées seulement       | Créer une fiche en attente                          | Photos actives des animaux lisibles                                                               | Non                                                                                   |
| Propriétaire principal (`SHEEPFOLD_ADMIN` scoped + propriétaire) | Tous les animaux de sa bergerie, quel que soit l'état | Oui, dans sa bergerie  | Oui               | Ses fiches et brouillons, tous états | Soumettre des modifications; gérer les rôles scoped | Lire, importer, légender, définir la principale et remplacer; pas d'accès aux archives remplacées | Désignations scoped; peut révoquer les désignations sauf son propre rôle propriétaire |
| Copropriétaire (`SHEEPFOLD_ADMIN` scoped)                        | Animaux de sa bergerie                                | Oui, dans sa bergerie  | Non               | Fiche et brouillons de sa bergerie   | Soumettre des modifications                         | Photos actives en lecture/écriture; pas d'accès aux archives remplacées                           | Non                                                                                   |
| Gestionnaire (`SHEEPFOLD_MANAGER` scoped)                        | Animaux de sa bergerie                                | Oui, dans sa bergerie  | Non               | Fiche de sa bergerie                 | Non                                                 | Photos actives en lecture/écriture; pas d'accès aux archives remplacées                           | Non                                                                                   |
| Vétérinaire (`VETERINARIAN` scoped)                              | Animaux de sa bergerie, lecture seule                 | Non                    | Non               | Fiche de sa bergerie                 | Non                                                 | Photos actives en lecture seule                                                                   | Non                                                                                   |
| Administrateur niveau 1                                          | Toutes les fiches, états inclus                       | Oui                    | Oui               | Toutes, états et brouillons inclus   | Administration des fiches                           | Toutes les photos, archives remplacées incluses                                                   | Désignations scoped                                                                   |
| Administrateur niveau 2                                          | Toutes les fiches, états inclus                       | Oui                    | Oui par héritage  | Toutes, états et brouillons inclus   | Administration des fiches                           | Toutes les photos, archives remplacées incluses                                                   | Approuver/rejeter; droits de désignation hérités du niveau 1                          |
| Administrateur niveau 3                                          | Toutes les fiches, états inclus                       | Oui                    | Oui par héritage  | Toutes, états et brouillons inclus   | Administration des fiches                           | Toutes les photos, archives remplacées incluses                                                   | Approuver/rejeter, désigner et configurer les profils                                 |
| Administrateur technique                                         | Aucun accès métier                                    | Non                    | Non               | Aucun accès métier                   | Non                                                 | Aucun accès, y compris aux archives                                                               | Gestion technique des comptes/admins uniquement                                       |

Une lecture générique d'animaux ne retourne que les animaux liés à une bergerie
approuvée. Les habilitations scoped ne s'appliquent qu'à leur `scopeId`.
L'identifiant de compte ayant créé une fiche ne confère pas à lui seul un accès
ultérieur à cette fiche. La hiérarchie des niveaux administratifs est héritée
vers le haut; l'administrateur technique ne fait pas partie de cette hiérarchie.
Les énumérations `status` et `role` des DTO sont strictement validées.

Les photos actives sont ordonnées photo principale d'abord, puis par date
d'ajout croissante. L'album conserve au plus 12 photos actives; remplacer une
photo archive la précédente sans supprimer son fichier ni compter cette archive
dans le plafond. La consultation des archives est réservée aux administrateurs
niveaux 1 à 3. La suppression physique et le réordonnancement manuel ne sont
pas exposés. Le stockage est local côté API et les imports sont convertis en
WebP.

La fiche généalogique inclut l'animal courant et jusqu'à trois niveaux
d'ancêtres. Les liens père/mère doivent respecter le sexe, les parents doivent
être nés avant l'enfant lorsque les dates sont connues, et les cycles ou un
quatrième niveau d'ancêtres sont refusés.

Les changements de bergerie d'un animal passent uniquement par
`POST /animals/:id/transfers`; cette mutation vérifie le propriétaire de la
bergerie source ou un rôle administrateur niveau 1+, conditionne la mise à jour
à l'appartenance observée et enregistre transfert et audit dans une transaction
sérialisable. Les attributions et révocations de rôles scoped sont auditées.

L'interface admin présente les parcours d'album, pedigree, transferts,
modération des brouillons et gestion des rôles scoped. L'API autorise la
consultation/recherche des comptes actifs et les mutations uniquement au
propriétaire principal ou aux administrateurs métier de niveau 1+. La
configuration dynamique des droits des profils administrateur (décisions 17
et 18) n'est pas implémentée; la hiérarchie et cette matrice demeurent
statiques. Les réponses aux décisions 17–18 sont validées; le travail sur les
profils reste donc dans le périmètre, pas une décision reportée.

Le précontrôle représentatif du 2026-12-01 n'a trouvé ni dump J2 assaini ni
archive photo. Les ressources Docker persistantes préexistantes ont été
laissées intactes; aucune migration représentative n'a été tentée. Il faut une
copie autorisée et anonymisée cohérente base/fichiers avant de poursuivre ces
tests.

La portée J3 mobile n'est pas exigée par les décisions validées; aucun écran ni
flux mobile J3 n'est implémenté.

## Justification des fichiers

- `package.json`, `package-lock.json` : workspaces npm, commandes racine, dépendances et résolution verrouillée.
- `tsconfig.base.json` : options TypeScript communes aux packages.

## Décisions J3.1 — habilitations dynamiques

- **Source de vérité API** : les permissions sont persistées en profils,
  modules, permissions atomiques et attributions de périmètre. Les écrans
  consultent l’API; ils ne constituent jamais l’autorité.
- **Adoption additive** : les rôles J1/J2/J3 existants restent synchronisés
  avec les huit profils J3.1. La migration J3.1 ne supprime ni ne modifie les
  attributions existantes.
- **Hiérarchie** : le Niveau 3 ne gère pas le profil technique; le Niveau 2
  ne peut pas élever ou modifier un Niveau 3 ou supérieur; une attribution
  supérieure à l’acteur est refusée.
- **Autosurélévation** : l’acteur ne peut pas modifier ses propres permissions
  ni s’attribuer indirectement un profil supérieur. Les opérations sensibles
  exigent confirmation et motif.
- **Périmètres** : les profils globaux, personnels, de bergerie,
  d’abonnement et vétérinaires restent distincts. Les opérations hors scope
  doivent être vérifiées côté service et API.
- **Nouvelle permission** : `PermissionService.registerCatalogModule()` ajoute
  un module/une permission sans attribution automatique. Toute permission
  nouvelle est visible dans la matrice mais accordée à aucun profil.
- **Audit** : modifications de matrice, attributions, révocations et refus
  sensibles utilisent un journal portant acteur, date, ancien/nouvel état,
  périmètre et motif.
- **État à la livraison** : les contrôleurs animaux, bergeries et fil utilisent
  le garde central. Les contrôleurs Louma, paiements, alertes, vétérinaires,
  Gestion, paramètres et audit n’ont pas encore de module dédié dans le dépôt.
- **Harmonisation J3 finale** : les services animaux et bergeries utilisent
  désormais `PermissionService` pour les droits atomiques. Les anciens grants
  restent des données de compatibilité/synchronisation, pas une autorité.
- **Règles métier conservées** : propriété, approbation, statut, périmètre,
  filiation, transfert, limite/photo et propriétaire principal restent des
  conditions indépendantes.
- **Permissions ajoutées** : les catalogues `ANIMAL_*` et `SHEEPFOLD_*`
  couvrent vue, création, modification, suppression, transfert, photos,
  membres et modération.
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
