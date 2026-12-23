import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icons';
import {
  addDays,
  formatDateFr,
  formatMonthYearFr,
  getCalendarDayKind,
  parseIsoDate,
  toIsoDate
} from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { AppData, CalendarDayKind, CycleSnapshot } from '../types/cycle';

function buildMonthCells(year: number, monthIndex: number) {
  const firstDay = new Date(year, monthIndex, 1, 12, 0, 0);
  const offset = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toIsoDate(new Date(year, monthIndex, d, 12, 0, 0)));
  }
  return cells;
}

const KIND_LABELS: Record<CalendarDayKind, { text: string; bg: string; ink: string }> = {
  period_logged: { text: 'Règles notées', bg: COLORS.rose, ink: COLORS.fonceDark },
  period_predicted: { text: 'Règles prévues', bg: COLORS.rose, ink: COLORS.fonceDark },
  ovulation_predicted: { text: 'Ovulation prévue', bg: COLORS.sauge, ink: COLORS.saugeDark },
  fertile_predicted: { text: 'Fenêtre fertile estimée', bg: '#F1F8EE', ink: COLORS.saugeDark },
  none: { text: 'Jour du cycle', bg: COLORS.bg, ink: COLORS.brun2 }
};

export function CalendarScreen({
  data,
  snapshot,
  theme,
  onSelectDateForJournal,
  onTogglePeriodDate
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  theme: PastelTheme;
  onSelectDateForJournal: (iso: string) => void;
  onTogglePeriodDate: (iso: string) => void;
}) {
  const todayDate = parseIsoDate(snapshot.today);
  const [pastMonths, setPastMonths] = useState(5);
  const [futureMonths, setFutureMonths] = useState(6);
  const [editPeriodsMode, setEditPeriodsMode] = useState(false);
  const [sheetDate, setSheetDate] = useState<string | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const currentMonthRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    // Centrer directement sur le mois en cours à l'ouverture
    currentMonthRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, []);

  const scrollToToday = () => {
    currentMonthRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const monthOffsets: number[] = [];
  for (let i = -pastMonths; i <= futureMonths; i++) monthOffsets.push(i);

  const legend = [
    { style: { background: COLORS.fonce }, label: 'Notées' },
    { style: { background: COLORS.rose, border: `2px dashed ${COLORS.fonce}` }, label: 'Prévues' },
    { style: { background: COLORS.sauge, border: `2px dashed ${COLORS.saugeDark}` }, label: 'Ovulation' },
    { style: { background: '#F4F9F2', border: `1.5px dotted ${COLORS.saugeMid}` }, label: 'Fertile' }
  ];

  const sheetKind = sheetDate ? getCalendarDayKind(sheetDate, data, snapshot) : null;
  const sheetEntry = sheetDate ? data.journal[sheetDate] : undefined;

  return (
    <div className="screen-enter">
      {/* En-tête collant avec accès rapide Aujourd'hui + Modifier + Légende compacte */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          background: 'var(--hdr-cal)',
          backdropFilter: 'blur(10px)',
          padding: '16px 18px 10px',
          borderBottom: `1px solid var(--border)`
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--brun2)' }}>
              {pastMonths + futureMonths + 1} mois disponibles
            </div>
            <h1 className="font-display" style={{ margin: 0, fontSize: 21, color: 'var(--brun)' }}>
              Calendrier
            </h1>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={scrollToToday}
              style={{
                height: 34,
                padding: '0 11px',
                borderRadius: 12,
                border: `1px solid var(--border)`,
                background: 'var(--card)',
                color: 'var(--brun)',
                fontSize: 12,
                fontWeight: 700,
                boxShadow: 'var(--shadow)'
              }}
            >
              Aujourd’hui
            </button>
            <button
              type="button"
              onClick={() => setEditPeriodsMode((v) => !v)}
              style={{
                height: 34,
                padding: '0 11px',
                borderRadius: 12,
                border: 0,
                background: editPeriodsMode ? theme.accent : theme.accentSoft,
                color: editPeriodsMode ? '#FFFFFF' : theme.accentDark,
                fontSize: 12,
                fontWeight: 700
              }}
            >
              {editPeriodsMode ? 'Terminer' : 'Modifier règles'}
            </button>
          </div>
        </div>

        {/* Légende compacte toujours visible */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', marginTop: 9, fontSize: 11.5, fontWeight: 600, color: 'var(--brun2)' }}>
          {legend.map((item) => (
            <span key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 12, height: 12, borderRadius: '50%', display: 'inline-block', ...item.style }} />
              {item.label}
            </span>
          ))}
        </div>

        {editPeriodsMode && (
          <div
            style={{
              marginTop: 8,
              borderRadius: 10,
              background: COLORS.rose,
              padding: '6px 10px',
              fontSize: 12,
              fontWeight: 600,
              color: COLORS.fonceDark
            }}
          >
            Touchez n’importe quel jour passé pour l’ajouter ou le retirer individuellement.
          </div>
        )}
      </div>

      {/* Liste défilante de tous les mois */}
      <div style={{ padding: '12px 18px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button
          type="button"
          onClick={() => setPastMonths((n) => n + 3)}
          style={{
            height: 38,
            borderRadius: 14,
            border: `1px dashed var(--border)`,
            background: 'var(--card)',
            color: 'var(--brun2)',
            fontSize: 12.5,
            fontWeight: 700
          }}
        >
          + Charger 3 mois précédents
        </button>

        {monthOffsets.map((offset) => {
          const dt = new Date(todayDate.getFullYear(), todayDate.getMonth() + offset, 1, 12, 0, 0);
          const year = dt.getFullYear();
          const month = dt.getMonth();
          const isCurrentMonth = offset === 0;
          const cells = buildMonthCells(year, month);
          const badgeBg = isCurrentMonth ? theme.accentSoft : offset > 0 ? COLORS.sauge : COLORS.bleu;
          const badgeInk = isCurrentMonth ? theme.accent : offset > 0 ? COLORS.saugeDark : COLORS.bleuInk;

          return (
            <section
              key={`${year}-${month}`}
              ref={isCurrentMonth ? currentMonthRef : null}
              className="card"
              style={{
                padding: '11px 10px 9px',
                scrollMarginTop: 122,
                borderColor: isCurrentMonth ? theme.accentBorder : 'var(--border)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 6px 7px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 8,
                      background: badgeBg,
                      display: 'grid',
                      placeItems: 'center'
                    }}
                  >
                    <Icon name="cal" size={13} color={badgeInk} strokeWidth={2.1} />
                  </span>
                  <h2 className="font-display" style={{ margin: 0, fontSize: 16, color: 'var(--brun)' }}>
                    {formatMonthYearFr(year, month)}
                  </h2>
                </div>
                {isCurrentMonth && (
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: theme.accentDark,
                      background: theme.accentSoft,
                      padding: '2px 8px',
                      borderRadius: 99
                    }}
                  >
                    Mois en cours
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                  textAlign: 'center',
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: 'var(--brun2)',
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
                  let ink = 'var(--brun)';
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
                    ink = COLORS.saugeDark;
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
                            setSheetDate(iso);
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
                          opacity: editPeriodsMode && iso > snapshot.today ? 0.35 : 1,
                          boxShadow: isToday ? `0 0 0 2px var(--brun)` : 'none'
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

        <button
          type="button"
          onClick={() => setFutureMonths((n) => n + 3)}
          style={{
            height: 38,
            borderRadius: 14,
            border: `1px dashed var(--border)`,
            background: 'var(--card)',
            color: 'var(--brun2)',
            fontSize: 12.5,
            fontWeight: 700
          }}
        >
          + Charger 3 mois suivants
        </button>
      </div>

      {/* Tiroir du jour (Day Sheet) avec geste swipe gauche/droite (jour) et swipe bas (fermer) */}
      {sheetDate && sheetKind && (
        <div className="modal-backdrop" onClick={() => setSheetDate(null)} role="dialog" aria-modal="true">
          <div
            className="modal-sheet"
            style={{ touchAction: 'pan-y' }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              swipeStartRef.current = { x: e.clientX, y: e.clientY, t: Date.now() };
            }}
            onPointerUp={(e) => {
              const s = swipeStartRef.current;
              swipeStartRef.current = null;
              if (!s) return;
              const dx = e.clientX - s.x;
              const dy = e.clientY - s.y;
              const dt = Math.max(1, Date.now() - s.t);
              if (dy > 70 && Math.abs(dy) > Math.abs(dx)) {
                setSheetDate(null);
              } else if ((Math.abs(dx) > 48 || Math.abs(dx) / dt > 0.35) && Math.abs(dx) > Math.abs(dy)) {
                setSheetDate(addDays(sheetDate, dx < 0 ? 1 : -1));
              }
            }}
          >
            <div className="sheet-handle" aria-hidden="true" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  aria-label="Jour précédent"
                  onClick={() => setSheetDate(addDays(sheetDate, -1))}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    border: `1px solid var(--border)`,
                    background: 'var(--bg)',
                    color: 'var(--brun)',
                    display: 'grid',
                    placeItems: 'center'
                  }}
                >
                  <Icon name="left" size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Jour suivant"
                  onClick={() => setSheetDate(addDays(sheetDate, 1))}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    border: `1px solid var(--border)`,
                    background: 'var(--bg)',
                    color: 'var(--brun)',
                    display: 'grid',
                    placeItems: 'center'
                  }}
                >
                  <Icon name="right" size={14} />
                </button>
              </div>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setSheetDate(null)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  border: `1px solid var(--border)`,
                  background: 'var(--bg)',
                  color: 'var(--brun)',
                  display: 'grid',
                  placeItems: 'center'
                }}
              >
                <Icon name="close" size={15} />
              </button>
            </div>
            <div style={{ marginBottom: 12 }}>
              <h3 className="font-display" style={{ margin: 0, fontSize: 18, color: 'var(--brun)' }}>
                {formatDateFr(sheetDate, true)}
              </h3>
              <span
                style={{
                  display: 'inline-block',
                  marginTop: 5,
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: KIND_LABELS[sheetKind].ink,
                  background: KIND_LABELS[sheetKind].bg,
                  padding: '3px 10px',
                  borderRadius: 99
                }}
              >
                {KIND_LABELS[sheetKind].text}
              </span>
            </div>

            {sheetEntry ? (
              <div
                style={{
                  borderRadius: 14,
                  background: 'var(--bg)',
                  border: `1px solid var(--border)`,
                  padding: '10px 12px',
                  fontSize: 13,
                  color: 'var(--brun2)',
                  marginBottom: 14
                }}
              >
                <div>
                  <strong style={{ color: 'var(--brun)' }}>Journal noté :</strong>{' '}
                  {[
                    sheetEntry.mood ? `Humeur (${sheetEntry.mood})` : null,
                    sheetEntry.flow !== 'aucun' ? `Flux ${sheetEntry.flow}` : null,
                    sheetEntry.pains.length ? `${sheetEntry.pains.length} douleur(s)` : null,
                    sheetEntry.signs.length ? `${sheetEntry.signs.length} signe(s)` : null
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Note enregistrée'}
                </div>
                {sheetEntry.note && (
                  <div style={{ marginTop: 4, fontStyle: 'italic', color: 'var(--brun)' }}>« {sheetEntry.note} »</div>
                )}
              </div>
            ) : (
              <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--brun2)' }}>
                Aucun symptôme enregistré pour cette journée.
              </p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="cta-btn"
                onClick={() => {
                  const target = sheetDate;
                  setSheetDate(null);
                  onSelectDateForJournal(target);
                }}
                style={{
                  height: 44,
                  background: `linear-gradient(135deg, ${theme.accentLight} 0%, ${theme.accent} 52%, ${theme.accentDark} 100%)`
                }}
              >
                <Icon name="jour" size={17} color="#FFFFFF" strokeWidth={2.1} />
                <span>{sheetEntry ? 'Modifier le journal' : 'Noter mes symptômes'}</span>
              </button>

              {sheetDate <= snapshot.today && (
                <button
                  type="button"
                  onClick={() => {
                    onTogglePeriodDate(sheetDate);
                    setSheetDate(null);
                  }}
                  style={{
                    height: 42,
                    borderRadius: 14,
                    border: `1.5px solid var(--border)`,
                    background: 'var(--bg)',
                    color: 'var(--brun)',
                    fontSize: 13.5,
                    fontWeight: 700
                  }}
                >
                  {sheetKind === 'period_logged'
                    ? 'Retirer ce jour de règles'
                    : 'Marquer ce jour comme règles'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
