import { Capacitor, registerPlugin } from '@capacitor/core';

export interface PhoneInfo {
  /** Version de l'APK installé, différente de celle du bundle OTA. */
  apkVersion: string;
  sdk: number;
  fingerprint: boolean;
  canInstall: boolean;
  /** L'écran d'alarme peut s'afficher par-dessus le verrouillage. */
  fullScreen: boolean;
  alarmVolume: number;
}

interface PhonePlugin {
  info(): Promise<PhoneInfo>;
  authenticate(options: { title: string; cancel: string }): Promise<{ ok: boolean }>;
  openSettings(options: { page: 'app' | 'install' | 'fullScreen' | 'notifications' | 'sound' }): Promise<void>;
  installApk(options: { url: string; sha256: string }): Promise<void>;
}

export const Phone = registerPlugin<PhonePlugin>('Phone');

/** Nul sur le web et sur les APK installés avant ce plugin. */
export async function getPhoneInfo(): Promise<PhoneInfo | null> {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('Phone')) return null;
  try {
    return await Phone.info();
  } catch {
    return null;
  }
}

export async function askFingerprint(): Promise<boolean> {
  try {
    return (await Phone.authenticate({ title: 'Ouvrir Tracking Diary', cancel: 'Utiliser le code' })).ok;
  } catch {
    return false;
  }
}
