# Tracking Diary

App Android de suivi du cycle menstruel, en français, au style pastel doux et épuré.

## Fonctionnalités
- **Accueil** : anneau des phases, jour du cycle réel (retards compris), début et fin des règles en un geste avec annulation, flux du jour, prochaines règles et fourchette estimée.
- **Prédictions** : moyenne pondérée des 6 derniers cycles, cycles aberrants écartés. L'ovulation est masquée par défaut avec la pilule.
- **Calendrier** : jours notés (plein) et prévus (pointillé), correction de n'importe quel jour passé, ajout d'anciennes règles.
- **Journal** : humeur, flux, douleurs et intensité, signes (dont personnalisés), note, recherche.
- **Pilule** : plaquettes 21+7, 24+4 ou 28, alarme qui sonne et vibre jusqu'à la réponse (ou simple notification), boutons « C'est fait » et « Dans 10 min », relance si rien n'est coché, renouvellement, prises sur 3 mois.
- **Analyses** : durée des cycles, symptômes par phase, repères FIGO à mentionner à un professionnel, résumé à partager pour un rendez-vous.
- **Widget Android** : jour du cycle et compte à rebours, à jour même si l'app reste fermée.
- **Vie privée** : aucune publicité, aucun traceur, code à 4 chiffres ou empreinte, sauvegarde chiffrée AES-256-GCM. La seule connexion est la recherche de mise à jour sur GitHub.

Les estimations ne sont ni un avis médical ni un moyen de contraception.

## Développement
```bash
cd app
npm install
npm test        # moteur de cycle, sauvegardes, rappels, mises à jour
npm run dev     # aperçu web
npm run build
```

## Publication
Deux workflows séparés, déclenchés par un push sur `main` :

| Workflow | Quand | Ce qu'il fait |
| --- | --- | --- |
| [ota.yml](.github/workflows/ota.yml) | code web modifié | tests, bundle versionné avec somme SHA-256, GitHub Pages |
| [apk.yml](.github/workflows/apk.yml) | `app/android`, config Capacitor ou dépendances modifiées, ou lancement manuel | APK publié dans les Releases |

La version est `1.1.<nombre de commits>`. L'app télécharge une mise à jour à l'ouverture, vérifie sa somme et l'active en arrière-plan. Si la nouvelle version ne démarre pas, la précédente revient.

Quand un nouvel APK est nécessaire, l'app le propose et l'installe elle-même depuis les Releases (`ApkInstaller.java`, `updater/apk.ts`), après vérification de la somme SHA-256. Android exige une fois « Autoriser cette source ». Pour l'éviter, tout ce qui peut l'être est décidé côté web : textes, délais, durée, vibration et sonnerie de l'alarme (`PillAlarm.configure`), et textes du widget (`widget_summary.days["AAAA-MM-JJ"]` avec `label`, `day`, `phase`, `next`).

**Règle importante :** un bundle OTA arrive aussi sur les anciens APK. Tout nouveau plugin natif doit donc avoir une solution de repli quand il est absent.

### Signature
Android n'installe un APK par-dessus un autre que s'ils sont signés avec la même clé. Lancez une seule fois `scripts/creer-cle-signature.sh`, puis gardez le dossier créé en lieu sûr. Sans ces secrets, `apk.yml` vérifie que l'APK compile, mais ne le publie pas.

Le premier APK signé avec la clé permanente exige de désinstaller l'ancien : **faire une sauvegarde dans l'app avant**.
