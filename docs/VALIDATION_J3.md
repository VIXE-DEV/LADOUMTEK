# Validation des décisions J3

Ce fichier conserve les décisions recueillies avant l'implémentation de J3.
Les réponses validées fixent le périmètre API J3 et confirment qu'aucune
extension mobile J3 n'est demandée.

## Question 1 — Champs de la fiche mouton

Le dépôt documente actuellement pour un animal : boucle, nom, sexe et date de
naissance. Le rapport de Phase 0 recommande de ne pas inventer d'autres champs
métier et de limiter l'historique à l'audit des changements J3.

**Réponse :** Champs documentés uniquement (boucle, nom, sexe, date de
naissance) + historique d'audit des changements J3.

## Question 2 — Sens de « modèle » de bergerie

**Réponse :** « ignore » — question ignorée; décision non précisée.

## Question 3 — Informations d'adresse de la bergerie

**Réponse :** Adresse libre.

## Question 4 — Identifiant externe de la bergerie

**Réponse :** Non.

## Question 5 — Définition des quatre générations

**Réponse :** Non; la génération courante est incluse, donc le pedigree
présente au plus trois niveaux d'ancêtres.

## Question 6 — Bergerie des parents

**Réponse :** Autoriser les liens entre bergeries; la généalogie n'est pas liée
à une bergerie.

## Question 7 — Cohérence du sexe des parents

**Réponse :** Le sexe est obligatoire sur la fiche mouton. La règle père=mâle /
mère=femelle reste à confirmer.

## Question 8 — Correspondance père/mère et sexe

**Réponse :** Oui; père mâle et mère femelle.

## Question 9 — Chronologie des dates de naissance

**Réponse :** Oui; le parent doit être né strictement avant l'enfant lorsque les
deux dates sont connues.

## Question 10 — Doublon exact de bergerie

**Réponse :** Avertir et permettre de continuer; signaler le doublon à
l'administrateur lors de la validation. Les critères de similarité doivent
inclure le nom du propriétaire.

## Question 11 — Similarités non exactes

**Réponse :** Avertir et permettre de continuer.

## Question 12 — Normalisation pour la comparaison

**Réponse :** Unicode NFKC, sans distinction majuscules/minuscules, espaces
périphériques supprimés, espaces consécutifs réduits et accents ignorés.

## Question 13 — Seuil de détection des similarités

**Réponse :** Le seuil de trois caractères s'applique au nom de la bergerie et
au nom du propriétaire; l'un ou l'autre peut déclencher une similarité.

## Question 14 — Rôles autorisés à approuver ou rejeter

**Réponse :** Administrateur niveau 2.

## Question 15 — Exclusivité du rôle décisionnaire

**Réponse :** Les rôles administrateur sont hiérarchiques : le niveau 1 est le
plus faible, le niveau 3 le plus fort; les niveaux supérieurs héritent des
droits inférieurs. L'administrateur technique est limité à la création des
administrateurs. Les profils administrateur restent paramétrables.

## Question 16 — Application de la hiérarchie aux décisions

**Réponse :** Oui; niveau 2 autorisé, niveau 3 autorisé par héritage, niveau 1
et administrateur technique non autorisés.

## Question 17 — Portée des profils administrateur paramétrables

**Réponse :** Les droits sont modifiables depuis l'interface d'administration.

## Question 18 — Qui peut configurer les profils administrateur ?

**Réponse :** `ADMIN_LEVEL_3` uniquement.

## Question 19 — Accès public aux fiches approuvées

**Réponse :** Sans compte, aucun accès aux fiches approuvées : seul le fil d'actualité
est public. Les fiches approuvées sont réservées aux utilisateurs connectés.

## Question 20 — Création d'une fiche de bergerie

**Réponse :** Tout utilisateur connecté peut créer une fiche de bergerie.

## Question 21 — Approbation initiale

**Réponse :** Toute création de fiche de bergerie est soumise à approbation avant
publication aux utilisateurs connectés.

## Question 22 — Propriété et copropriétaires

**Réponse :** Le créateur est propriétaire principal par défaut. Il peut désigner
des copropriétaires parmi les comptes abonnés. L'administrateur peut modifier
le propriétaire principal. Le propriétaire principal peut modifier les
copropriétaires. Le propriétaire principal obtient le rôle administrateur/
gestionnaire de bergerie.

## Question 23 — Modification des fiches approuvées

**Réponse :** Après approbation, le propriétaire principal et les
copropriétaires peuvent modifier la fiche de bergerie.

## Question 24 — Approbation des modifications

**Réponse :** Les modifications approuvées produisent un brouillon visible aux
propriétaires. Une modification devient visible après approbation
administrative.

## Question 25 — Association mouton-bergerie et transferts

**Réponse :** Un mouton appartient à une seule bergerie à la fois. Il peut être
transféré par le propriétaire de bergerie ou un administrateur niveau 1.
L'historique des transferts est affiché sur la fiche du mouton.

## Question 26 — Création des fiches mouton

**Réponse :** Le propriétaire principal, les copropriétaires et tous les
gestionnaires désignés de la bergerie peuvent créer une fiche mouton.

## Question 27 — Modification des fiches mouton

**Réponse :** Le propriétaire principal, les copropriétaires et les gestionnaires
désignés peuvent modifier les champs autorisés de la fiche mouton. Seul le
propriétaire ou l'administrateur niveau 1 peut réaliser un transfert; les
gestionnaires n'ont pas ce droit.

## Question 28 — Accès des vétérinaires

**Réponse :** Les vétérinaires désignés ont un accès en lecture seule aux
moutons de la bergerie.

## Question 29 — Désignation des rôles scoped

**Réponse :** Le propriétaire principal peut désigner des copropriétaires, des
gestionnaires et des vétérinaires. L'administrateur niveau 1 peut également
effectuer ces désignations.

## Question 30 — Stockage des photos

**Réponse :** Système de fichiers local côté API.

## Question 31 — Formats et limites des photos

**Réponse :** Formats autorisés : JPEG, PNG et WebP. Taille maximale de 5 Mo par
fichier. Mettre en place une conversion lors de l'import pour adapter la taille
du fichier. Maximum de 12 photos par fiche mouton.

## Question 32 — Visibilité des photos

**Réponse :** Les photos suivent exactement les mêmes règles d'accès que la
fiche mouton correspondante.

## Question 33 — Métadonnées des photos

**Réponse :** Chaque photo conserve sa date d'ajout, sa légende, le compte ayant
réalisé l'import, son statut de photo principale, son URL ou chemin de stockage
et le numéro de série du mouton associé.

## Question 34 — Remplacement d'une photo et conservation

**Réponse :** À la limite de 12 photos actives par mouton, un utilisateur
habilité peut remplacer une photo existante. Le nouvel import reçoit ses
propres métadonnées. Le fichier remplacé reste stocké et consultable dans
l'application par les administrateurs pour permettre une sauvegarde hors
application; les versions remplacées ne comptent pas dans les 12 photos
actives.

## Question 35 — Portée mobile J3

**Réponse :** Aucune exigence d'extension mobile J3 n'est validée. Ne pas
modifier l'application mobile pour J3.

## État de livraison et preuves

| État                                      | Éléments                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Livré**                                 | Interfaces admin album/pedigree/transferts, états et modération des brouillons de bergerie, gestion scoped des rôles au propriétaire et administrateurs autorisés; tests UI/API des limites, erreurs, états et accès refusés.              |
| **Partiel — périmètre validé**            | Décisions 17–18 confirment la configuration dynamique des droits/profils administrateur; celle-ci n'est pas implémentée et reste un blocage.                                                                                               |
| **Livré, fixture synthétique uniquement** | Tests J2→J3, conservation de compte/publication/animal, et restauration DB + fichiers photo dans d'autres cibles PostgreSQL jetables avec contrôle des relations/métadonnées et checksum photo.                                            |
| **Bloqué au précontrôle du 2026-12-01**   | Aucun dump/backup ni fichier photo dans le dépôt; stockage photo par défaut absent, `DATABASE_URL` et `ANIMAL_PHOTO_DIR` absentes. L'assainissement représentatif ne peut pas être vérifié; seul le runner synthétique isolé est confirmé. |
| **Ressources persistantes préexistantes** | Docker a listé `ladoumtek-db-1` arrêté et `ladoumtek_postgres_data`; aucun n'a été démarré, monté, inspecté ou modifié.                                                                                                                    |
| **Non testé**                             | Retour J3→J2 (aucun script inverse); parcours e2e navigateur et reprise en environnement réel.                                                                                                                                             |
| **Absent, conformément à la décision 35** | Extension mobile J3; aucun fichier mobile n'a été changé.                                                                                                                                                                                  |

Validations locales exécutées sur le code : `npm test` (89 réussis, 4 tests
PostgreSQL conditionnels sautés hors runner isolé), puis le `2026-12-01`
`npm run test:postgres:j3` a été relancé avec un mot de passe jetable généré
(temporaire hors des fichiers) : 2 suites et 4 tests réussis, avec migrations
J1/J2/J3 et restauration synthétique DB/photos vérifiée. Les anciennes validations
`npm run build`, `npm run typecheck`, `npm run lint`,
`npm run format:check`, Prisma validate, `expo config --type public`,
`npm audit --omit=dev` (0 vulnérabilité) et `git diff --check`.
Ces résultats ne prouvent pas la représentativité. Aucune suite n'a été
relancée et aucun runner ou stockage temporaire n'a été créé pendant le
précontrôle du 2026-12-01.

Le runner PostgreSQL isolé utilise désormais un mot de passe aléatoire généré
pour chaque exécution avec `openssl rand -hex 32`; il n'est ni écrit dans le
dépôt ni affiché dans les journaux. La relance du 2026-12-01 a créé uniquement
des ressources Docker, bases et fichiers temporaires supprimés par le nettoyage
automatique.

Les migrations J3 n'ont pas de script inverse. Une reprise vers J2 exige la
restauration complète d'une sauvegarde pré-J3 de la base et des fichiers photo;
voir la procédure concrète et ses pertes possibles dans
[`RAPPORT_J3.md`](./RAPPORT_J3.md). La validation sur fixture synthétique ne
permet pas de conclure sur une copie représentative.

## Validation J3.1

- **Synthétique** : migrations J1/J2/J3/J3.1 sur cible PostgreSQL jetable,
  tests unitaires et tests HTTP ciblés, seed, profils, permissions, scopes,
  journal et intégrité des relations.
- **Protégé API** : animaux, bergeries et fil utilisent le garde central.
- **Catalogue uniquement** : Louma, paiements, alertes, vétérinaires, Gestion,
  paramètres et audit ne disposent pas de contrôleur métier dédié.
- **Représentatif** : non vérifié sans copie sauvegardée/anonymisée.
- **Point bloqué** : recette navigateur complète et copie base/fichiers réelle.
- **Rollback** : restauration complète pré-J3.1 sur copie jetable; aucune
  suppression des migrations J1/J2/J3 existantes.
