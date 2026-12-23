import { useEffect, useRef } from 'react';

/** Pile des éléments ouverts (feuilles, sous-écrans) que le bouton Retour d'Android ferme en premier. */
const stack: Array<{ close: () => void }> = [];

export function useBackClose(onClose: () => void, active = true): void {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!active) return;
    const entry = { close: () => ref.current() };
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
    };
  }, [active]);
}

/** Ferme l'élément du dessus. Renvoie faux s'il n'y avait rien à fermer. */
export function closeTopmost(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}

export function isStackEmpty(): boolean {
  return stack.length === 0;
}
