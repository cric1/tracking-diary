import { Sheet } from './Sheet';
import { Stat } from './ui';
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
    <Sheet title="Historique des cycles" subtitle={snapshot.regularityLabel} onClose={onClose}>
        {/* 3 mini stats clés */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 16 }}>
          <Stat value={`${snapshot.cycleLength} j`} label="Cycle moyen" ink={COLORS.fonceDark} bg={COLORS.rose} />
          <Stat value={`${snapshot.periodLength} j`} label="Règles" ink={COLORS.jauneDark} bg={COLORS.jaune} />
          <Stat value={`±${snapshot.predictionRangeDays} j`} label="Marge" ink={COLORS.saugeDark} bg={COLORS.sauge} />
        </div>

        {/* Graphique visuel en barres pastel des derniers cycles */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12 }}>
            Vos derniers cycles
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {bars.length === 0 && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--brun2)' }}>
                Aucun cycle enregistré pour le moment.
              </p>
            )}
            {bars.map((b) => {
              const totalPct = Math.min(100, Math.round((b.cycleLength / maxLen) * 100));
              const periodPct = Math.min(100, Math.round((b.periodLength / Math.max(1, b.cycleLength)) * 100));
              return (
                <div key={b.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ fontWeight: 700, color: 'var(--brun)' }}>
                      {b.monthLabel} {b.isOngoing ? '· En cours' : ''}
                    </span>
                    <span style={{ color: 'var(--brun2)' }}>
                      {b.isOngoing ? `Jour ${b.cycleLength}` : `${b.cycleLength} jours`} ({b.periodLength} j règles)
                    </span>
                  </div>
                  <div style={{ height: 10, borderRadius: 99, background: 'var(--bg)', overflow: 'hidden', border: `1px solid var(--border)` }}>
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
          <div className="panel">
            <h3 style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700 }}>Symptômes les plus fréquents</h3>
            <ul style={{ margin: 0, paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, color: 'var(--brun2)' }}>
              {trends.map((t) => (
                <li key={t.label}>
                  <strong style={{ color: 'var(--brun)' }}>{t.label}</strong> : {t.detail.charAt(0).toLowerCase() + t.detail.slice(1)}
                </li>
              ))}
            </ul>
          </div>
        )}
    </Sheet>
  );
}
