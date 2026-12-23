import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icons';
import { Sheet } from '../components/Sheet';
import { YearSheet } from '../components/YearSheet';
import {
  addDays,
  diffDays,
  formatDateFr,
  formatMonthYearFr,
  formatShortDateFr,
  getCycleDayOf,
  getCalendarDayKind,
  isPeriodDay,
  MIN_CYCLE_DAYS,
  parseIsoDate,
  toIsoDate
} from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { AppData, CalendarDayKind, CycleSnapshot } from '../types/cycle';
import { useBackClose } from '../utils/backStack';
import { hapticSuccess, hapticTap } from '../utils/haptics';
import { FLOW_LABELS, MOOD_LABELS, plural } from '../utils/labels';

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

function buildMonthCells(year: number, monthIndex: number) {
  const offset = new Date(year, monthIndex, 1, 12).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(toIsoDate(new Date(year, monthIndex, d, 12)));
  return cells;
}

const KINDS: Record<CalendarDayKind, { text: string; bg: string; border: string; ink: string; weight: number }> = {
  period_logged: { text: 'Règles notées', bg: COLORS.fonce, border: '0', ink: '#FFFFFF', weight: 700 },
  period_predicted: { text: 'Règles prévues', bg: COLORS.rose, border: `2px dashed ${COLORS.fonce}`, ink: COLORS.fonceDark, weight: 700 },
  ovulation_predicted: { text: 'Ovulation estimée', bg: COLORS.sauge, border: `2px dashed ${COLORS.saugeDark}`, ink: COLORS.saugeDark, weight: 700 },
  fertile_predicted: { text: 'Fenêtre fertile estimée', bg: COLORS.fertile, border: `1.5px dotted ${COLORS.saugeMid}`, ink: COLORS.brun, weight: 600 },
  none: { text: '', bg: 'transparent', border: '0', ink: COLORS.brun, weight: 500 }
};

const FAMILY: Partial<Record<CalendarDayKind, 'logged' | 'predicted' | 'fertile'>> = {
  period_logged: 'logged',
  period_predicted: 'predicted',
  ovulation_predicted: 'fertile',
  fertile_predicted: 'fertile'
};
const RIBBON = { logged: COLORS.roseBorder, predicted: COLORS.rose, fertile: COLORS.fertile };

export function CalendarScreen({
  data,
  snapshot,
  theme,
  initialEdit,
  onSelectDateForJournal,
  onTogglePeriodDate,
  onAddPeriodFrom
}: {
  data: AppData;
  snapshot: CycleSnapshot;
  theme: PastelTheme;
  initialEdit: boolean;
  onSelectDateForJournal: (iso: string) => void;
  onTogglePeriodDate: (iso: string) => void;
  onAddPeriodFrom: (iso: string) => void;
}) {
  const today = snapshot.today;
  const [pastMonths, setPastMonths] = useState(5);
  const [futureMonths, setFutureMonths] = useState(6);
  const [editing, setEditing] = useState(initialEdit);
  const [sheetDate, setSheetDate] = useState<string | null>(null);
  const [showYear, setShowYear] = useState(false);
  const [jump, setJump] = useState<number | null>(null);
  const jumpRef = useRef<HTMLElement | null>(null);
  const currentMonthRef = useRef<HTMLElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  useBackClose(() => setEditing(false), editing);

  const scrollToMonth = (month: HTMLElement | null, behavior: ScrollBehavior) => {
    const header = headerRef.current;
    if (!month || !header) return;
    const top = month.getBoundingClientRect().top + window.scrollY - header.offsetHeight - 12;
    window.scrollTo({ top, behavior });
  };
  const scrollToToday = (behavior: ScrollBehavior) => scrollToMonth(currentMonthRef.current, behavior);
  useEffect(() => {
    if (jump === null) return;
    const id = requestAnimationFrame(() => {
      scrollToMonth(jumpRef.current, 'auto');
      setJump(null);
    });
    return () => cancelAnimationFrame(id);
  }, [jump]);
  useEffect(() => {
    // Après la remise à zéro du défilement faite par App au changement d'onglet
    const id = requestAnimationFrame(() => scrollToToday('auto'));
    return () => cancelAnimationFrame(id);
  }, []);

  const months = useMemo(() => {
    const base = parseIsoDate(today);
    return Array.from({ length: pastMonths + futureMonths + 1 }, (_, i) => {
      const offset = i - pastMonths;
      const dt = new Date(base.getFullYear(), base.getMonth() + offset, 1, 12);
      return {
        offset,
        key: `${dt.getFullYear()}-${dt.getMonth()}`,
        label: formatMonthYearFr(dt.getFullYear(), dt.getMonth()),
        cells: buildMonthCells(dt.getFullYear(), dt.getMonth())
      };
    });
  }, [today, pastMonths, futureMonths]);

  const nextLabel = !snapshot.hasData
    ? 'Notez vos règles'
    : snapshot.isPeriodActive
      ? `Règles, jour ${snapshot.activePeriodDay}`
      : snapshot.isLate
        ? `Retard de ${plural(-snapshot.daysUntilNextPeriod, 'jour')}`
        : <><span className="wide-only">Règles </span>vers le {formatShortDateFr(snapshot.nextPeriodDate)}</>;

  const legend = (
    ['period_logged', 'period_predicted', 'ovulation_predicted', 'fertile_predicted'] as CalendarDayKind[]
  ).filter((k) => snapshot.showOvulation || k.startsWith('period'));
  const legendLabel: Partial<Record<CalendarDayKind, string>> = {
    period_logged: 'Notées',
    period_predicted: 'Prévues',
    ovulation_predicted: 'Ovulation',
    fertile_predicted: 'Fertile'
  };

  const kind = sheetDate ? getCalendarDayKind(sheetDate, data, snapshot) : 'none';
  const entry = sheetDate ? data.journal[sheetDate] : undefined;
  const sheetDay = sheetDate ? getCycleDayOf(data.periods, sheetDate, sheetDate > today ? snapshot.cycleLength : 60) : null;
  const sheetIsPast = sheetDate !== null && sheetDate <= today;
  const sheetInPeriod = sheetDate !== null && isPeriodDay(data.periods, sheetDate, today);
  // « Tout le bloc » n'a de sens que loin d'autres règles déjà notées
  const canAddWhole =
    sheetDate !== null &&
    sheetIsPast &&
    !sheetInPeriod &&
    !data.periods.some((p) => Math.abs(diffDays(p.startDate, sheetDate)) < MIN_CYCLE_DAYS);

  const loadMore = (label: string, onClick: () => void) => (
    <button type="button" className="btn" onClick={onClick} style={{ borderStyle: 'dashed', background: 'var(--card)', color: 'var(--brun2)' }}>
      {label}
    </button>
  );

  return (
    <div className="screen-enter">
      <div
        ref={headerRef}
        className="screen-header cal-header"
        style={{ position: 'sticky', top: 0, zIndex: 20, background: 'var(--hdr-cal)', borderBottom: '1px solid var(--border)' }}
      >
        <div className="screen-header-row">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="screen-sub first-cap">{nextLabel}</div>
            <h1 className="font-display">Calendrier</h1>
          </div>
          <div style={{ flex: 'none', display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                hapticTap();
                scrollToToday('smooth');
              }}
              style={{ background: 'var(--card)' }}
            >
              Aujourd’hui
            </button>
            <button
              type="button"
              className="btn"
              aria-pressed={editing}
              onClick={() => {
                hapticTap();
                setEditing((v) => !v);
              }}
              style={{
                border: 0,
                background: editing ? theme.accent : theme.accentSoft,
                color: editing ? '#FFFFFF' : theme.accentInk
              }}
            >
              {editing ? 'Terminer' : 'Modifier'}
            </button>
          </div>
        </div>
        {editing ? (
          <p style={{ margin: '8px 0 0', fontSize: 13, fontWeight: 600, color: theme.accentInk }}>
            Touchez chaque jour de règles pour l’ajouter ou le retirer.
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 16px', marginTop: 8, fontSize: 13, fontWeight: 600, color: 'var(--brun2)' }}>
            {legend.map((k) => (
              <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 13, height: 13, borderRadius: '50%', background: KINDS[k].bg, border: KINDS[k].border }} />
                {legendLabel[k]}
              </span>
            ))}
          </div>
        )}
      </div>

      <div style={{ padding: '12px 16px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {loadMore('Voir 3 mois plus tôt', () => setPastMonths((n) => n + 3))}

        {months.map(({ offset, key, label, cells }) => (
          <section
            key={key}
            ref={(el) => {
              if (offset === 0) currentMonthRef.current = el;
              if (offset === jump) jumpRef.current = el;
            }}
            className="card"
            style={{ padding: '16px 8px 8px', borderColor: offset === 0 ? theme.accentBorder : undefined }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 8px 8px' }}>
              <h2 className="font-display" style={{ margin: 0, fontSize: 17 }}>
                {label}
              </h2>
              {offset === 0 && !editing && (
                <button type="button" className="link-btn" onClick={() => setShowYear(true)} style={{ margin: '-12px 0' }}>
                  Voir l’année
                </button>
              )}
            </div>
            <div
              aria-hidden="true"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', textAlign: 'center', fontSize: 12, fontWeight: 700, color: 'var(--brun2)', marginBottom: 2 }}
            >
              {['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((x, i) => (
                <span key={i}>{x}</span>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
              {cells.map((iso, idx) => {
                if (!iso) return <div key={`e-${idx}`} />;
                const k = getCalendarDayKind(iso, data, snapshot);
                const look = KINDS[k];
                // Les jours qui se suivent sont reliés par un ruban
                const joined = (other: string | null | undefined) =>
                  Boolean(FAMILY[k] && other && FAMILY[getCalendarDayKind(other, data, snapshot)] === FAMILY[k]);
                const joinLeft = idx % 7 > 0 && joined(cells[idx - 1]);
                const joinRight = idx % 7 < 6 && joined(cells[idx + 1]);
                const isToday = iso === today;
                const hasJournal = Boolean(data.journal[iso]);
                const locked = editing && iso > today;
                return (
                  <button
                    key={iso}
                    type="button"
                    disabled={locked}
                    aria-label={[
                      `${WEEKDAYS[idx % 7]} ${formatDateFr(iso)}`,
                      isToday && 'aujourd’hui',
                      look.text,
                      hasJournal && 'journal rempli'
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    aria-pressed={editing ? k === 'period_logged' : undefined}
                    onClick={() => {
                      hapticTap();
                      if (editing) onTogglePeriodDate(iso);
                      else setSheetDate(iso);
                    }}
                    style={{ position: 'relative', height: 44, border: 0, padding: 0, background: 'transparent', display: 'grid', placeItems: 'center' }}
                  >
                    {(joinLeft || joinRight) && (
                      <span
                        aria-hidden="true"
                        style={{ position: 'absolute', top: 4, height: 36, left: joinLeft ? 0 : '50%', right: joinRight ? 0 : '50%', background: RIBBON[FAMILY[k]!] }}
                      />
                    )}
                    <span
                      style={{
                        position: 'relative',
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 14,
                        fontWeight: isToday ? 700 : look.weight,
                        color: look.ink,
                        background: look.bg,
                        border: look.border,
                        boxShadow: isToday ? '0 0 0 2px var(--card), 0 0 0 4px var(--brun)' : 'none'
                      }}
                    >
                      {Number(iso.slice(8))}
                    </span>
                    {hasJournal && (
                      <span
                        style={{ position: 'absolute', bottom: 7, width: 4, height: 4, borderRadius: '50%', background: k === 'period_logged' ? '#FFFFFF' : COLORS.fonceDark }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        {loadMore('Voir 3 mois plus tard', () => setFutureMonths((n) => n + 3))}
        <p style={{ margin: '0 8px', fontSize: 13, color: 'var(--brun2)', textAlign: 'center' }}>
          Les prévisions sont des estimations. Elles ne remplacent pas une contraception.
        </p>
      </div>

      {showYear && (
        <YearSheet
          data={data}
          snapshot={snapshot}
          onClose={() => setShowYear(false)}
          onPickMonth={(year, month) => {
            const base = parseIsoDate(today);
            const offset = (year - base.getFullYear()) * 12 + month - base.getMonth();
            setPastMonths((n) => Math.max(n, -offset));
            // De la place sous le mois choisi, pour qu’il monte jusqu’à l’en-tête
            setFutureMonths((n) => Math.max(n, offset + 2));
            setShowYear(false);
            setJump(offset);
          }}
        />
      )}

      {sheetDate && (
        <Sheet
          title={formatDateFr(sheetDate, true)}
          subtitle={[sheetDay && `Jour ${sheetDay} du cycle`, KINDS[kind].text || (sheetIsPast ? 'Aucun saignement noté' : 'Rien de prévu')]
            .filter(Boolean)
            .join(' · ')}
          onClose={() => setSheetDate(null)}
          onSwipeX={(dir) => setSheetDate(addDays(sheetDate, dir))}
        >
          {entry ? (
            <div className="notice" style={{ background: 'var(--bg)', border: '1px solid var(--border)', marginBottom: 16 }}>
              {[
                entry.mood && MOOD_LABELS[entry.mood],
                entry.flow !== 'aucun' && FLOW_LABELS[entry.flow],
                entry.pains.length > 0 && `${plural(entry.pains.length, 'douleur')} (${entry.painIntensity}/10)`,
                entry.signs.length + (entry.customSigns?.length ?? 0) > 0 &&
                  plural(entry.signs.length + (entry.customSigns?.length ?? 0), 'signe')
              ]
                .filter(Boolean)
                .join(' · ')}
              {entry.note && <div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>« {entry.note} »</div>}
            </div>
          ) : (
            sheetIsPast && <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--brun2)' }}>Journal vide pour cette journée.</p>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {sheetIsPast && (
              <button
                type="button"
                className="cta-btn"
                onClick={() => {
                  setSheetDate(null);
                  onSelectDateForJournal(sheetDate);
                }}
                style={{ background: theme.cta }}
              >
                <Icon name="jour" size={17} color="#FFFFFF" strokeWidth={2.1} />
                {entry ? 'Modifier le journal' : 'Remplir le journal'}
              </button>
            )}
            {canAddWhole && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  hapticSuccess();
                  onAddPeriodFrom(sheetDate);
                  setSheetDate(null);
                }}
              >
                Mes règles ont commencé ce jour ({snapshot.periodLength} j)
              </button>
            )}
            {sheetIsPast && (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  hapticTap();
                  onTogglePeriodDate(sheetDate);
                  setSheetDate(null);
                }}
              >
                {sheetInPeriod || kind === 'period_logged' ? 'Retirer ce jour de règles' : 'Ajouter seulement ce jour'}
              </button>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button type="button" className="link-btn" onClick={() => setSheetDate(addDays(sheetDate, -1))}>
                Jour précédent
              </button>
              <button type="button" className="link-btn" onClick={() => setSheetDate(addDays(sheetDate, 1))}>
                Jour suivant
              </button>
            </div>
          </div>
        </Sheet>
      )}
    </div>
  );
}
