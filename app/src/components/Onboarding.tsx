import { useLayoutEffect, useState } from 'react';
import { addDays } from '../engine/cycleEngine';
import { getTheme } from '../theme/themes';
import type { AppData, PillConfig, ThemeId } from '../types/cycle';
import { useBackClose } from '../utils/backStack';
import { hapticTap } from '../utils/haptics';
import { RestoreSheet } from './BackupSheets';
import { PackEditor } from './PackEditor';
import { PastelSlider } from './PastelSlider';
import { ThemePicker } from './ThemePicker';

const STEPS = 3;

export function Onboarding({
  dark,
  todayIso,
  onRestore,
  onComplete
}: {
  dark: boolean;
  todayIso: string;
  onRestore: (data: AppData) => void;
  onComplete: (opts: { lastPeriodStart: string | null; cycleLength: number; periodLength: number; pill: Partial<PillConfig>; theme: ThemeId }) => void;
}) {
  const [step, setStep] = useState(1);
  // undefined : pas encore répondu ; null : « je ne sais plus »
  const [lastStart, setLastStart] = useState<string | null | undefined>(undefined);
  const [cycleLength, setCycleLength] = useState(28);
  const [periodLength, setPeriodLength] = useState(5);
  const [onPill, setOnPill] = useState<boolean | undefined>(undefined);
  const [pack, setPack] = useState({ activePills: 21, placeboPills: 7, packStartDate: todayIso });
  const [themeId, setThemeId] = useState<ThemeId>('rose');
  const [restoring, setRestoring] = useState(false);
  const theme = getTheme(themeId, dark);
  useBackClose(() => setStep((s) => s - 1), step > 1);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const canContinue = step === 1 ? lastStart !== undefined : step === 3 ? onPill !== undefined : true;
  const choice = (on: boolean) => ({
    borderColor: on ? theme.accent : undefined,
    background: on ? theme.accentSoft : undefined,
    color: on ? theme.accentInk : undefined
  });
  const heading = (title: string, sub: string) => (
    <>
      <h1 className="font-display" style={{ margin: '0 0 8px', fontSize: 22, lineHeight: 1.2 }}>
        {title}
      </h1>
      <p style={{ margin: '0 0 20px', fontSize: 14, color: 'var(--brun2)' }}>{sub}</p>
    </>
  );

  return (
    <div
      className="app-shell"
      style={{
        padding: 'calc(24px + var(--sat)) 20px calc(24px + var(--sab))',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: `linear-gradient(180deg, ${theme.accentSoft} 0%, var(--bg) 34%)`
      }}
    >
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <span className="font-display" style={{ fontSize: 20, color: theme.accentInk }}>
            Tracking Diary
          </span>
          <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--brun2)' }}>
            {step} sur {STEPS}
          </span>
        </div>
        <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${STEPS}, 1fr)`, gap: 8, marginBottom: 20 }}>
          {Array.from({ length: STEPS }, (_, i) => (
            <div key={i} style={{ height: 5, borderRadius: 99, background: i < step ? theme.accent : 'var(--border)' }} />
          ))}
        </div>

        <div key={step} className="card screen-enter" style={{ padding: 16 }}>
          {step === 1 && (
            <>
              {heading('Quand ont commencé vos dernières règles?', 'Une date approximative suffit. Vous pourrez la corriger dans le calendrier.')}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {[
                  { label: 'Aujourd’hui', delta: 0 },
                  { label: 'Il y a 1 semaine', delta: -7 },
                  { label: 'Il y a 2 semaines', delta: -14 },
                  { label: 'Il y a 3 semaines', delta: -21 }
                ].map((p) => {
                  const d = addDays(todayIso, p.delta);
                  return (
                    <button
                      key={p.label}
                      type="button"
                      className="chip"
                      aria-pressed={lastStart === d}
                      style={choice(lastStart === d)}
                      onClick={() => {
                        hapticTap();
                        setLastStart(d);
                      }}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
              <label style={{ fontSize: 13, fontWeight: 700 }}>
                Date exacte
                <input
                  type="date"
                  className="field"
                  value={lastStart ?? ''}
                  max={todayIso}
                  onChange={(e) => {
                    const v = e.target.value;
                    setLastStart(v && v <= todayIso ? v : undefined);
                  }}
                  style={{ marginTop: 8, height: 48 }}
                />
              </label>
              <button
                type="button"
                className="btn"
                aria-pressed={lastStart === null}
                style={{ width: '100%', marginTop: 12, ...choice(lastStart === null) }}
                onClick={() => {
                  hapticTap();
                  setLastStart(null);
                }}
              >
                Je ne m’en souviens plus
              </button>
            </>
          )}

          {step === 2 && (
            <>
              {heading('Votre rythme habituel', 'Laissez tel quel si vous ne savez pas : l’app s’ajuste à vos cycles notés.')}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <PastelSlider
                  id="onb-cycle"
                  label="D’un début de règles au suivant"
                  value={cycleLength}
                  min={21}
                  max={45}
                  unit=" j"
                  accent={theme.accent}
                  accentInk={theme.accentInk}
                  trackSoft={theme.accentSoft}
                  onChange={setCycleLength}
                />
                <PastelSlider
                  id="onb-period"
                  label="Durée des règles"
                  value={periodLength}
                  min={2}
                  max={8}
                  unit=" j"
                  accent={theme.accent}
                  accentInk={theme.accentInk}
                  trackSoft={theme.accentSoft}
                  onChange={setPeriodLength}
                />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              {heading('Prenez-vous la pilule?', 'Si oui, vous aurez un rappel quotidien, et l’ovulation ne sera pas affichée.')}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
                {[
                  { val: true, label: 'Oui' },
                  { val: false, label: 'Non' }
                ].map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    className="btn"
                    aria-pressed={onPill === o.val}
                    style={{ minHeight: 48, ...choice(onPill === o.val) }}
                    onClick={() => {
                      hapticTap();
                      setOnPill(o.val);
                    }}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {onPill && (
                <div style={{ marginBottom: 16 }}>
                  <PackEditor
                    pill={pack}
                    packStart={pack.packStartDate}
                    todayIso={todayIso}
                    theme={theme}
                    onChange={(patch) => setPack((p) => ({ ...p, ...(patch as Partial<typeof p>) }))}
                  />
                </div>
              )}
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Couleur de l’app</div>
              <ThemePicker value={themeId} dark={dark} onChange={setThemeId} />
            </>
          )}
        </div>
      </div>

      <div style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', gap: 12 }}>
          {step > 1 && (
            <button type="button" className="btn" style={{ minHeight: 48 }} onClick={() => setStep(step - 1)}>
              Retour
            </button>
          )}
          <button
            type="button"
            className="cta-btn"
            disabled={!canContinue}
            style={{ background: theme.cta }}
            onClick={() => {
              hapticTap();
              if (step < STEPS) setStep(step + 1);
              else
                onComplete({
                  lastPeriodStart: lastStart ?? null,
                  cycleLength,
                  periodLength,
                  pill: { enabled: Boolean(onPill), ...(onPill ? pack : {}) },
                  theme: themeId
                });
            }}
          >
            {step < STEPS ? 'Continuer' : 'Commencer'}
          </button>
        </div>
        {step === 1 && (
          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <button type="button" className="link-btn" onClick={() => setRestoring(true)}>
              J’ai déjà une sauvegarde
            </button>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--brun2)' }}>Vos réponses restent sur ce téléphone.</p>
          </div>
        )}
      </div>

      {restoring && <RestoreSheet theme={theme} warnOverwrite={false} onRestore={onRestore} onClose={() => setRestoring(false)} />}
    </div>
  );
}
