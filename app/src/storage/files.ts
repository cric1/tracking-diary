import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled' | 'copied' | 'failed';

const EXPORT_DIR = 'exports';

/**
 * Enregistre un fichier texte. Un lien de téléchargement ne fait rien dans une WebView Android :
 * on écrit donc un fichier temporaire puis on ouvre la feuille de partage (Drive, Fichiers, courriel…).
 */
export async function saveTextFile(name: string, content: string, mime: string): Promise<SaveOutcome> {
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return 'downloaded';
  }

  if (!Capacitor.isPluginAvailable('Filesystem') || !Capacitor.isPluginAvailable('Share')) {
    // APK antérieur à ces modules, mais mis à jour par OTA : le presse-papiers reste une vraie issue
    try {
      await navigator.clipboard.writeText(content);
      return 'copied';
    } catch {
      return 'failed';
    }
  }

  try {
    await clearExports();
    const { uri } = await Filesystem.writeFile({
      path: `${EXPORT_DIR}/${name}`,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true
    });
    await Share.share({ title: name, files: [uri], dialogTitle: 'Enregistrer ou envoyer' });
    return 'shared';
  } catch (e) {
    return /cancel/i.test(String((e as Error)?.message ?? e)) ? 'cancelled' : 'failed';
  }
}

/** Supprime les exports temporaires (ils peuvent contenir des données lisibles). */
export async function clearExports(): Promise<void> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Filesystem')) return;
  try {
    await Filesystem.rmdir({ path: EXPORT_DIR, directory: Directory.Cache, recursive: true });
  } catch {
    // Aucun export précédent
  }
}
