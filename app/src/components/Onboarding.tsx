import { useState } from 'react';
import { PastelSlider } from './PastelSlider';
import { addDays, toIsoDate } from '../engine/cycleEngine';
import { COLORS, THEMES } from '../theme/themes';
import type { ThemeId } from '../types/cycle';

export function Onboarding({
  onComplete
}: {
  onComplete: (opts: {
    lastPeriodStart: string;
    cycleLength: number;
    periodLength: number;
    enablePill: boolean;
    theme: ThemeId;
  }) => void;
}) {
  const today = toIsoDate(new Date());
  const [step, setStep] = useState(1);
  const [lastPeriodStart, setLastPeriodStart] = useState(addDays(today, -14));
  const [cycleLength, setCycleLength] = useState(28);
  const [periodLength, setPeriodLength] = useState(5);
  const [enablePill, setEnablePill] = useState(true);
  const [themeId, setThemeId] = useState<ThemeId>('rose');
  const theme = THEMES[themeId];

  return (
    <div
      className="app-shell"
      style={{
        padding: '28px 20px 32px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: `linear-gradient(180deg, ${theme.accentSoft} 0%, ${COLORS.bg} 34%)`
      }}
    >
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <span className="font-display" style={{ fontSize: 19, color: theme.accent }}>
            Tracking Diary
          </span>
          <span style={{ fontSize: 12, fontWeight: 700, color: COLORS.brun2 }}>
            Étape {step} / 3
          </span>
        </div>

        {/* Barre de progression douce */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 24 }}>
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              style={{
                height: 5,
                borderRadius: 99,
                background: s <= step ? theme.accent : COLORS.border
              }}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="card" style={{ padding: 18 }}>
            <h1 className="font-display" style={{ margin: '0 0 6px', fontSize: 22 }}>
              Quand ont commencé vos dernières règles?
            </h1>
            <p style={{ margin: '0 0 14px', fontSize: 13.5, color: COLORS.brun2 }}>
              Vous pourrez toujours ajouter ou corriger vos anciens cycles dans le calendrier.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
              {[
                { label: 'Aujourd’hui', delta: 0 },
                { label: 'Il y a 1 sem.', delta: -7 },
                { label: 'Il y a 2 sem.', delta: -14 },
                { label: 'Il y a 3 sem.', delta: -21 }
              ].map((preset) => {
                const d = addDays(today, preset.delta);
                const active = lastPeriodStart === d;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setLastPeriodStart(d)}
                    style={{
                      height: 32,
                      padding: '0 11px',
                      borderRadius: 99,
                      border: `1.5px solid ${active ? theme.accent : COLORS.border}`,
                      background: active ? theme.accentSoft : COLORS.bg,
                      color: active ? theme.accentDark : COLORS.brun,
                      fontSize: 12,
                      fontWeight: 700
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>
              Ou choisissez une date exacte
            </label>
            <input
              type="date"
              value={lastPeriodStart}
              max={today}
              onChange={(e) => setLastPeriodStart(e.target.value || today)}
              style={{
                width: '100%',
                height: 46,
                borderRadius: 14,
                border: `1.5px solid ${COLORS.border}`,
                padding: '0 14px',
                fontSize: 15,
                color: COLORS.brun,
                background: COLORS.bg
              }}
            />
          </div>
        )}

        {step === 2 && (
          <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h1 className="font-display" style={{ margin: '0 0 6px', fontSize: 22 }}>
                Votre rythme habituel
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: COLORS.brun2 }}>
                L’app s’adaptera automatiquement au fil de vos cycles notés.
              </p>
            </div>

            <PastelSlider
              id="onb-cycle"
              label="Durée habituelle du cycle"
              value={cycleLength}
              min={21}
              max={40}
              unit=" j"
              accent={theme.accent}
              trackSoft={theme.accentSoft}
              ticks={['21 j', '28 j', '35 j', '40 j']}
              onChange={setCycleLength}
            />

            <PastelSlider
              id="onb-period"
              label="Durée habituelle des règles"
              value={periodLength}
              min={2}
              max={8}
              unit=" j"
              accent={theme.accent}
              trackSoft={theme.accentSoft}
              ticks={['2 j', '5 j', '8 j']}
              onChange={setPeriodLength}
            />
          </div>
        )}

        {step === 3 && (
          <div className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <h1 className="font-display" style={{ margin: '0 0 6px', fontSize: 22 }}>
                Personnalisez votre carnet
              </h1>
              <p style={{ margin: 0, fontSize: 13.5, color: COLORS.brun2 }}>
                Tout reste modifiable à tout moment dans les réglages.
              </p>
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
                Voulez-vous un rappel quotidien pour la pilule?
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[
                  { val: true, label: 'Oui, activer' },
                  { val: false, label: 'Non, pas besoin' }
                ].map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setEnablePill(opt.val)}
                    style={{
                      height: 44,
                      borderRadius: 14,
                      border: `1.5px solid ${enablePill === opt.val ? theme.accent : COLORS.border}`,
                      background: enablePill === opt.val ? theme.accentSoft : COLORS.bg,
                      color: COLORS.brun,
                      fontWeight: 700,
                      fontSize: 13.5
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Ambiance pastel</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {(Object.keys(THEMES) as ThemeId[]).map((id) => {
                  const t = THEMES[id];
                  const active = themeId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setThemeId(id)}
                      style={{
                        padding: '10px 6px',
                        borderRadius: 14,
                        border: `1.5px solid ${active ? t.accent : COLORS.border}`,
                        background: active ? t.accentSoft : COLORS.card,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        color: COLORS.brun
                      }}
                    >
                      <span style={{ width: 22, height: 22, borderRadius: '50%', background: t.swatch }} />
                      <span>{t.name.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
        {step > 1 && (
          <button
            type="button"
            onClick={() => setStep(step - 1)}
            style={{
              height: 48,
              padding: '0 18px',
              borderRadius: 16,
              border: `1.5px solid ${COLORS.border}`,
              background: COLORS.card,
              color: COLORS.brun,
              fontWeight: 700
            }}
          >
            Retour
          </button>
        )}
        <button
          type="button"
          className="cta-btn"
          style={{
            background: `linear-gradient(135deg, ${theme.accentLight} 0%, ${theme.accent} 52%, ${theme.accentDark} 100%)`,
            boxShadow: '0 6px 18px rgba(74, 51, 45, 0.16)'
          }}
          onClick={() => {
            if (step < 3) setStep(step + 1);
            else
              onComplete({
                lastPeriodStart,
                cycleLength,
                periodLength,
                enablePill,
                theme: themeId
              });
          }}
        >
          {step < 3 ? 'Continuer' : 'Commencer'}
        </button>
      </div>
    </div>
  );
}
