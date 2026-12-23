import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

interface Insets {
  top: number;
  bottom: number;
}
interface SystemBarsPlugin {
  apply(options: { dark: boolean }): Promise<Insets>;
  addListener(event: 'insets', fn: (insets: Insets) => void): Promise<PluginListenerHandle>;
}

const SystemBars = registerPlugin<SystemBarsPlugin>('SystemBars');
let listening = false;

function setInsets({ top, bottom }: Insets) {
  const root = document.documentElement.style;
  root.setProperty('--native-top', `${top}px`);
  root.setProperty('--native-bottom', `${bottom}px`);
}

/** Accorde les barres d'Android au thème. Sans effet sur le web et sur les APK qui n'ont pas ce module. */
export function applySystemBars(dark: boolean): void {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('SystemBars')) return;
  if (!listening) {
    listening = true;
    SystemBars.addListener('insets', setInsets).catch(() => {});
  }
  SystemBars.apply({ dark }).then(setInsets, () => {});
}
