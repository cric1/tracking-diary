# Recherche

## Cycle et prédictions

- Sur 612 613 cycles ovulatoires, la durée moyenne est de 29,3 jours et environ 13 % seulement durent 28 jours. La phase folliculaire dure en moyenne 16,9 jours et la phase lutéale 12,4 jours, avec de grands écarts (7 à 17 jours). [Bull et coll., 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6710244) (étude financée par Natural Cycles).
- Décision : compter l'ovulation à rebours depuis les prochaines règles prévues, à partir des cycles notés, et non au « jour 14 ». Toujours l'afficher comme une estimation. L'app n'est pas un moyen de contraception.

## Mode pilule

- Sous contraception hormonale combinée, le saignement est un saignement de retrait et non de vraies règles. Il peut continuer dans les 4 premiers jours de la plaquette suivante. [Revue, PMC9369460](https://pmc.ncbi.nlm.nih.gov/articles/PMC9369460)
- Décision : pas d'ovulation prédite dans ce mode. Le saignement prévu se base sur les plaquettes précédentes.
- Une plaquette 24 + 4 peut être combinée ou à progestatif seul (drospirénone). Les consignes en cas d'oubli diffèrent. [Association des pharmaciens du Canada](https://www.pharmacists.ca/cpha-fr/assets/File/SRH/SRH_Contraceptive-missed-doses_FR.pdf)
- Décision : ne pas afficher de consigne d'oubli tant que la marque n'est pas connue. Renvoyer au feuillet et à la pharmacie.

## Interface

- Une critique de Flo apprécie le compte à rebours et demande le jour du cycle, la phase et un cercle dès l'accueil. Elle reproche environ 70 écrans de configuration et trop de contenu. [Pratt IXD](https://ixd.prattsi.org/2025/09/design-critique-flo-ios-app/)
- Clue montre les règles notées en rouge et les règles prévues en rose pâle. [Aide de Clue](https://support.helloclue.com/hc/en-us/articles/16700928949405-Why-is-Clue-showing-a-longer-period-than-what-I-tracked)
- Décision : couleur pleine pour ce qui est noté, pointillé pour ce qui est prévu.

## Rappels Android

- Depuis Android 14, l'autorisation SCHEDULE_EXACT_ALARM n'est plus accordée d'office aux nouvelles installations. [Android](https://developer.android.com/about/versions/14/changes/schedule-exact-alarms)
- Des gens rapportent des notifications perdues sur Samsung lorsque l'app reste fermée (témoignages, non confirmés). [Forum Ionic](https://forum.ionicframework.com/t/android-capacitor-local-notifications-issues-scheduled-notifications-are-not-delivered-if-the-app-has-been-closed-for-more-than-2-hours/235387)
- Décision : demander l'autorisation à la première activation, programmer chaque jour séparément, reprogrammer après un redémarrage, tester sur le vrai téléphone.

## Vie privée et sauvegarde

- La FTC a conclu une entente avec Flo, accusée d'avoir partagé des données de santé avec des tiers, dont Facebook. [FTC](https://www.consumer.ftc.gov/blog/2021/01/does-your-health-app-protect-your-sensitive-info)
- Décision : aucun outil de suivi ni publicité, chiffrement avant l'envoi.
- La sauvegarde intégrée d'Android offre 25 Mo par app et un chiffrement de bout en bout dès Android 9 avec un verrouillage d'écran. [Android](https://developer.android.com/identity/data/autobackup)
- À vérifier : la restauration d'une app installée par APK, hors Play Store.

## À décider

1. Style d'accueil : ruban, fanions ou fleur.
2. Copie de sécurité seulement, ou synchronisation entre appareils.
3. Nom de l'app.

## Audit de décembre 2026
- **Fenêtre fertile** : du 5e jour avant l'ovulation jusqu'au jour même ([Wilcox, NEJM 1995](https://www.ovid.com/journals/nejm/pdf/10.1056/nejm199512073332301~timing-of-sexual-intercourse-in-relation-to-ovulation---)) ; l'app ajoute un jour après par prudence. Elle varie beaucoup, même avec des cycles réguliers ([BMJ 2000](https://pmc.ncbi.nlm.nih.gov/articles/PMC27529)).
- **Repères FIGO** : cycles de 24 à 38 jours, règles de 8 jours ou moins ([MSD](https://www.msdmanuals.com/professional/multimedia/table/normal-menstrual-parameters)).
- **Pilule oubliée** : la conduite dépend du produit et du moment du cycle ([INSPQ 2024](https://www.inspq.qc.ca/sites/default/files/2024-05/3466-protocole-contraception-annexe10-outils-oubli-contraception.pdf)). L'app renvoie au feuillet, à la pharmacie ou à Info-Santé 811.
- **Vie privée des apps de suivi** : [étude 2025](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12131320/).
- **Fichiers dans une WebView Android** : un lien `blob:` ne télécharge rien, d'où le passage par Filesystem et Share ([explication](https://proandroiddev.com/blob-downloads-not-working-in-android-web-view-heres-the-real-fix-243144a2a426)).
