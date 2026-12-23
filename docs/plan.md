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

### Fonctionnalités « nice to have » recommandées (à choisir)
1. **Tendances & corrélations personnelles** *(très apprécié)* : ex. « Durée moyenne : 29 jours », « Crampes fréquentes 1–2 jours avant les règles ». Simple, visuel, sans surcharge.
2. **Rappel « Règles dans 2 jours »** : une notification discrète avant l'arrivée prévue des règles pour ne jamais être prise par surprise.
3. **Mini-fiches sur chaque phase** : toucher une des 4 phases sur l'accueil ouvre une petite carte douce expliquant la phase (énergie, corps, conseils simples).
4. **Export PDF pour rendez-vous médical** : résumé propre des 6 derniers cycles, durées et symptômes récurrents.
5. **Tags personnalisés dans le journal** : possibilité d'ajouter ses propres symptômes ou notes rapides (ex. « Migraine », « Sport »).
6. **Widget Android** : afficher le jour du cycle ou le compte à rebours directement sur l'écran d'accueil du téléphone.
7. **Mode discret (icône / texte)** : personnaliser le texte des notifications (déjà prévu) et masquer les détails sur l'écran verrouillé.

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
