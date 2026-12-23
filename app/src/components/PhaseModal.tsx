import { Sheet } from './Sheet';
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
    <Sheet title={phase.id === 'regles' ? 'Phase des règles' : phase.id === 'ovulation' ? 'Ovulation' : `Phase ${phase.nom.toLowerCase()}`} onClose={onClose}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: phase.ink,
              background: phase.bg,
              padding: '4px 12px',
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
                padding: '4px 12px',
                borderRadius: 99
              }}
            >
              Phase en cours
            </span>
          )}
        </div>

        <p style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700, color: 'var(--brun)' }}>
          {phase.summary}
        </p>
        <p style={{ margin: '0 0 12px', fontSize: 14, color: 'var(--brun2)', lineHeight: 1.5 }}>
          {phase.bodyNote}
        </p>

        <div className="notice" style={{ background: phase.softBg, border: `1px solid ${phase.bg}` }}>
          <strong style={{ color: phase.ink }}>Petit conseil :</strong> {phase.tip}
        </div>
    </Sheet>
  );
}
