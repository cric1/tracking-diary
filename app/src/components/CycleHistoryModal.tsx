import { Icon } from './Icons';
import type { CycleHistoryBar } from '../engine/cycleEngine';
import { COLORS } from '../theme/themes';
import type { CycleSnapshot, SymptomTrend } from '../types/cycle';

export function CycleHistoryModal({
  snapshot,
  bars,
  trends,
  onClose
}: {
  snapshot: CycleSnapshot;
  bars: CycleHistoryBar[];
  trends: SymptomTrend[];
  onClose: () => void;
}) {
  const maxLen = Math.max(32, ...bars.map((b) => b.cycleLength));

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-sheet" style={{ maxHeight: '84dvh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <h2 className="font-display" style={{ margin: 0, fontSize: 19, color: 'var(--brun)' }}>
              Historique & statistiques
            </h2>
            <div style={{ fontSize: 12, color: 'var(--brun2)' }}>{snapshot.regularityLabel}</div>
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

        {/* 3 mini stats clés */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
          <div style={{ borderRadius: 14, background: COLORS.rose, padding: '10px 8px', textAlign: 'center' }}>
            <div className="font-display" style={{ fontSize: 20, color: COLORS.fonce }}>{snapshot.cycleLength} j</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.brun2 }}>Cycle moyen</div>
          </div>
          <div style={{ borderRadius: 14, background: COLORS.jaune, padding: '10px 8px', textAlign: 'center' }}>
            <div className="font-display" style={{ fontSize: 20, color: COLORS.jauneDark }}>{snapshot.periodLength} j</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.brun2 }}>Règles</div>
          </div>
          <div style={{ borderRadius: 14, background: COLORS.sauge, padding: '10px 8px', textAlign: 'center' }}>
            <div className="font-display" style={{ fontSize: 20, color: COLORS.saugeDark }}>±{snapshot.predictionRangeDays} j</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.brun2 }}>Variation</div>
          </div>
        </div>

        {/* Graphique visuel en barres pastel des derniers cycles */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--brun)', marginBottom: 10 }}>
            Vos derniers cycles
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {bars.length === 0 && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--brun2)' }}>
                Aucun cycle enregistré pour le moment.
              </p>
            )}
            {bars.map((b) => {
              const totalPct = Math.min(100, Math.round((b.cycleLength / maxLen) * 100));
              const periodPct = Math.min(100, Math.round((b.periodLength / Math.max(1, b.cycleLength)) * 100));
              return (
                <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ fontWeight: 700, color: 'var(--brun)' }}>
                      {b.monthLabel} {b.isOngoing ? '· En cours' : ''}
                    </span>
                    <span style={{ color: 'var(--brun2)' }}>
                      {b.isOngoing ? `Jour ${b.cycleLength}` : `${b.cycleLength} jours`} ({b.periodLength} j règles)
                    </span>
                  </div>
                  <div style={{ height: 11, borderRadius: 99, background: 'var(--bg)', overflow: 'hidden', border: `1px solid var(--border)` }}>
                    <div
                      style={{
                        width: `${Math.max(12, totalPct)}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: COLORS.roseMid,
                        overflow: 'hidden',
                        display: 'flex'
                      }}
                    >
                      <div style={{ width: `${periodPct}%`, height: '100%', background: COLORS.fonce, borderRadius: 99 }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Corrélations symptômes */}
        {trends.length > 0 && (
          <div style={{ borderRadius: 16, background: 'var(--bg)', border: `1px solid var(--border)`, padding: '11px 13px' }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--brun)', marginBottom: 6 }}>
              Symptômes les plus fréquents
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, color: 'var(--brun2)' }}>
              {trends.map((t) => (
                <div key={t.label}>
                  • <strong style={{ color: 'var(--brun)' }}>{t.label}</strong> — {t.detail}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
