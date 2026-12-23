import type { Season } from '../components/SkyDecor';
import type { CycleSnapshot, PhaseId } from '../types/cycle';

export function getSeason(iso: string): Season {
  const m = Number(iso.slice(5, 7));
  return m === 12 || m <= 2 ? 'hiver' : m <= 5 ? 'printemps' : m <= 8 ? 'ete' : 'automne';
}

export function isNight(hour: number): boolean {
  return hour >= 22 || hour < 6;
}

export function greeting(hour: number): string {
  if (isNight(hour)) return 'Bonne nuit';
  if (hour < 12) return 'Bon matin';
  return hour < 18 ? 'Bon après-midi' : 'Bonne soirée';
}

const WORDS: Record<PhaseId | 'nuit' | 'debut' | 'retard' | 'neutre', string[]> = {
  regles: ['Mode doudou activé.', 'Une bouillotte, une couverture, et c’est parfait.', 'Doucement aujourd’hui, rien ne presse.', 'Un petit chocolat? On dit ça comme ça.'],
  folliculaire: ['Ça bourgeonne par ici!', 'Un peu d’air frais aujourd’hui?', 'Un petit pas à la fois, ça pousse tout seul.', 'Belle journée pour essayer un truc nouveau.'],
  ovulation: ['Vous illuminez la place!', 'Une petite danse dans le salon?', 'Journée parfaite pour un compliment : vous êtes super.', 'Un bouquet pour vous, juste comme ça.'],
  luteale: ['Un thé, un plaid, et on respire.', 'On a le droit d’en faire moins.', 'Une chose à la fois, c’est déjà beaucoup.', 'Petite collation? Excellente idée.'],
  neutre: ['Prenez soin de vous aujourd’hui.', 'Un verre d’eau et un sourire?', 'Une chose à la fois, c’est déjà beaucoup.'],
  nuit: ['Chut… c’est l’heure des étoiles.', 'Dernière vérification, puis dodo.', 'À demain, faites de beaux rêves.'],
  debut: ['Bienvenue! Tout commence par une date.', 'Votre jardin n’attend que vous.'],
  retard: ['Les cycles ont parfois leur propre horaire.', 'On note, on respire, on voit venir.']
};

/** Mot doux stable pour la journée ; chaque toucher passe au suivant. */
export function sweetWord(snapshot: CycleSnapshot, hour: number, taps: number): string {
  const key = isNight(hour)
    ? 'nuit'
    : !snapshot.hasData
      ? 'debut'
      : snapshot.isLate
        ? 'retard'
        : snapshot.showPhases || snapshot.isPeriodActive
          ? snapshot.currentPhase.id
          : 'neutre';
  const list = WORDS[key];
  return list[(Number(snapshot.today.slice(8)) + taps) % list.length];
}
