import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useBackClose } from '../utils/backStack';
import { Icon } from './Icons';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), textarea, a[href], [tabindex="0"]';

/**
 * Feuille modale unique de l'app. Rendue dans <body> pour rester ancrée à l'écran,
 * peu importe la longueur ou l'animation de la page. Se ferme par Retour, Échap, le fond ou un glissement vers le bas.
 */
export function Sheet({
  title,
  subtitle,
  onClose,
  onSwipeX,
  children
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  onSwipeX?: (dir: 1 | -1) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const start = useRef<{ x: number; y: number; atTop: boolean } | null>(null);
  const drag = useRef(0);
  const [closing, setClosing] = useState(false);
  const timer = useRef(0);
  // Laisse la feuille glisser hors de l'écran avant de la démonter
  const dismiss = useCallback(() => {
    if (timer.current) return;
    setClosing(true);
    timer.current = window.setTimeout(() => closeRef.current(), 180);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useBackClose(dismiss);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    // Sur le document : le focus peut quitter la feuille quand un bouton devient désactivé
    const onKeyDown = (e: KeyboardEvent) => {
      const sheet = ref.current;
      if (!sheet) return;
      if (e.key === 'Escape') {
        dismiss();
      } else if (e.key === 'Tab') {
        const items = Array.from(sheet.querySelectorAll<HTMLElement>(FOCUSABLE));
        const first = items[0];
        const last = items[items.length - 1];
        const inside = items.includes(document.activeElement as HTMLElement);
        if (e.shiftKey ? !inside || document.activeElement === first : !inside || document.activeElement === last) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.({ preventScroll: true });
    };
  }, [dismiss]);

  return createPortal(
    <div className={closing ? 'modal-backdrop closing' : 'modal-backdrop'} onClick={dismiss}>
      <div
        ref={ref}
        className="modal-sheet no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          const t = e.touches[0];
          const onField = (e.target as HTMLElement).closest('input, textarea, [role="slider"]');
          start.current = onField
            ? null
            : { x: t.clientX, y: t.clientY, atTop: (ref.current?.scrollTop ?? 0) <= 0 };
        }}
        onTouchMove={(e) => {
          const s = start.current;
          const sheet = ref.current;
          if (!s?.atTop || !sheet) return;
          const dy = e.touches[0].clientY - s.y;
          const dx = e.touches[0].clientX - s.x;
          // La feuille suit le doigt vers le bas
          drag.current = dy > 8 && dy > Math.abs(dx) ? dy : 0;
          sheet.style.transition = 'none';
          sheet.style.transform = drag.current ? `translateY(${drag.current}px)` : '';
        }}
        onTouchEnd={(e) => {
          const s = start.current;
          start.current = null;
          const sheet = ref.current;
          if (sheet) {
            sheet.style.transition = 'transform 0.2s ease';
            sheet.style.transform = '';
          }
          if (!s) return;
          const dx = e.changedTouches[0].clientX - s.x;
          const dy = e.changedTouches[0].clientY - s.y;
          if (s.atTop && dy > 80 && dy > Math.abs(dx) * 1.5) dismiss();
          else if (onSwipeX && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipeX(dx < 0 ? 1 : -1);
        }}
      >
        <div className="sheet-handle" aria-hidden="true" />
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, fontSize: 20 }}>
              {title}
            </h2>
            {subtitle && <div style={{ fontSize: 13, color: 'var(--brun2)', marginTop: 4 }}>{subtitle}</div>}
          </div>
          <button type="button" className="round-btn" onClick={dismiss} aria-label="Fermer">
            <Icon name="close" size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}
