# Mini-site OVH — ScribeMD 9

Site vitrine statique (aucune dépendance externe) : présentation, téléchargements, dernière
version publiée, demande de lien de test cloud et **intégration GitHub** (dépôt, commits,
problèmes, statistiques publiques via l’API GitHub avec repli silencieux). Le mini-site source
est `MD9/v1/site/` ; il est publié sur OVH dans `/www/jeux/MD9/` et `/www/jeux/MD8/`.

## Fichiers

- `index.html` : page d’accueil (présentation, 6 tuiles de fonctions, téléchargements avec
  choix de version — la plus récente par défaut —, demande de lien de test).
- `fonctions.html` : page « Fonctions détaillées » (description complète des 6 tuiles +
  guide intégré et réglages), illustrée par de vraies captures de l’application.
- `screenshots/` : captures réelles prises depuis l’application web
  (`https://arts-vivants.fr/MD8-Cloud/`) — éditeur, palette de commandes, statistiques,
  export, relecteur, cloud, guide, réglages.
- `style.css`, `site.js` : styles et logique (liens, choix de version, formulaire).
- `config.js` : URLs à adapter après déploiement (`cloudUrl`, `appUrl`, `piUrl`, `github`, `downloads`).
- `manifest.webmanifest` : manifeste PWA (installation sur Android / iOS).
- `service-worker.js` : service worker (cache partiel hors ligne).
- `icons/` : icônes PWA (PNG + SVG) aux tailles 192×192 et 512×512 (standard + maskable).

## Déploiement OVH

1. Déployer le backend `server/` (par exemple dans `/MD8-Cloud/`) et créer le compte admin.
2. Adapter `config.js` :
   - `cloudUrl: '/MD8-Cloud'` (chemin du backend PHP sur le même domaine) ;
   - `appUrl: '/MD8/'` (application web) ;
   - `downloads.windows` etc. avec les URLs réelles des binaires (sinon « Bientôt disponible »).
3. Envoyer `site/*` dans `www/jeux/MD9/` par FTP (mêmes précautions que MD7 : chemins relatifs) ;
   la copie `www/jeux/MD8/` reçoit la même version pour les anciens liens. Le lien GitHub est
   configuré par `github` dans `config.js` (par défaut `https://github.com/fabienpalin-png/Scribe-MD9`).
4. Dans la console d'administration (`/MD8-Cloud/admin.php`), section **Demandes de test** :
   les demandes envoyées depuis le formulaire arrivent en file d'attente ; « Approuver » crée une
   invitation de 14 jours à envoyer (lien affiché) ou l'invitation peut être copiée.
5. Section **Publications / mises à jour** : publier version, build, notes et URL de téléchargement.
   Le mini-site et l'application (`update.php`, Pi prioritaire puis OVH en secours) lisent la
   version active. Un retour arrière vers un schéma plus ancien exige la case de confirmation.
