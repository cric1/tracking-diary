import { addDays, formatDateFr, parseIsoDate } from '../engine/cycleEngine';
import type { JournalEntry, MoodId } from '../types/cycle';
import { hapticTap } from '../utils/haptics';
import { MOOD_COLORS } from '../utils/labels';
import { Flower } from './PhaseArt';

const DAYS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const HEIGHTS = [30, 38, 33, 41, 35, 39, 32];

/** Les sept derniers jours : une fleur par journée notée, sans série à « briser ». */
export function Garden({ journal, todayIso, onOpenDay }: { journal: Record<string, JournalEntry>; todayIso: string; onOpenDay: (iso: string) => void }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(todayIso, i - 6));
  return (
    <div className="garden">
      {days.map((iso, i) => {
        const entry = journal[iso];
        const isToday = iso === todayIso;
        const top = 62 - HEIGHTS[i];
        return (
          <button
            key={iso}
            type="button"
            aria-label={`${formatDateFr(iso, true)}, ${entry ? 'journée notée' : 'à noter'}`}
            onClick={() => {
              hapticTap();
              onOpenDay(iso);
            }}
          >
            <svg aria-hidden="true" width="40" height="72" viewBox="0 0 40 72" style={{ overflow: 'visible' }}>
              {entry ? (
                <g className="garden-flower" style={{ animationDelay: `${i * 70}ms, ${i * -420}ms` }}>
                  <path d={`M20 70Q${i % 2 ? 17 : 23} ${(70 + top) / 2} 20 ${top}`} stroke="#7FAE72" strokeWidth="2.600" fill="none" strokeLinecap="round" />
                  <path d="M20 58q-9-1-10-8 9-1 10 8zM20 63q8-2 9-8-8 0-9 8z" fill="#94BC88" />
                  <Flower x={20} y={top} color={MOOD_COLORS[entry.mood as MoodId] ?? '#F2B0C3'} scale={1.05} />
                </g>
              ) : isToday ? (
                <g className="garden-seed">
                  <circle cx="20" cy="50" r="12" fill="var(--card)" stroke="#7FAE72" strokeWidth="1.800" strokeDasharray="3.500 3" />
                  <path d="M20 45v10M15 50h10" stroke="var(--sauge-ink)" strokeWidth="2.200" strokeLinecap="round" />
                </g>
              ) : (
                <path d="M20 70v-9M20 63q-6 0-7-5 6 0 7 5zM20 62q5-1 6-5-5 0-6 5z" stroke="#94BC88" strokeWidth="1.600" fill="#C7DFBF" strokeLinecap="round" opacity="0.750" />
              )}
            </svg>
            <span style={{ fontWeight: isToday ? 800 : 600 }}>{DAYS[parseIsoDate(iso).getDay()]}</span>
          </button>
        );
      })}
    </div>
  );
}
