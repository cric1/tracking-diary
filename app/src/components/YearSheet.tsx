import { useState } from 'react';
import { diffDays, formatMonthYearFr, getCalendarDayKind, getCycleEpisodes, parseIsoDate, toIsoDate } from '../engine/cycleEngine';
import { COLORS } from '../theme/themes';
import type { AppData, CycleSnapshot } from '../types/cycle';
import { hapticTap } from '../utils/haptics';
import { plural } from '../utils/labels';
import { Icon } from './Icons';
import { Sheet } from './Sheet';

/** Douze mois d'un coup d'œil : seulement les règles, pour voir leur régularité. */
export function YearSheet({
  data,
  snapshot,
  onPickMonth,
  onClose
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  onPickMonth: (year: number, month: number) => void;
  onClose: () => void;
}) {
  const { today } = snapshot;
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const episodes = getCycleEpisodes(data.periods);
  const firstYear = Math.min(thisYear, ...episodes.map((e) => Number(e.startDate.slice(0, 4))));
  const lastYear = thisYear + 1;
  const go = (delta: number) => {
    hapticTap();
    setYear((y) => Math.min(lastYear, Math.max(firstYear, y + delta)));
  };

  // Cycles terminés dans l'année affichée
  const lengths = episodes
    .slice(1)
    .map((e, i) => ({ end: e.startDate, days: diffDays(episodes[i].startDate, e.startDate) }))
    .filter((c) => Number(c.end.slice(0, 4)) === year)
    .map((c) => c.days);
  const min = Math.min(...lengths);
  const max = Math.max(...lengths);
  const summary =
    lengths.length === 0
      ? year > thisYear
        ? 'Dates estimées'
        : 'Aucun cycle complet noté'
      : `${plural(lengths.length, 'cycle')}, ${min === max ? `${min} jours` : `de ${min} à ${max} jours`}`;

  return (
    <Sheet title="Vue de l’année" subtitle={summary} onClose={onClose} onSwipeX={go}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, marginBottom: 12 }}>
        <button type="button" className="round-btn" aria-label="Année précédente" disabled={year <= firstYear} onClick={() => go(-1)}>
          <Icon name="left" size={18} />
        </button>
        <span className="font-display" aria-live="polite" style={{ fontSize: 20 }}>
          {year}
        </span>
        <button type="button" className="round-btn" aria-label="Année suivante" disabled={year >= lastYear} onClick={() => go(1)}>
          <Icon name="right" size={18} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        {Array.from({ length: 12 }, (_, m) => {
          const days = Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, d) => {
            const iso = toIsoDate(new Date(year, m, d + 1, 12));
            return { iso, kind: getCalendarDayKind(iso, data, snapshot) };
          });
          const logged = days.filter((d) => d.kind === 'period_logged').length;
          const predicted = days.filter((d) => d.kind === 'period_predicted').length;
          const label = formatMonthYearFr(year, m);
          const details = [logged > 0 && `${plural(logged, 'jour')} de règles`, predicted > 0 && `${plural(predicted, 'jour')} de règles prévues`]
            .filter(Boolean)
            .join(', ');
          const current = today.startsWith(days[0].iso.slice(0, 7));
          return (
            <button
              key={m}
              type="button"
              className="tile"
              aria-label={`${label}${details ? `, ${details}` : ''}`}
              onClick={() => {
                hapticTap();
                onPickMonth(year, m);
              }}
              style={{ padding: 8, borderRadius: 12, border: `1px solid ${current ? COLORS.fonce : 'var(--border)'}`, background: 'var(--bg)', color: 'var(--brun)', textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <span style={{ fontSize: 12, fontWeight: 700 }}>{label.replace(/ \d{4}$/, '')}</span>
              <span aria-hidden="true" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 2 }}>
                {days.map(({ iso, kind }, i) => (
                  <span
                    key={iso}
                    style={{
                      gridColumnStart: i === 0 ? parseIsoDate(iso).getDay() + 1 : undefined,
                      aspectRatio: '1',
                      borderRadius: '50%',
                      background: kind === 'period_logged' ? COLORS.fonce : kind === 'period_predicted' ? COLORS.rose : 'var(--border)',
                      border: kind === 'period_predicted' ? `1px dashed ${COLORS.fonce}` : 0,
                      outline: iso === today ? '1.5px solid var(--brun)' : undefined
                    }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 12, fontSize: 13, color: 'var(--brun2)' }}>
        {[
          { text: 'Règles notées', background: COLORS.fonce, border: '0' },
          { text: 'Prévues', background: COLORS.rose, border: `1.5px dashed ${COLORS.fonce}` }
        ].map((l) => (
          <span key={l.text} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 12, height: 12, borderRadius: '50%', background: l.background, border: l.border }} />
            {l.text}
          </span>
        ))}
      </div>
    </Sheet>
  );
}
