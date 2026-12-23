import { useEffect, useState } from 'react';
import { Icon } from '../components/Icons';
import { PastelSlider } from '../components/PastelSlider';
import { addDays, formatDateFr, parseIsoDate, toIsoDate } from '../engine/cycleEngine';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { FlowId, JournalEntry, MoodId, PainId, SignId } from '../types/cycle';
import { hapticTap } from '../utils/haptics';

function DropSvg({ fillPct }: { fillPct: number }) {
  return (
    <svg aria-hidden="true" width="22" height="26" viewBox="0 0 30 34">
      <path
        d="M15 2c6 8 11 13 11 19a11 11 0 0 1-22 0C4 15 9 10 15 2z"
        fill="#FFFFFF"
        stroke={COLORS.fonce}
        strokeWidth="2"
      />
      {fillPct > 0 && (
        <path
          d="M15 2c6 8 11 13 11 19a11 11 0 0 1-22 0C4 15 9 10 15 2z"
          fill={COLORS.fonce}
          style={{ clipPath: `inset(${100 - fillPct}% 0 0 0)` }}
        />
      )}
    </svg>
  );
}

function FaceSvg({ bg, mouth, eyes = 'M12 16.5h.1M24 16.5h.1' }: { bg: string; mouth: string; eyes?: string }) {
  return (
    <svg aria-hidden="true" width="32" height="32" viewBox="0 0 36 36" fill="none" stroke={COLORS.brun} strokeLinecap="round">
      <circle cx="18" cy="18" r="16" fill={bg} stroke="none" />
      <path d={eyes} strokeWidth="3" />
      <path d={mouth} strokeWidth="2" />
    </svg>
  );
}

const WEEKDAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function JournalScreen({
  dateIso,
  allJournal,
  existingEntry,
  customTags,
  theme,
  onChangeDate,
  onAddCustomTag,
  onSave
}: {
  dateIso: string;
  allJournal: Record<string, JournalEntry>;
  existingEntry?: JournalEntry;
  customTags: string[];
  theme: PastelTheme;
  onChangeDate: (iso: string) => void;
  onAddCustomTag: (tag: string) => void;
  onSave: (entry: JournalEntry, silent?: boolean) => void;
}) {
  const todayIso = toIsoDate(new Date());
  const [mood, setMood] = useState<MoodId | undefined>(existingEntry?.mood);
  const [flow, setFlow] = useState<FlowId>(existingEntry?.flow ?? 'aucun');
  const [pains, setPains] = useState<PainId[]>(existingEntry?.pains ?? []);
  const [painIntensity, setPainIntensity] = useState<number>(existingEntry?.painIntensity ?? 0);
  const [signs, setSigns] = useState<SignId[]>(existingEntry?.signs ?? []);
  const [customSigns, setCustomSigns] = useState<string[]>(existingEntry?.customSigns ?? []);
  const [newTagInput, setNewTagInput] = useState('');
  const [note, setNote] = useState<string>(existingEntry?.note ?? '');
  const [autoSavedLabel, setAutoSavedLabel] = useState(false);

  useEffect(() => {
    setMood(existingEntry?.mood);
    setFlow(existingEntry?.flow ?? 'aucun');
    setPains(existingEntry?.pains ?? []);
    setPainIntensity(existingEntry?.painIntensity ?? 0);
    setSigns(existingEntry?.signs ?? []);
    setCustomSigns(existingEntry?.customSigns ?? []);
    setNote(existingEntry?.note ?? '');
    setAutoSavedLabel(Boolean(existingEntry));
  }, [dateIso, existingEntry]);

  const commitAuto = (patch: Partial<JournalEntry>) => {
    const nextEntry: JournalEntry = {
      date: dateIso,
      mood,
      flow,
      pains,
      painIntensity,
      signs,
      customSigns,
      note: note.trim(),
      ...patch,
      updatedAt: new Date().toISOString()
    };
    onSave(nextEntry, true);
    setAutoSavedLabel(true);
  };

  // Bandeau rapide de 7 jours autour de la date sélectionnée
  const weekStrip = Array.from({ length: 7 }, (_, i) => addDays(dateIso, i - 3));

  const togglePain = (id: PainId) => {
    hapticTap();
    const next = pains.includes(id) ? pains.filter((x) => x !== id) : [...pains, id];
    const nextInt = next.length === 0 ? 0 : painIntensity === 0 ? 3 : painIntensity;
    setPains(next);
    setPainIntensity(nextInt);
    commitAuto({ pains: next, painIntensity: nextInt });
  };

  const toggleSign = (id: SignId) => {
    hapticTap();
    const next = signs.includes(id) ? signs.filter((x) => x !== id) : [...signs, id];
    setSigns(next);
    commitAuto({ signs: next });
  };

  const toggleCustomSign = (tag: string) => {
    hapticTap();
    const next = customSigns.includes(tag) ? customSigns.filter((x) => x !== tag) : [...customSigns, tag];
    setCustomSigns(next);
    commitAuto({ customSigns: next });
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim();
    if (!clean) return;
    onAddCustomTag(clean);
    const next = customSigns.includes(clean) ? customSigns : [...customSigns, clean];
    setCustomSigns(next);
    setNewTagInput('');
    commitAuto({ customSigns: next });
  };

  const handleSave = () => {
    onSave(
      {
        date: dateIso,
        mood,
        flow,
        pains,
        painIntensity,
        signs,
        customSigns,
        note: note.trim(),
        updatedAt: new Date().toISOString()
      },
      false
    );
    setAutoSavedLabel(true);
  };

  const moods: { id: MoodId; label: string; bg: string; mouth: string; eyes?: string }[] = [
    { id: 'joie', label: 'Joie', bg: COLORS.jaune, mouth: 'M11 22q7 6 14 0' },
    { id: 'calme', label: 'Calme', bg: COLORS.sauge, mouth: 'M13 23q5 2.5 10 0', eyes: 'M10 17q2.5 1.8 5 0M21 17q2.5 1.8 5 0' },
    { id: 'fatigue', label: 'Fatigue', bg: COLORS.bleu, mouth: 'M14 24h8', eyes: 'M10 17h5M21 17h5' },
    { id: 'irritee', label: 'Irritée', bg: COLORS.roseMid, mouth: 'M12 24l3-2 3 2 3-2 3 2', eyes: 'M10 14l5 2.5M26 14l-5 2.5' },
    { id: 'triste', label: 'Triste', bg: '#D2E4F2', mouth: 'M12 25q6-5 12 0' }
  ];

  const flows: { id: FlowId; label: string; pct: number }[] = [
    { id: 'aucun', label: 'Aucun', pct: 0 },
    { id: 'traces', label: 'Traces', pct: 22 },
    { id: 'leger', label: 'Léger', pct: 45 },
    { id: 'moyen', label: 'Moyen', pct: 70 },
    { id: 'abondant', label: 'Abondant', pct: 100 }
  ];

  const painList: { id: PainId; label: string }[] = [
    { id: 'crampes', label: 'Crampes' },
    { id: 'dos', label: 'Dos' },
    { id: 'tete', label: 'Tête' },
    { id: 'seins', label: 'Seins' },
    { id: 'ballonnements', label: 'Ballonnements' }
  ];

  const signList: { id: SignId; label: string }[] = [
    { id: 'acne', label: 'Acné' },
    { id: 'nausees', label: 'Nausées' },
    { id: 'fringales', label: 'Fringales' },
    { id: 'sommeil', label: 'Mauvais sommeil' },
    { id: 'energie', label: 'Énergie' }
  ];

  return (
    <div className="screen-enter">
      <div
        style={{
          background: `linear-gradient(180deg, #FBEBA8 0%, #FDF6DA 58%, ${COLORS.bg} 100%)`,
          padding: '18px 18px 12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: COLORS.brun2 }}>{formatDateFr(dateIso, true)}</div>
            <h1 className="font-display" style={{ margin: 0, fontSize: 21, color: COLORS.brun }}>
              Mon journal
            </h1>
          </div>
          {dateIso !== todayIso && (
            <button
              type="button"
              onClick={() => onChangeDate(todayIso)}
              style={{
                height: 32,
                padding: '0 11px',
                borderRadius: 11,
                border: `1px solid ${COLORS.border}`,
                background: COLORS.card,
                color: COLORS.brun,
                fontSize: 12,
                fontWeight: 700
              }}
            >
              Aujourd’hui
            </button>
          )}
        </div>

        {/* Bandeau rapide de 7 jours */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 5, marginTop: 12 }}>
          {weekStrip.map((iso) => {
            const dt = parseIsoDate(iso);
            const selected = iso === dateIso;
            const hasLog = Boolean(allJournal[iso]);
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onChangeDate(iso)}
                style={{
                  padding: '7px 2px',
                  borderRadius: 14,
                  border: `1.5px solid ${selected ? theme.accent : 'transparent'}`,
                  background: selected ? COLORS.card : 'rgba(255,255,255,0.55)',
                  boxShadow: selected ? 'var(--shadow)' : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  color: COLORS.brun
                }}
              >
                <span style={{ fontSize: 10, fontWeight: 600, color: COLORS.brun2 }}>
                  {WEEKDAYS_SHORT[dt.getDay()]}
                </span>
                <span style={{ fontSize: 13.5, fontWeight: 700, color: selected ? theme.accent : COLORS.brun }}>
                  {dt.getDate()}
                </span>
                <span
                  style={{
                    width: 4,
                    height: 4,
                    borderRadius: '50%',
                    background: hasLog ? theme.accent : 'transparent'
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ padding: '4px 18px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* Humeur */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.jaune, display: 'grid', placeItems: 'center' }}>
              <Icon name="jour" size={13} color={COLORS.jauneDark} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Comment je me sens</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 5 }}>
            {moods.map((m) => {
              const on = mood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  className={on ? 'pop-active' : undefined}
                  aria-pressed={on}
                  onClick={() => {
                    hapticTap();
                    const nextMood = on ? undefined : m.id;
                    setMood(nextMood);
                    commitAuto({ mood: nextMood });
                  }}
                  style={{
                    minHeight: 62,
                    padding: '6px 2px',
                    border: `1.5px solid ${on ? theme.accent : COLORS.border}`,
                    borderRadius: 14,
                    background: on ? theme.accentSoft : COLORS.bg,
                    color: COLORS.brun,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    fontSize: 11,
                    fontWeight: 600
                  }}
                >
                  <FaceSvg bg={m.bg} mouth={m.mouth} eyes={m.eyes} />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Flux menstruel */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.rose, display: 'grid', placeItems: 'center' }}>
              <Icon name="drop" size={13} color={COLORS.fonce} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Flux menstruel</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 5 }}>
            {flows.map((f) => {
              const on = flow === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={on ? 'pop-active' : undefined}
                  aria-pressed={on}
                  onClick={() => {
                    hapticTap();
                    setFlow(f.id);
                    commitAuto({ flow: f.id });
                  }}
                  style={{
                    minHeight: 62,
                    padding: '6px 2px',
                    border: `1.5px solid ${on ? theme.accent : COLORS.border}`,
                    borderRadius: 14,
                    background: on ? theme.accentSoft : COLORS.bg,
                    color: COLORS.brun,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    fontSize: 11,
                    fontWeight: 600
                  }}
                >
                  <DropSvg fillPct={f.pct} />
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Douleurs */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.sauge, display: 'grid', placeItems: 'center' }}>
              <Icon name="plus" size={13} color={COLORS.saugeDark} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Douleurs</h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {painList.map((p) => {
              const on = pains.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => togglePain(p.id)}
                  style={{
                    minHeight: 34,
                    padding: '0 12px',
                    border: `1.5px solid ${on ? theme.accent : COLORS.border}`,
                    borderRadius: 99,
                    background: on ? theme.accentSoft : COLORS.bg,
                    color: COLORS.brun,
                    fontSize: 12.5,
                    fontWeight: 600
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: `1px solid ${COLORS.border}` }}>
            <PastelSlider
              id="intensite"
              label="Intensité"
              value={painIntensity}
              min={0}
              max={10}
              unit=" / 10"
              valueBadge={
                painIntensity === 0
                  ? 'Aucune'
                  : painIntensity <= 3
                    ? 'Légère'
                    : painIntensity <= 6
                      ? 'Modérée'
                      : painIntensity <= 8
                        ? 'Forte'
                        : 'Intense'
              }
              accent={theme.accent}
              trackSoft={theme.accentSoft}
              ticks={['0', 'Légère', 'Modérée', 'Forte', '10']}
              onChange={(v) => {
                setPainIntensity(v);
                commitAuto({ painIntensity: v });
              }}
            />
          </div>
        </section>

        {/* Autres signes */}
        <section className="card" style={{ padding: '13px 14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <span style={{ width: 24, height: 24, borderRadius: 8, background: COLORS.bleu, display: 'grid', placeItems: 'center' }}>
              <Icon name="check" size={13} color={COLORS.bleuInk} strokeWidth={2.1} />
            </span>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: COLORS.brun }}>Autres signes</h2>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {signList.map((s) => {
              const on = signs.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleSign(s.id)}
                  style={{
                    minHeight: 34,
                    padding: '0 12px',
                    border: `1.5px solid ${on ? theme.accent : COLORS.border}`,
                    borderRadius: 99,
                    background: on ? theme.accentSoft : COLORS.bg,
                    color: COLORS.brun,
                    fontSize: 12.5,
                    fontWeight: 600
                  }}
                >
                  {s.label}
                </button>
              );
            })}
            {customTags.map((tag) => {
              const on = customSigns.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCustomSign(tag)}
                  style={{
                    minHeight: 34,
                    padding: '0 12px',
                    border: `1.5px solid ${on ? theme.accent : COLORS.border}`,
                    borderRadius: 99,
                    background: on ? theme.accentSoft : COLORS.bg,
                    color: COLORS.brun,
                    fontSize: 12.5,
                    fontWeight: 600
                  }}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 9 }}>
            <input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="Ajouter un signe perso (ex. Migraine)"
              style={{
                flex: 1,
                height: 34,
                borderRadius: 11,
                border: `1px solid ${COLORS.border}`,
                background: COLORS.bg,
                padding: '0 10px',
                fontSize: 12
              }}
            />
            <button
              type="button"
              onClick={handleAddTag}
              style={{
                height: 34,
                padding: '0 12px',
                borderRadius: 11,
                border: 0,
                background: theme.accentSoft,
                color: theme.accentDark,
                fontSize: 12,
                fontWeight: 700
              }}
            >
              + Ajouter
            </button>
          </div>
        </section>

        {/* Note libre */}
        <div className="card" style={{ padding: '11px 14px' }}>
          <label htmlFor="note" style={{ display: 'block', fontSize: 13, fontWeight: 700, color: COLORS.brun, marginBottom: 6 }}>
            Note personnelle
          </label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              commitAuto({ note: e.target.value.trim() });
            }}
            placeholder="Ajouter une note sur ma journée..."
            style={{
              width: '100%',
              height: 54,
              border: `1px solid ${COLORS.border}`,
              borderRadius: 12,
              background: COLORS.bg,
              padding: '8px 10px',
              fontSize: 13,
              color: COLORS.brun,
              resize: 'none'
            }}
          />
        </div>

        <button
          type="button"
          className="cta-btn"
          onClick={handleSave}
          style={{
            height: 46,
            borderRadius: 15,
            background: autoSavedLabel
              ? COLORS.saugeDark
              : `linear-gradient(135deg, ${theme.accentLight} 0%, ${theme.accent} 52%, ${theme.accentDark} 100%)`,
            boxShadow: '0 6px 18px rgba(200, 75, 120, 0.22)'
          }}
        >
          {autoSavedLabel ? 'Enregistré automatiquement ✓' : 'Enregistrer ma journée'}
        </button>
      </div>
    </div>
  );
}
