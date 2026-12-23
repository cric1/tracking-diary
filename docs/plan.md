# Recherche de fonctionnalités & Plan de développement

## 1. Recherche : quelles fonctionnalités font vraiment la différence?

D'après les retours d'utilisatrices sur Flo, Clue, Stardust et Drip, ce qui fidélise le plus tient en trois mots : **simplicité, fiabilité et vie privée** (zéro pub, zéro surcharge).

### Cœur de l'app (inclus dès la v1)
- **Accueil fidèle aux maquettes v2.7** : anneau des 4 phases, jour du cycle, bouton « Mes règles commencent » / « Fin des règles », bloc des 4 phases, prochaines règles, ovulation, raccourci symptômes, petit rappel pilule.
- **Prédictions intelligentes (moyenne pondérée)** : au lieu d'un cycle figé à 28 jours, l'algorithme donne plus de poids aux 3 à 6 derniers cycles, ignore les cycles exceptionnellement anormaux (stress/maladie) et ajuste l'ovulation à rebours depuis les prochaines règles estimées.
- **Calendrier multi-mois interactif** : couleur pleine pour les jours notés, pointillé pour les prédictions ; toucher un jour ouvre ou modifie le journal de cette journée.
- **Journal rapide du jour** : humeur, flux, douleurs + intensité, autres signes, note libre (tout enregistrable en quelques secondes).
- **Rappel pilule personnalisable** : heure réglable, rappel quotidien exact (`SCHEDULE_EXACT_ALARM` + `allowWhileIdle`), relance si non cochée, texte de notification discret, suivi optionnel de la plaquette (24 + 4 ou autre).
- **Vie privée & sauvegarde en ligne chiffrée** : aucun tracker ni pub, chiffrement sur le téléphone avant l'envoi, verrouillage par empreinte/code, export et suppression complète.

### Fonctionnalités retenues (confirmées)
1. **Prédictions intelligentes (WMA)** : moyenne pondérée sur les 3–6 derniers cycles + filtrage des cycles anormaux.
2. **Rappel « Règles dans 2 jours »** : notification discrète avant les règles prévues.
3. **Mini-fiches sur les 4 phases** : toucher une phase sur l'accueil ouvre une fiche douce et claire.
4. **Tendances personnelles** : durée moyenne, régularité et corrélations de symptômes (ex. crampes avant les règles).
5. **Widget Android** : afficher le jour du cycle et la phase sur l'écran d'accueil du téléphone.
6. **Mode « Règles en cours »** : suivi « Jour X des règles », bouton « Mes règles sont terminées » et accès 1 tap au flux.
7. **Rattrapage rapide des anciens cycles** : saisie facile de dates passées dans le calendrier.
8. **Rappel de renouvellement pilule** : alerte optionnelle quand il reste 3 comprimés.
9. **Choix de l'ambiance pastel** : Rose pâle (défaut), Vert sauge, Bleu pâle ou Jaune pâle.
10. **Démarrage express (30 secondes)** : 3 questions simples à la première ouverture.

### Ce qu'on évite volontairement
- Les dizaines d'écrans de configuration à l'ouverture (on démarre en 2–3 questions max).
- Les articles/flux sociaux envahissants, pop-ups et trackers publicitaires.

---

## 2. Choix technique pour Android

- **Stack : Vite + React + TypeScript + Capacitor (Android)**
  - **Fidélité visuelle 100 %** : nos maquettes HTML/CSS/SVG (polices `Fraunces` & `Plus Jakarta Sans` embarquées hors-ligne, anneau SVG, pastilles pastel) se traduisent au pixel près.
  - **Notifications Android fiables** : `@capacitor/local-notifications` avec `SCHEDULE_EXACT_ALARM`, `allowWhileIdle: true` et reprogrammation après redémarrage.
  - **Installation facile pour vous et vos proches** : build automatique d'un **APK Android** via **GitHub Actions** (puisque le SDK Android n'est pas installé localement ici), prêt à télécharger et installer directement sur vos téléphones.
- **Sauvegarde en ligne chiffrée (bout en bout)** :
  - Chiffrement AES-GCM côté téléphone (Web Crypto API) avec votre clé/phrase secrète avant tout envoi.
  - **Option A (recommandée si synchronisation entre appareils)** : Supabase (plan gratuit) pour stocker uniquement le bloc chiffré.
  - **Option B (zéro serveur)** : sauvegarde chiffrée vers Google Drive / fichier de sauvegarde chiffré restaurable en 1 clic.

---

## 3. Plan de réalisation par étapes

| Étape | Contenu | Livrable |
| --- | --- | --- |
| **1. Socle projet** | Initialisation Vite + React + TypeScript + Capacitor Android dans `/home/t3/projets/mon-cycle/app`, polices hors-ligne, thème & navigation 4 onglets + Réglages. | App navigable en local |
| **2. Moteur de cycle** | Calcul moyenne pondérée (WMA), détection des 4 phases, fenêtre fertile, historique des règles, stockage local + tests unitaires. | Algorithme testé et fiable |
| **3. Les 5 écrans (v2.7)** | Implémentation fidèle d'Accueil, Calendrier multi-mois, Journal du jour, Rappel pilule et Réglages (+ les « nice to have » retenus). | App complète interactive |
| **4. Android natif & rappels** | Permissions Android 13/14+, notifications exactes + relance 30 min + texte discret, verrouillage biométrique/PIN. | Rappels fiables sur Android |
| **5. Sauvegarde chiffrée** | Chiffrement AES-GCM local + sauvegarde/restauration en ligne + export/import. | Données protégées et récupérables |
| **6. Build APK & livraison** | Workflow GitHub Actions pour générer l'APK signé + guide d'installation pour vous et vos proches. | APK Android prêt à installer |
