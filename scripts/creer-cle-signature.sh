#!/usr/bin/env bash
# Crée UNE FOIS la clé qui signe les APK et l'enregistre dans les secrets du dépôt.
# Sans clé permanente, Android refuse d'installer un nouvel APK par-dessus l'ancien.
# Prérequis : keytool (fourni avec Java) et gh connecté avec un compte administrateur du dépôt.
set -euo pipefail
DEST="${1:-$HOME/tracking-diary-signature}"
REPO="cric1/tracking-diary"

if [ -e "$DEST/tracking-diary.keystore" ]; then
  echo "Une clé existe déjà dans $DEST : elle est réutilisée."
else
  mkdir -p "$DEST" && chmod 700 "$DEST"
  (umask 077 && openssl rand -hex 24 > "$DEST/mot-de-passe.txt")
  keytool -genkeypair -keystore "$DEST/tracking-diary.keystore" -storetype PKCS12 \
    -storepass:file "$DEST/mot-de-passe.txt" -alias tracking-diary \
    -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=Tracking Diary"
  chmod 600 "$DEST/tracking-diary.keystore"
fi

[ "${SANS_GITHUB:-}" = 1 ] && exit 0
base64 -w0 "$DEST/tracking-diary.keystore" | gh secret set ANDROID_KEYSTORE_BASE64 --repo "$REPO"
tr -d '\n' < "$DEST/mot-de-passe.txt" | gh secret set ANDROID_KEYSTORE_PASSWORD --repo "$REPO"
echo "Terminé. Copiez le dossier $DEST en lieu sûr (gestionnaire de mots de passe) : s'il est perdu, il faudra réinstaller l'app."
