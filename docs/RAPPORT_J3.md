# Rapport J3 — autorisations, bergeries, généalogie et photos

Date de validation : 2026-12-01.

## Résumé exécutif

Les parcours admin d'album photo, pedigree, transferts, modération des brouillons
et gestion des rôles scoped sont implémentés. Les tests UI/API et une migration
PostgreSQL isolée ont été exécutés. Le cycle J2→J3 et sauvegarde/restauration
DB + fichiers photo a réussi sur des données synthétiques, sans volume Docker
persistant.

La copie représentative assainie demandée n'était pas disponible dans le dépôt
ou l'environnement; la validation réalisée sur fixture synthétique ne la
remplace pas. La configuration dynamique des droits des profils administrateur
reste partielle. L'extension mobile J3 n'est pas exigée et n'a pas été modifiée.
Aucun commit, push, PR ni accès à une base persistante n'a été effectué. Le
runner PostgreSQL isolé a été relancé le 2026-12-01 avec succès après remplacement
de son mot de passe fixe par une valeur temporaire aléatoire.

## Précontrôle représentatif — 2026-12-01

La recherche en lecture seule du dépôt n'a trouvé aucun dump PostgreSQL, aucune
archive de sauvegarde et aucun fichier image/photo associé. `apps/api/uploads`
est absent; `ANIMAL_PHOTO_DIR` et `DATABASE_URL` ne sont pas configurées dans
l'environnement du processus. Il n'existe donc aucun contenu dont je puisse
confirmer l'anonymisation des noms, coordonnées, emails, numéros ou secrets.
Les chemins externes non déclarés n'ont pas été parcourus.

Docker signale un conteneur `ladoumtek-db-1` arrêté et un volume persistant
`ladoumtek_postgres_data` préexistant. Ils n'ont pas été démarrés, montés,
inspectés ou modifiés. Le runner isolé n'a pas été exécuté et aucun conteneur,
volume, base temporaire ou fichier de test n'a été créé pendant ce précontrôle.
Le mot de passe de test était initialement fixe dans le script; il a depuis été
remplacé par une valeur générée avec `openssl rand -hex 32` pour chaque exécution,
sans écriture dans un fichier ni affichage dans les journaux.

**Étapes migration et restauration représentatives bloquées.** Il faut fournir
une sauvegarde J2 PostgreSQL représentative et assainie ainsi qu'une archive
cohérente du stockage photo, avec un manifeste non sensible décrivant le
périmètre et les compteurs avant anonymisation. Ces deux éléments doivent
préserver les relations nécessaires et ne contenir aucun secret ou donnée
directement identifiante. La confidentialité ne peut pas être attestée avant
leur réception et vérification. La fixture synthétique déjà testée est une
preuve technique distincte, pas une preuve de représentativité.

Les décisions 17–18 confirment que la configuration dynamique des profils
administrateur appartient au périmètre validé. Elle reste non implémentée; elle
n'a pas été modifiée ni présentée comme validée dans ce précontrôle.

## État par exigence

| État          | Périmètre                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Livré**     | Autorisations API sur les routes de lecture/écriture; rôles scoped; visibilité selon approbation; transferts atomiques, audit et historique; album photo avec plafond de 12, remplacement, stockage et accès contrôlé; pedigree quatre générations; modération des bergeries/doublons; interfaces admin photo, pedigree, transferts, modération et rôles scoped; sauvegarde/restauration synthétique en bases isolées. |
| **Partiel**   | Configuration dynamique des droits/profils administrateur prévue aux décisions 17–18 mais non implémentée; la hiérarchie et la matrice restent statiques. Validation de migration avec copie représentative assainie en attente d'un snapshot autorisé.                                                                                                                                                                |
| **Absent**    | Extension mobile J3, non exigée et non commencée. Suppression physique de photos et réordonnancement manuel, non prévus dans les décisions validées.                                                                                                                                                                                                                                                                   |
| **Non testé** | Déploiement ou retour arrière en production; restauration d'un snapshot représentatif assaini; parcours e2e dans un navigateur réel; charge/concurrence multi-instance. Aucune donnée de production n'a été consultée.                                                                                                                                                                                                 |

## Autorisations et transferts

Le contournement identifié était la modification de `sheepfoldId` par le
chemin général `PATCH /animals/:id`. Le champ a été retiré du DTO de mise à
jour : le déplacement passe désormais par `POST /animals/:id/transfers`.
Cette route exige une session valide; seuls le propriétaire principal de la
bergerie source et les administrateurs de niveau 1 ou supérieur peuvent
transférer. L'opération vérifie la destination, met à jour l'appartenance de
façon conditionnelle et enregistre transfert et audit dans une transaction
sérialisable. Les relations généalogiques et les photos ne sont pas supprimées
par le transfert.

Les autres routes animales et de bergerie vérifient également la session, le
rôle, le statut de la fiche et la propriété/l'appartenance requises. Une
ressource hors portée est masquée en 404. L'administrateur technique ne reçoit
aucun droit métier implicite.

Les tests HTTP couvrent la session absente ou révoquée, le rôle et la bergerie
incorrects, le chemin de mutation générique, la ressource inexistante et un
transfert autorisé. Les tests PostgreSQL couvrent les rôles scoped, les états
de bergerie, la hiérarchie de modération, les transferts autorisés/refusés,
l'historique, l'audit et la conservation des relations.

La matrice complète rôle/action, y compris les routes de lecture et les photos,
est maintenue dans [DECISIONS.md](../DECISIONS.md).

## Photos, généalogie et modération

- L'album accepte JPEG, PNG et WebP jusqu'à 5 Mo; les imports sont convertis en
  WebP et stockés sur le système de fichiers de l'API.
- Il y a au plus 12 photos actives par animal. Un remplacement archive l'ancien
  enregistrement et conserve son fichier; seuls les administrateurs niveaux 1
  à 3 peuvent consulter ces versions remplacées pour sauvegarde.
- Les photos actives sont triées par photo principale, puis par date d'ajout.
  La suppression physique et le réordonnancement manuel ne sont pas exposés.
- L'admin permet les opérations ci-dessus selon les capacités renvoyées par
  l'API; les erreurs d'API sont affichées. Le panneau des rôles scoped est
  visible au propriétaire principal et aux administrateurs métier de niveau
  1+, tandis que l'API garde le contrôle d'autorisation final.
- Les tests UI JSDOM couvrent les rôles sans accès, erreurs d'API, le plafond
  et remplacement photo, historique de transfert, états de brouillon et
  approbation/rejet. Ils ne constituent pas des tests e2e navigateur.
- Le pedigree comprend l'animal et au plus trois générations d'ancêtres. Les
  contrôles couvrent sexe des parents, chronologie connue, cycles et profondeur.
- Les créations/modifications de bergerie passent par la modération. Les
  similarités de nom de bergerie ou de nom du propriétaire préviennent
  l'administrateur sans bloquer la soumission.

## Migrations et données J2

Le script `npm run test:postgres:j3` démarre `postgis/postgis:16-3.4` avec
`--rm`, publie le port uniquement sur loopback et n'attache aucun volume de
données. Il applique J1/J2, charge `scripts/j3-sanitized-j2-fixture.sql` dans
la base source, en fait un dump, le restaure dans la base cible, déploie les
trois migrations J3 et exécute les suites PostgreSQL. Il vérifie ensuite un
jeu J3 synthétique avec liens bergerie/pedigree, brouillon, audit, transfert
et métadonnées photo, sauvegarde cette base et son répertoire photo, puis
restaure les deux sauvegardes dans une autre base et un autre répertoire
jetables. Le contrôle final compare les données/relations ciblées et le SHA-256
du fichier photo. Le conteneur est arrêté et supprimé par un `trap`.

Le test J2 vérifie que le compte propriétaire, la fiche animale et la
publication témoin sont conservés; l'animal conserve son `ownerAccountId`
J2. Les champs J3 de bergerie et de généalogie sont nuls au point de contrôle
immédiatement après migration, puis une fixture J3 synthétique ajoute les
relations pour tester sauvegarde/restauration. Ce test prouve le mécanisme sur
un exemple synthétique, pas sur une copie représentative assainie ni sur des
données de production. Aucun snapshot de cette nature n'étant disponible, ce
critère demeure bloqué.

## Plan de retour arrière et limites

Les migrations J3 ne contiennent **aucun script inverse**. Elles ne sont pas
réversibles par une opération `down`, et supprimer les nouvelles tables n'est
pas une procédure de retour. Un retour à J2 requiert une restauration complète
de la base **et** des fichiers sauvegardés avant le déploiement J3.

### Procédure de sauvegarde

1. Choisir et protéger un répertoire de sauvegarde avec espace suffisant et
   permissions restreintes; enregistrer l'heure UTC et la version de
   l'application.
2. Suspendre les écritures (arrêt contrôlé de l'API ou mode maintenance) afin
   que dump et fichiers correspondent au même point de cohérence.
3. Créer un dump PostgreSQL complet et une archive séparée du chemin configuré
   par `ANIMAL_PHOTO_DIR` (par défaut `apps/api/uploads` depuis le répertoire
   de travail de l'API). Exemple à adapter à l'environnement :

   ```sh
   pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" > database.dump
   tar -C "$ANIMAL_PHOTO_DIR" -czf animal-photos.tar.gz .
   sha256sum database.dump animal-photos.tar.gz > SHA256SUMS
   ```

4. Protéger les archives comme des données sensibles, copier les deux fichiers
   vers un stockage de sauvegarde distinct, puis vérifier leur intégrité avec
   `sha256sum -c SHA256SUMS`. Ne pas considérer le dump seul comme une
   sauvegarde des photos.

### Procédure de restauration et de reprise

1. Restaurer d'abord dans une nouvelle base PostgreSQL isolée, avec une
   version compatible de PostgreSQL/PostGIS; ne pas écraser la base source.
   Exemple :

   ```sh
   createdb "$RESTORE_DATABASE"
   pg_restore --no-owner --no-acl --dbname="$RESTORE_DATABASE" database.dump
   mkdir -p "$RESTORE_PHOTO_DIR"
   tar -xzf animal-photos.tar.gz -C "$RESTORE_PHOTO_DIR"
   ```

2. Configurer `DATABASE_URL` et `ANIMAL_PHOTO_DIR` de l'application de
   vérification vers ces seules cibles isolées. Vérifier le statut Prisma,
   les comptes et fiches ciblés, les clés/relations, les enregistrements photo
   et la présence/checksum des fichiers référencés.
3. Pour revenir à J2, restaurer **ensemble** le dump complet pré-J3 et
   l'archive de fichiers correspondante dans des cibles neuves, puis démarrer
   une version applicative J2 et vérifier avant bascule. Ne pas lancer les
   migrations J3 sur ces cibles et ne pas supprimer des tables en place.
4. Si les écritures postérieures à la sauvegarde doivent être préservées, la
   restauration complète les perd; rester sur J3 ou préparer une migration de
   données spécifique, testée séparément.

Ne pas exécuter ces exemples avec des identifiants de production vers une cible
non confirmée. La restauration exécutée pour ce rapport a utilisé uniquement
les bases jetables du script; elle ne valide pas les permissions, l'ordonnanceur
ou le stockage d'une installation réelle.

Sans sauvegarde pré-J3, un retour au schéma J2 ferait perdre les
fiches, brouillons, audits et décisions de bergerie, les transferts et audits
animaliers, les liens de bergerie et de généalogie, les photos et leurs
métadonnées, ainsi que les grants scoped créés en J3. Les fichiers photo sont
stockés indépendamment : un retour DB sans sauvegarde/restauration du stockage
peut rendre des photos inaccessibles; un stockage conservé après restauration
pré-J3 peut contenir des fichiers orphelins. Les écritures J3 effectuées après
la date de la sauvegarde restaurée sont également perdues.

Le retour J3→J2 n'a pas été exécuté. La restauration de sauvegarde J3 vers une
autre base jetable, avec extraction du stockage photo, a été exécutée et
vérifiée; elle ne simule pas une reprise applicative J2.

## Validations exécutées

Les résultats ci-dessous sont les validations antérieures sur le code et sur
une fixture synthétique. Ils ne valident pas une migration représentative. Au
précontrôle du 2026-12-01, aucune suite n'a été relancée, aucun runner n'a été
démarré et aucune base ou donnée temporaire n'a été créée.

| Commande                                                              | Résultat                                                                                                                                                                     |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run format:check`                                                | Réussi; tous les fichiers contrôlés sont formatés                                                                                                                            |
| `npm run lint`                                                        | Réussi sans erreur ni avertissement                                                                                                                                          |
| `npm run typecheck`                                                   | Réussi pour admin, API, mobile et shared                                                                                                                                     |
| `npm test`                                                            | 12 suites réussies, 89 tests réussis; 2 suites/4 tests PostgreSQL conditionnels sautés hors du runner jetable                                                                |
| `npm run build`                                                       | Réussi pour admin, API et shared; mobile n'a pas de script build                                                                                                             |
| `npm exec --workspace=@ladoumtek/api -- prisma validate --schema ...` | Réussi                                                                                                                                                                       |
| `npm run test:postgres:j3`                                            | 2 suites, 4 tests réussis sur PostgreSQL/PostGIS jetable; mot de passe temporaire aléatoire; migrations J1/J2/J3, fixture J2 conservée et restauration DB + photos cohérente |
| `npm exec --workspace=@ladoumtek/mobile -- expo config --type public` | Réussi; configuration Expo résolue, sans changement mobile                                                                                                                   |
| `npm audit --omit=dev`                                                | 0 vulnérabilité                                                                                                                                                              |
| `git diff --check`                                                    | Réussi                                                                                                                                                                       |
| `docker ps` après le test                                             | Aucun conteneur jetable restant                                                                                                                                              |

## Blocages et recommandation

Avant de déclarer J3 entièrement terminé, il reste à :

- implémenter ou revoir avec le propriétaire de spécification la configuration
  dynamique des droits des profils administrateur (décisions 17–18);
- répéter migration et restauration à partir d'une copie J2 représentative
  assainie, fournie et autorisée, dans des bases et un stockage photo jetables;
- effectuer une recette e2e navigateur et établir l'exploitation réelle des
  sauvegardes sans utiliser de données de production dans cette validation.

Recommandation : poursuivre ces éléments bloquants avant tout commit. La
restauration synthétique et les validations locales sont positives, mais ne
remplacent pas la copie représentative demandée. Aucun commit, push ou PR n'a
été créé.

## Extension J3.1 — habilitations dynamiques

La branche `j3-dynamic-permissions` contient un socle J3.1 partiel mais
exécutable :

- migration additive des modules, permissions, profils, attributions,
  périmètres et audit;
- garde NestJS basé sur les permissions atomiques;
- matrice `/permissions` consultable/modifiable par Niveau 3 ou profil
  technique autorisé;
- attribution/révocation de profils via `/api/admin/permissions/accounts/:id/profiles`;
- tests unitaires spécifiques du calcul, des périmètres, de l’audit et de
  l’autosurélévation.

Les contrôleurs `animals`, `sheepfolds` et `feed` exposent désormais des
décorateurs de permission dynamiques. Les anciens services restent toutefois
présents et appliquent aussi leurs rôles J3 historiques; une modification
future de matrice peut donc bloquer immédiatement une route sans être garantie
comme seule source de la portée métier jusqu’à remplacement intégral de ces
services.

Les modules Louma, paiements, alertes, vétérinaires, Gestion, paramètres et
audit n’ont pas de contrôleurs dédiés dans le dépôt actuel. Ils restent des
entrées de catalogue utilisables, pas des endpoints implémentés.

Le test PostgreSQL J3 doit être relancé après toute modification finale de
migration. Aucun conteneur persistant n’est arrêté ou modifié; seules les
cibles jetables prévues par le script sont autorisées.

## Harmonisation finale des autorisations

- Les services animaux demandent `ANIMAL_*`, `ANIMAL_PHOTO_*` et les
  permissions Louma/transfert au service central.
- Les services bergeries demandent `SHEEPFOLD_*` au service central.
- Les anciennes autorisations basées sur les rôles ne sont plus utilisées comme
  source principale pour les opérations harmonisées.
- Les anciens grants restent présents pour compatibilité J3 et synchronisation.
- Les permissions `ANIMAL_DELETE`, `ANIMAL_PHOTO_DELETE` et
  `SHEEPFOLD_DELETE` restent cataloguées sans endpoint métier actuel.
- Louma, paiements, alertes, vétérinaires, Module Gestion, paramètres et audit
  restent `Catalogue uniquement`.
