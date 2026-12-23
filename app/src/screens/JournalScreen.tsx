import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icons';
import { PastelSlider } from '../components/PastelSlider';
import { Sheet } from '../components/Sheet';
import { CardTitle, ScreenHeader } from '../components/ui';
import { addDays, diffDays, formatDateFr, formatMonthYearFr, formatShortDateFr, PAIN_LABELS, parseIsoDate, SIGN_LABELS } from '../engine/cycleEngine';
import { rankSigns, RELIEF_LABELS } from '../engine/insights';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import type { FlowId, JournalEntry, MoodId, PainId, ReliefId, SignId } from '../types/cycle';
import { hapticTap } from '../utils/haptics';
import { FLOW_LABELS, MOOD_LABELS, plural } from '../utils/labels';

const DROP = 'M15 2c6 8 11 13 11 19a11 11 0 0 1-22 0C4 15 9 10 15 2z';

function DropSvg({ fillPct }: { fillPct: number }) {
  return (
    <svg aria-hidden="true" width="22" height="26" viewBox="0 0 30 34">
      <path d={DROP} fill="var(--card)" stroke={COLORS.fonce} strokeWidth="2" />
      {fillPct > 0 && <path d={DROP} fill={COLORS.fonce} style={{ clipPath: `inset(${100 - fillPct}% 0 0 0)` }} />}
    </svg>
  );
}

function FaceSvg({ bg, mouth, eyes = 'M12 16.5h.1M24 16.5h.1' }: { bg: string; mouth: string; eyes?: string }) {
  // Teintes fixes : le visage reste un pastel clair à traits foncés dans les deux modes
  return (
    <svg aria-hidden="true" width="34" height="34" viewBox="0 0 36 36" fill="none" stroke="#4A332D" strokeLinecap="round">
      <circle cx="18" cy="18" r="16" fill={bg} stroke="none" />
      <path d={eyes} strokeWidth="3" />
      <path d={mouth} strokeWidth="2" />
    </svg>
  );
}

const WEEKDAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

const MOODS: { id: MoodId; label: string; bg: string; mouth: string; eyes?: string }[] = [
  { id: 'joie', label: 'Joie', bg: '#FBE7A3', mouth: 'M11 22q7 6 14 0' },
  { id: 'calme', label: 'Calme', bg: '#CFE5C8', mouth: 'M13 23q5 2.5 10 0', eyes: 'M10 17q2.5 1.8 5 0M21 17q2.5 1.8 5 0' },
  { id: 'fatigue', label: 'Fatigue', bg: '#CBE2F4', mouth: 'M14 24h8', eyes: 'M10 17h5M21 17h5' },
  { id: 'irritee', label: 'Irritée', bg: '#F2B0C3', mouth: 'M12 24l3-2 3 2 3-2 3 2', eyes: 'M10 14l5 2.5M26 14l-5 2.5' },
  { id: 'triste', label: 'Triste', bg: '#B9D0E6', mouth: 'M12 25q6-5 12 0' }
];

const FLOWS: { id: FlowId; label: string; pct: number }[] = [
  { id: 'aucun', label: 'Aucun', pct: 0 },
  { id: 'traces', label: 'Traces', pct: 22 },
  { id: 'leger', label: 'Léger', pct: 45 },
  { id: 'moyen', label: 'Moyen', pct: 70 },
  { id: 'abondant', label: 'Abondant', pct: 100 }
];

const PAINS = Object.keys(PAIN_LABELS) as PainId[];
const SIGNS = Object.keys(SIGN_LABELS) as SignId[];
const RELIEFS = Object.keys(RELIEF_LABELS) as ReliefId[];
const SIGNS_SHOWN = 6;

function painWord(n: number): string {
  if (n === 0) return 'Aucune';
  if (n <= 3) return 'Légère';
  if (n <= 6) return 'Modérée';
  return n <= 8 ? 'Forte' : 'Intense';
}

function describe(e: JournalEntry): string {
  return [
    e.mood && MOOD_LABELS[e.mood],
    e.flow !== 'aucun' && FLOW_LABELS[e.flow],
    e.pains.length > 0 && `${e.pains.map((p) => PAIN_LABELS[p]).join(', ')} (${e.painIntensity}/10)`,
    e.reliefs?.length && `Soulagement : ${e.reliefs.map((r) => RELIEF_LABELS[r]).join(', ').toLowerCase()}`,
    ...e.signs.map((s) => SIGN_LABELS[s]),
    ...(e.customSigns ?? [])
  ]
    .filter(Boolean)
    .join(' · ');
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Libellés les plus fréquents du journal, proposés comme raccourcis de recherche. */
function frequentLabels(entries: JournalEntry[]): string[] {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const labels = [
      ...(e.mood ? [MOOD_LABELS[e.mood]] : []),
      ...e.pains.map((p) => PAIN_LABELS[p]),
      ...e.signs.map((x) => SIGN_LABELS[x]),
      ...(e.customSigns ?? [])
    ];
    for (const l of labels) counts.set(l, (counts.get(l) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l]) => l);
}

function JournalHistory({ entries, theme, onPick, onClose }: { entries: JournalEntry[]; theme: PastelTheme; onPick: (iso: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(40);
  const shortcuts = useMemo(() => frequentLabels(entries), [entries]);
  const results = useMemo(() => {
    // Tous les mots doivent être présents, dans n'importe quel ordre
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return entries.filter((e) => {
      const text = normalize(`${formatDateFr(e.date, true)} ${e.date.slice(0, 4)} ${describe(e)} ${e.note}`);
      return words.every((w) => text.includes(w));
    });
  }, [entries, query]);
  const shown = results.slice(0, limit);

  return (
    <Sheet title="Tout mon journal" subtitle={query.trim() ? `${plural(results.length, 'journée')} sur ${entries.length}` : `${plural(entries.length, 'journée')} dans le journal`} onClose={onClose}>
      <input
        type="search"
        className="field"
        aria-label="Rechercher dans le journal"
        placeholder="Crampes, octobre, un mot…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {shortcuts.length > 0 && (
        <div role="group" aria-label="Recherches rapides" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {shortcuts.map((label) => {
            const on = normalize(query.trim()) === normalize(label);
            return (
              <button
                key={label}
                type="button"
                className="chip"
                aria-pressed={on}
                onClick={() => {
                  hapticTap();
                  setQuery(on ? '' : label);
                }}
                style={{ borderColor: on ? theme.accent : 'var(--border)', background: on ? theme.accentSoft : 'var(--bg)', color: on ? theme.accentInk : 'var(--brun)' }}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}
      {results.length === 0 ? (
        <p style={{ fontSize: 14, color: 'var(--brun2)', textAlign: 'center', margin: '24px 0' }}>
          {entries.length === 0 ? 'Votre journal est encore vide.' : 'Aucune journée ne correspond.'}
        </p>
      ) : (
        <div style={{ marginTop: 8 }}>
          {shown.map((e, i) => {
            const date = parseIsoDate(e.date);
            const mood = MOODS.find((m) => m.id === e.mood);
            return (
              <Fragment key={e.date}>
                {shown[i - 1]?.date.slice(0, 7) !== e.date.slice(0, 7) && (
                  <h3 className="font-display" style={{ margin: '16px 0 0', fontSize: 15 }}>
                    {formatMonthYearFr(date.getFullYear(), date.getMonth())}
                  </h3>
                )}
                <button type="button" className="row-btn" onClick={() => onPick(e.date)} style={{ borderBottom: '1px solid var(--border)', padding: '12px 0', gap: 12 }}>
                  <span style={{ flex: 'none', width: 34 }}>{mood && <FaceSvg bg={mood.bg} mouth={mood.mouth} eyes={mood.eyes} />}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 700 }}>{formatDateFr(e.date, true)}</span>
                    <span style={{ display: 'block', fontSize: 13, color: 'var(--brun2)' }}>{describe(e)}</span>
                    {e.note && <span style={{ display: 'block', fontSize: 13, marginTop: 2, overflowWrap: 'anywhere' }}>« {e.note} »</span>}
                  </span>
                  <Icon name="right" size={16} color="var(--brun2)" />
                </button>
              </Fragment>
            );
          })}
          {results.length > limit && (
            <button type="button" className="btn" style={{ width: '100%', marginTop: 12 }} onClick={() => setLimit((n) => n + 60)}>
              Afficher plus
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}

export function JournalScreen({
  dateIso,
  todayIso,
  allJournal,
  customTags,
  theme,
  onChangeDate,
  onAddCustomTag,
  onRemoveCustomTag,
  onSave,
  onClearDay
}: {
  dateIso: string;
  todayIso: string;
  allJournal: Record<string, JournalEntry>;
  customTags: string[];
  theme: PastelTheme;
  onChangeDate: (iso: string) => void;
  onAddCustomTag: (tag: string) => void;
  onRemoveCustomTag: (tag: string) => void;
  onSave: (entry: JournalEntry) => void;
  onClearDay: (iso: string) => void;
}) {
  const [newTag, setNewTag] = useState('');
  const [managingTags, setManagingTags] = useState(false);
  const [allSigns, setAllSigns] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);

  const days = useMemo(() => {
    // De 4 semaines avant (ou plus si une date ancienne est ouverte) jusqu'à aujourd'hui
    const monthAgo = addDays(todayIso, -27);
    const start = dateIso < monthAgo ? addDays(dateIso, -7) : monthAgo;
    return Array.from({ length: diffDays(start, todayIso) + 1 }, (_, i) => addDays(start, i));
  }, [dateIso, todayIso]);

  useEffect(() => {
    const strip = stripRef.current;
    const pill = strip?.querySelector<HTMLElement>('[aria-current="date"]');
    if (strip && pill) strip.scrollLeft = pill.offsetLeft - strip.clientWidth / 2 + pill.clientWidth / 2;
  }, [dateIso, days]);

  const entry: JournalEntry = allJournal[dateIso] ?? {
    date: dateIso,
    flow: 'aucun',
    pains: [],
    painIntensity: 0,
    signs: [],
    customSigns: [],
    note: '',
    updatedAt: ''
  };
  const { mood, flow, pains, painIntensity, signs, note } = entry;
  const customSigns = entry.customSigns ?? [];
  const reliefs = entry.reliefs ?? [];
  const hasEntry = Boolean(allJournal[dateIso]);

  // La veille, sans la note : ce sont des mots propres à une journée
  const previous = allJournal[addDays(dateIso, -1)];
  const previousSummary = previous ? describe({ ...previous, reliefs: undefined }) : '';

  // Le jour ouvert ne compte pas, pour que l'ordre ne bouge pas sous le doigt
  const rankedSigns = useMemo(
    () => rankSigns(Object.values(allJournal).filter((e) => e.date !== dateIso), SIGNS, customTags),
    [allJournal, dateIso, customTags]
  );

  const commit = (patch: Partial<JournalEntry>) => onSave({ ...entry, ...patch, updatedAt: new Date().toISOString() });
  const toggle = <T extends string>(list: T[], id: T): T[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const addTag = () => {
    const clean = newTag.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!clean) return;
    hapticTap();
    const existing = customTags.find((t) => normalize(t) === normalize(clean)) ?? clean;
    onAddCustomTag(existing);
    if (!customSigns.includes(existing)) commit({ customSigns: [...customSigns, existing] });
    setNewTag('');
  };

  const goTo = (delta: number) => {
    hapticTap();
    const next = addDays(dateIso, delta);
    onChangeDate(next > todayIso ? todayIso : next);
  };

  const selected = (on: boolean) => ({
    borderColor: on ? theme.accent : 'var(--border)',
    background: on ? theme.accentSoft : 'var(--bg)',
    color: on ? theme.accentInk : 'var(--brun)'
  });

  const chip = (key: string, label: string, on: boolean, onClick: () => void) => (
    <button
      key={key}
      type="button"
      className={on ? 'chip pop-active' : 'chip'}
      aria-pressed={on}
      onClick={() => {
        hapticTap();
        onClick();
      }}
      style={selected(on)}
    >
      {label}
    </button>
  );

  const tile = (key: string, label: string, on: boolean, art: React.ReactNode, onClick: () => void) => (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      className={on ? 'tile pop-active' : 'tile'}
      onClick={() => {
        hapticTap();
        onClick();
      }}
      style={{ minHeight: 68, padding: '8px 0', borderRadius: 12, borderWidth: 1.5, borderStyle: 'solid', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, fontWeight: 600, ...selected(on) }}
    >
      {art}
      {label}
    </button>
  );
  const grid5 = { display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 4, margin: '0 -8px' } as const;

  return (
    <div className="screen-enter">
      <div style={{ background: 'var(--hdr-jour)' }}>
        <ScreenHeader
          title="Mon journal"
          bg="transparent"
          sub={dateIso === todayIso ? `Aujourd’hui, ${formatShortDateFr(dateIso)}` : formatDateFr(dateIso, true)}
          right={
            <>
              <button type="button" className="round-btn" aria-label="Rechercher dans tout le journal" onClick={() => setShowHistory(true)}>
                <Icon name="search" size={18} />
              </button>
              <button type="button" className="round-btn" aria-label="Jour précédent" onClick={() => goTo(-1)}>
                <Icon name="left" size={18} />
              </button>
              <button type="button" className="round-btn" aria-label="Jour suivant" disabled={dateIso >= todayIso} onClick={() => goTo(1)}>
                <Icon name="right" size={18} />
              </button>
            </>
          }
        />

        <div ref={stripRef} className="no-scrollbar" style={{ position: 'relative', display: 'flex', gap: 8, overflowX: 'auto', padding: '0 16px 12px' }}>
          {days.map((iso) => {
            const on = iso === dateIso;
            const isToday = iso === todayIso;
            return (
              <button
                key={iso}
                type="button"
                aria-current={on ? 'date' : undefined}
                aria-label={`${formatDateFr(iso, true)}${allJournal[iso] ? ', rempli' : ''}`}
                onClick={() => {
                  hapticTap();
                  onChangeDate(iso);
                }}
                style={{ flex: 'none', width: 48, padding: '8px 4px', borderRadius: 12, border: `1.5px solid ${on ? theme.accent : isToday ? theme.accentBorder : 'transparent'}`, background: on ? 'var(--card)' : 'var(--pill-date-bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, color: 'var(--brun)' }}
              >
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--brun2)' }}>{WEEKDAYS_SHORT[parseIsoDate(iso).getDay()]}</span>
                <span style={{ fontSize: 15, fontWeight: 700, color: on ? theme.accentInk : undefined }}>{Number(iso.slice(8))}</span>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: allJournal[iso] ? theme.accent : 'transparent' }} />
              </button>
            );
          })}
        </div>
      </div>

      <div className="page">
        {!hasEntry && previousSummary && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              hapticTap();
              commit({
                mood: previous.mood,
                flow: previous.flow,
                pains: previous.pains,
                painIntensity: previous.painIntensity,
                signs: previous.signs,
                customSigns: previous.customSigns
              });
            }}
            style={{ height: 'auto', padding: '8px 16px', background: 'var(--card)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}
          >
            <span>{dateIso === todayIso ? 'Comme hier' : 'Comme la veille'}</span>
            <span style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 400, color: 'var(--brun2)' }}>
              {previousSummary}
            </span>
          </button>
        )}

        <section className="card" style={{ padding: 16 }}>
          <CardTitle icon="jour" bg={COLORS.jaune} ink={COLORS.jauneDark}>
            Comment je me sens
          </CardTitle>
          <div style={grid5}>
            {MOODS.map((m) => tile(m.id, m.label, mood === m.id, <FaceSvg bg={m.bg} mouth={m.mouth} eyes={m.eyes} />, () => commit({ mood: mood === m.id ? undefined : m.id })))}
          </div>
        </section>

        <section className="card" style={{ padding: 16 }}>
          <CardTitle icon="drop" bg={COLORS.rose} ink={COLORS.fonceDark}>
            Flux menstruel
          </CardTitle>
          <div style={grid5}>{FLOWS.map((f) => tile(f.id, f.label, flow === f.id, <DropSvg fillPct={f.pct} />, () => commit({ flow: f.id })))}</div>
        </section>

        <section className="card" style={{ padding: 16 }}>
          <CardTitle icon="plus" bg={COLORS.sauge} ink={COLORS.saugeDark}>
            Douleurs
          </CardTitle>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {PAINS.map((id) =>
              chip(id, PAIN_LABELS[id], pains.includes(id), () => {
                const next = toggle(pains, id);
                commit({
                  pains: next,
                  painIntensity: next.length === 0 ? 0 : painIntensity || 3,
                  reliefs: next.length === 0 ? undefined : entry.reliefs
                });
              })
            )}
          </div>
          {/* L'intensité n'apparaît que lorsqu'elle sert */}
          {pains.length > 0 && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
              <PastelSlider
                id="intensite"
                label="Intensité"
                value={painIntensity}
                min={0}
                max={10}
                unit=" / 10"
                valueBadge={painWord(painIntensity)}
                accent={theme.accent}
                accentInk={theme.accentInk}
                trackSoft={theme.accentSoft}
                onChange={(v) => commit({ painIntensity: v })}
              />
              <div id="soulage" style={{ margin: '12px 0 8px', fontSize: 14, fontWeight: 600 }}>
                Ce qui a soulagé
              </div>
              <div role="group" aria-labelledby="soulage" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {RELIEFS.map((id) =>
                  chip(id, RELIEF_LABELS[id], reliefs.includes(id), () =>
                    commit({ reliefs: id === 'rien' ? (reliefs.includes('rien') ? [] : ['rien']) : toggle(reliefs.filter((r) => r !== 'rien'), id) })
                  )
                )}
              </div>
            </div>
          )}
        </section>

        <section className="card" style={{ padding: 16 }}>
          <CardTitle
            icon="check"
            bg={COLORS.bleu}
            ink={COLORS.bleuInk}
            right={
              customTags.length > 0 && (
                <button type="button" className="link-btn" aria-pressed={managingTags} onClick={() => setManagingTags((v) => !v)}>
                  {managingTags ? 'Terminer' : 'Gérer'}
                </button>
              )
            }
          >
            Autres signes
          </CardTitle>
          {managingTags ? (
            <>
              <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--brun2)' }}>
                Retirer un signe de la liste ne touche pas aux journées déjà notées.
              </p>
              {customTags.map((tag) => (
                <div key={tag} className="row-btn">
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{tag}</span>
                  <button
                    type="button"
                    className="round-btn hit"
                    aria-label={`Retirer ${tag}`}
                    onClick={() => {
                      hapticTap();
                      onRemoveCustomTag(tag);
                      if (customTags.length === 1) setManagingTags(false);
                    }}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              ))}
            </>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {rankedSigns.map(({ key, id, label }, i) => {
                  const on = id ? signs.includes(id) : customSigns.includes(label);
                  if (!allSigns && !on && i >= SIGNS_SHOWN) return null;
                  return chip(key, label, on, () => commit(id ? { signs: toggle(signs, id) } : { customSigns: toggle(customSigns, label) }));
                })}
                {/* Signes retirés de la liste mais présents ce jour-là */}
                {customSigns
                  .filter((tag) => !customTags.includes(tag))
                  .map((tag) => chip(`c-${tag}`, tag, true, () => commit({ customSigns: toggle(customSigns, tag) })))}
              </div>
              <button type="button" className="link-btn" aria-expanded={allSigns} onClick={() => setAllSigns((v) => !v)} style={{ marginTop: 4 }}>
                {allSigns ? 'Voir moins' : 'Voir plus ou ajouter un signe'}
              </button>
              {allSigns && <form
                style={{ display: 'flex', gap: 8, marginTop: 4 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  addTag();
                }}
              >
                <input
                  className="field"
                  value={newTag}
                  maxLength={40}
                  onChange={(e) => setNewTag(e.target.value)}
                  aria-label="Nouveau signe personnel"
                  placeholder="Un signe à vous (ex. migraine)"
                  enterKeyHint="done"
                />
                <button type="submit" className="btn" disabled={!newTag.trim()} style={{ border: 0, background: theme.accentSoft, color: theme.accentInk }}>
                  Ajouter
                </button>
              </form>}
            </>
          )}
        </section>

        <section className="card" style={{ padding: 16 }}>
          <CardTitle icon="file" bg={COLORS.jaune} ink={COLORS.jauneDark}>
            Note personnelle
          </CardTitle>
          <textarea
            aria-label="Note personnelle"
            className="field"
            rows={3}
            value={note}
            onChange={(e) => commit({ note: e.target.value })}
            placeholder="Ce que vous voulez retenir de cette journée"
            style={{ height: 'auto', minHeight: 84, padding: '12px 16px', lineHeight: 1.45, resize: 'vertical' }}
          />
        </section>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, fontSize: 13, color: 'var(--brun2)' }}>
          <span>{hasEntry ? 'Enregistré automatiquement' : 'Tout s’enregistre au fur et à mesure'}</span>
          {hasEntry && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                hapticTap();
                onClearDay(dateIso);
              }}
            >
              Effacer ce jour
            </button>
          )}
        </div>
      </div>

      {showHistory && (
        <JournalHistory
          theme={theme}
          entries={Object.values(allJournal).sort((a, b) => b.date.localeCompare(a.date))}
          onClose={() => setShowHistory(false)}
          onPick={(iso) => {
            setShowHistory(false);
            onChangeDate(iso);
            window.scrollTo(0, 0);
          }}
        />
      )}
    </div>
  );
}
