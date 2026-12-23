import { useState } from 'react';
import { Icon } from '../components/Icons';
import {
  formatMonthYearFr,
  getCalendarDayKind,
  parseIsoDate,
  toIsoDate
} from '../engine/cycleEngine';
import { COLORS } from '../theme/themes';
import type { AppData, CycleSnapshot } from '../types/cycle';

function buildMonthCells(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1, 12, 0, 0);
  const offset = firstDay.getDay(); // 0 = Dimanche
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toIsoDate(new Date(year, monthIndex, d, 12, 0, 0)));
  }
  return cells;
}

export function CalendarScreen({
  data,
  snapshot,
  onSelectDateForJournal,
  onTogglePeriodDate
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  onSelectDateForJournal: (iso: string) => void;
  onTogglePeriodDate: (iso: string) => void;
}) {
  const todayDate = parseIsoDate(snapshot.today);
  const [baseMonthOffset, setBaseMonthOffset] = useState(0);
  const [editPeriodsMode, setEditPeriodsMode] = useState(false);

  const m1Date = new Date(todayDate.getFullYear(), todayDate.getMonth() + baseMonthOffset, 1, 12, 0, 0);
  const m2Date = new Date(todayDate.getFullYear(), todayDate.getMonth() + baseMonthOffset + 1, 1, 12, 0, 0);

  const months = [
    { year: m1Date.getFullYear(), month: m1Date.getMonth(), badgeBg: COLORS.rose, badgeInk: COLORS.fonce },
    { year: m2Date.getFullYear(), month: m2Date.getMonth(), badgeBg: COLORS.sauge, badgeInk: COLORS.saugeDark }
  ];

  const legend = [
    { style: { background: COLORS.fonce }, label: 'Règles notées' },
    { style: { background: COLORS.rose, border: `2px dashed ${COLORS.fonce}` }, label: 'Règles prévues' },
    { style: { background: COLORS.sauge, border: `2px dashed ${COLORS.saugeDark}` }, label: 'Ovulation prévue' },
    { style: { background: '#F4F9F2', border: `1.5px dotted ${COLORS.saugeMid}` }, label: 'Fenêtre fertile' },
    { style: { background: COLORS.card, border: `2px solid ${COLORS.brun}` }, label: 'Aujourd’hui' }
  ];

  return (
    <div>
      <div
        style={{
          background: `linear-gradient(180deg, #D2E7F7 0%, #EBF4FC 52%, ${COLORS.bg} 100%)`,
          padding: '18px 20px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.brun2 }}>Vue sur plusieurs mois</div>
          <h1 className="font-display" style={{ margin: 0, fontSize: 21, color: COLORS.brun }}>
            Calendrier
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            aria-label="Mois précédents"
            onClick={() => setBaseMonthOffset((v) => v - 1)}
            style={{
              width: 36,
              height: 36,
              border: `1px solid ${COLORS.border}`,
              borderRadius: '50%',
              background: COLORS.card,
              color: COLORS.brun,
              display: 'grid',
              placeItems: 'center',
              boxShadow: 'var(--shadow)'
            }}
          >
            <Icon name="left" size={17} />
          </button>
          <button
            type="button"
            aria-label="Mois suivants"
            onClick={() => setBaseMonthOffset((v) => v + 1)}
            style={{
              width: 36,
              height: 36,
              border: `1px solid ${COLORS.border}`,
              borderRadius: '50%',
              background: COLORS.card,
              color: COLORS.brun,
              display: 'grid',
              placeItems: 'center',
              boxShadow: 'var(--shadow)'
            }}
          >
            <Icon name="right" size={17} />
          </button>
        </div>
      </div>

      <div style={{ padding: '4px 18px 0', display: 'flex', flexDirection: 'column', gap: 11 }}>
        {/* Barre de rattrapage rapide des anciens cycles */}
        <div
          className="card"
          style={{
            padding: '9px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            background: editPeriodsMode ? COLORS.rose : COLORS.card
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.brun }}>
            {editPeriodsMode
              ? 'Touchez une date passée pour ajouter ou retirer un début de règles'
              : 'Ajouter ou corriger un ancien cycle?'}
          </span>
          <button
            type="button"
            onClick={() => setEditPeriodsMode((v) => !v)}
            style={{
              flex: 'none',
              height: 32,
              padding: '0 12px',
              borderRadius: 10,
              border: 0,
              background: editPeriodsMode ? COLORS.fonce : COLORS.rose,
              color: editPeriodsMode ? '#FFFFFF' : COLORS.fonceDark,
              fontSize: 12,
              fontWeight: 700
            }}
          >
            {editPeriodsMode ? 'Terminer' : 'Modifier'}
          </button>
        </div>

        {months.map((m) => {
          const cells = buildMonthCells(m.year, m.month);
          return (
            <section key={`${m.year}-${m.month}`} className="card" style={{ padding: '11px 10px 9px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 7px 6px' }}>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 8,
                    background: m.badgeBg,
                    display: 'grid',
                    placeItems: 'center'
                  }}
                >
                  <Icon name="cal" size={13} color={m.badgeInk} strokeWidth={2.1} />
                </span>
                <h2 className="font-display" style={{ margin: 0, fontSize: 16, color: COLORS.brun }}>
                  {formatMonthYearFr(m.year, m.month)}
                </h2>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                  textAlign: 'center',
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: COLORS.brun2,
                  marginBottom: 2
                }}
              >
                {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((x, idx) => (
                  <span key={idx}>{x}</span>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
                {cells.map((iso, idx) => {
                  if (!iso) return <div key={`e-${idx}`} style={{ height: 38 }} />;
                  const dayNum = Number(iso.slice(8, 10));
                  const kind = getCalendarDayKind(iso, data, snapshot);
                  const isToday = iso === snapshot.today;
                  const hasJournal = Boolean(data.journal[iso]);

                  let bg = 'transparent';
                  let border = '0';
                  let ink = COLORS.brun;
                  let fw = 500;

                  if (kind === 'period_logged') {
                    bg = COLORS.fonce;
                    ink = '#FFFFFF';
                    fw = 700;
                  } else if (kind === 'period_predicted') {
                    bg = COLORS.rose;
                    border = `2px dashed ${COLORS.fonce}`;
                    ink = COLORS.fonceDark;
                    fw = 700;
                  } else if (kind === 'ovulation_predicted') {
                    bg = COLORS.sauge;
                    border = `2px dashed ${COLORS.saugeDark}`;
                    ink = COLORS.saugeDark;
                    fw = 700;
                  } else if (kind === 'fertile_predicted') {
                    bg = '#F4F9F2';
                    border = `1.5px dotted ${COLORS.saugeMid}`;
                    fw = 600;
                  }

                  return (
                    <div key={iso} style={{ position: 'relative', height: 38, display: 'grid', placeItems: 'center' }}>
                      <button
                        type="button"
                        onClick={() => {
                          if (editPeriodsMode) {
                            if (iso <= snapshot.today) onTogglePeriodDate(iso);
                          } else {
                            onSelectDateForJournal(iso);
                          }
                        }}
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 13,
                          fontWeight: isToday ? 700 : fw,
                          color: ink,
                          background: bg,
                          border,
                          boxShadow: isToday ? `0 0 0 2px ${COLORS.brun}` : 'none'
                        }}
                      >
                        {dayNum}
                      </button>
                      {hasJournal && (
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            bottom: 2,
                            width: 4,
                            height: 4,
                            borderRadius: '50%',
                            background: kind === 'period_logged' ? '#FFFFFF' : COLORS.fonce
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {/* Légende */}
        <ul
          className="card"
          style={{
            listStyle: 'none',
            margin: 0,
            padding: '10px 12px',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '7px 10px',
            fontSize: 12,
            fontWeight: 600,
            color: COLORS.brun
          }}
        >
          {legend.map((item) => (
            <li key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span
                aria-hidden="true"
                style={{ flex: 'none', width: 15, height: 15, borderRadius: '50%', ...item.style }}
              />
              {item.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
