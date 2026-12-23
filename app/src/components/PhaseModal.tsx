import { Icon } from './Icons';
import { COLORS } from '../theme/themes';
import type { PhaseInfo } from '../types/cycle';

export function PhaseModal({
  phase,
  isCurrent,
  onClose
}: {
  phase: PhaseInfo;
  isCurrent: boolean;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: phase.color
              }}
            />
            <h2 className="font-display" style={{ margin: 0, fontSize: 19, color: 'var(--brun)' }}>
              Phase {phase.nom.toLowerCase()}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: `1px solid var(--border)`,
              background: 'var(--bg)',
              color: 'var(--brun)',
              display: 'grid',
              placeItems: 'center'
            }}
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: phase.ink,
              background: phase.bg,
              padding: '4px 11px',
              borderRadius: 99
            }}
          >
            {phase.shortRange}
          </span>
          {isCurrent && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: 'var(--brun)',
                background: 'var(--bg)',
                border: `1px solid var(--border)`,
                padding: '4px 11px',
                borderRadius: 99
              }}
            >
              Phase en cours
            </span>
          )}
        </div>

        <p style={{ margin: '0 0 10px', fontSize: 14, fontWeight: 700, color: 'var(--brun)' }}>
          {phase.summary}
        </p>
        <p style={{ margin: '0 0 12px', fontSize: 13.5, color: 'var(--brun2)', lineHeight: 1.5 }}>
          {phase.bodyNote}
        </p>

        <div
          style={{
            borderRadius: 14,
            background: phase.softBg,
            border: `1px solid ${phase.bg}`,
            padding: '10px 12px',
            fontSize: 13,
            color: COLORS.brun
          }}
        >
          <strong style={{ color: phase.ink }}>Petit conseil :</strong> {phase.tip}
        </div>
      </div>
    </div>
  );
}
