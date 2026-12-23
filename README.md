# Tracking Diary

App Android de suivi du cycle menstruel, en français, au style pastel doux et épuré.

## Fonctionnalités
- **Accueil** : anneau des 4 phases (Règles, Folliculaire, Ovulation, Lutéale), jour du cycle, mode « Règles en cours », mini-fiches cliquables sur chaque phase, prochaines règles, ovulation, raccourci symptômes, tendances personnelles et rappel pilule discret.
- **Prédictions intelligentes** : moyenne pondérée (WMA) sur les 6 derniers cycles avec filtrage des cycles anormaux.
- **Calendrier multi-mois** : jours notés (couleur pleine) vs prédictions (pointillé), rattrapage rapide des anciens cycles, accès au journal de n'importe quel jour.
- **Journal du jour** : humeur, flux, douleurs + intensité, autres signes, note personnelle.
- **Rappel pilule personnalisable** : heure réglable, rappel quotidien exact Android (`SCHEDULE_EXACT_ALARM` + `allowWhileIdle`), relance 30 min, notification discrète, rappel de renouvellement (3 comprimés restants), suivi discret de plaquette (24 + 4).
- **Widget Android** : affiche le jour du cycle, la phase et le compte à rebours sur l'écran d'accueil.
- **Ambiances pastel** : Rose pâle, Vert sauge, Bleu pâle ou Jaune pâle.
- **Vie privée** : zéro pub, zéro tracker, sauvegarde chiffrée AES-256-GCM sur l'appareil avant export.

## Développement local
```bash
cd app
npm install
npm test        # Tests unitaires du moteur de cycle
npm run dev     # Aperçu web local
npm run build   # Build de production
```

## Générer l'APK Android
Le workflow GitHub Actions [build-apk.yml](.github/workflows/build-apk.yml) compile automatiquement l'APK (`tracking-diary-android-apk`) à chaque push sur `main` ou manuellement depuis l'onglet **Actions** de GitHub.
