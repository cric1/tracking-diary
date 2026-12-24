import { useCallback, useEffect, useRef, useState } from 'react';
import { COLORS, type PastelTheme } from '../theme/themes';
import { Icon } from './Icons';
import { hapticMedium, hapticSuccess, hapticTap } from '../utils/haptics';

const PIN_LENGTH = 4;
const FREE_TRIES = 5;
const TRIES_KEY = 'tracking_diary_essais_pin';

/** Essais ratés, conservés même si l'app est fermée pour contourner l'attente. */
function readTries(): { count: number; until: number } {
  try {
    const v = JSON.parse(localStorage.getItem(TRIES_KEY) ?? '') as { count: number; until: number };
    return { count: Number(v.count) || 0, until: Number(v.until) || 0 };
  } catch {
    return { count: 0, until: 0 };
  }
}
function writeTries(count: number, until: number) {
  try {
    if (count === 0) localStorage.removeItem(TRIES_KEY);
    else localStorage.setItem(TRIES_KEY, JSON.stringify({ count, until }));
  } catch {
    // Stockage indisponible
  }
}

const KEYPAD_ROWS: Array<Array<string | null>> = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  [null, '0', 'backspace']
];

export interface LockScreenProps {
  theme: PastelTheme;
  onVerify: (pin: string) => Promise<boolean>;
  onUnlocked: () => void;
  onCancel?: () => void;
  /** Présent si l’empreinte est acceptée : vrai quand elle est reconnue. */
  onFingerprint?: () => Promise<boolean>;
  mode?: 'verify' | 'setup';
  title?: string;
  subtitle?: string;
}

export function LockScreen({
  theme,
  onVerify,
  onUnlocked,
  onCancel,
  onFingerprint,
  mode = 'verify',
  title,
  subtitle
}: LockScreenProps) {
  const [digits, setDigits] = useState<string>('');
  const [firstEntry, setFirstEntry] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shakeCount, setShakeCount] = useState(0);

  const [waitUntil, setWaitUntil] = useState(() => (mode === 'verify' ? readTries().until : 0));
  const [now, setNow] = useState(() => Date.now());
  const waitSeconds = Math.max(0, Math.ceil((waitUntil - now) / 1000));
  const blocked = isVerifying || waitSeconds > 0;
  useEffect(() => {
    if (waitUntil <= Date.now()) return;
    const t = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(t);
  }, [waitUntil]);

  const triggerError = useCallback((message: string) => {
    hapticMedium();
    setErrorMessage(message);
    setShakeCount((c) => c + 1);
    setDigits('');
  }, []);

  const submitPin = useCallback(
    async (pin: string) => {
      if (mode === 'setup') {
        if (firstEntry === null) {
          setFirstEntry(pin);
          setDigits('');
          setErrorMessage(null);
          return;
        }
        if (pin !== firstEntry) {
          setFirstEntry(null);
          triggerError('Les codes ne correspondent pas. Réessayez.');
          return;
        }
      }

      setIsVerifying(true);
      try {
        const ok = await onVerify(pin);
        if (ok) {
          hapticSuccess();
          setDigits('');
          setFirstEntry(null);
          setErrorMessage(null);
          if (mode === 'verify') writeTries(0, 0);
          onUnlocked();
        } else {
          if (mode === 'setup') {
            setFirstEntry(null);
          } else {
            // 30 s après 5 échecs, puis le double à chaque nouvel échec (max. 15 min)
            const count = readTries().count + 1;
            const wait = count >= FREE_TRIES ? Math.min(900, 30 * 2 ** (count - FREE_TRIES)) * 1000 : 0;
            const until = wait ? Date.now() + wait : 0;
            writeTries(count, until);
            setNow(Date.now());
            setWaitUntil(until);
          }
          triggerError('Code incorrect. Réessayez.');
        }
      } catch {
        triggerError('Vérification impossible. Réessayez.');
      } finally {
        setIsVerifying(false);
      }
    },
    [firstEntry, mode, onUnlocked, onVerify, triggerError]
  );

  const askingRef = useRef(false);
  const tryFingerprint = useCallback(async () => {
    if (!onFingerprint || askingRef.current) return;
    askingRef.current = true;
    const ok = await onFingerprint();
    askingRef.current = false;
    if (!ok) return;
    hapticSuccess();
    writeTries(0, 0);
    onUnlocked();
  }, [onFingerprint, onUnlocked]);
  // Demandée tout de suite ; le code reste toujours possible
  useEffect(() => {
    void tryFingerprint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDigit = useCallback(
    (digit: string) => {
      if (blocked || digits.length >= PIN_LENGTH) return;
      hapticTap();
      setErrorMessage(null);
      const next = digits + digit;
      setDigits(next);
      if (next.length === PIN_LENGTH) void submitPin(next);
    },
    [blocked, digits, submitPin]
  );

  const handleBackspace = useCallback(() => {
    if (isVerifying) return;
    hapticTap();
    setErrorMessage(null);
    setDigits((prev) => prev.slice(0, -1));
  }, [isVerifying]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleDigit]);

  const resolvedTitle =
    title ??
    (mode === 'setup'
      ? firstEntry === null
        ? 'Créer votre code PIN'
        : 'Confirmer votre code PIN'
      : 'Tracking Diary');

  const resolvedSubtitle =
    subtitle ??
    (mode === 'setup'
      ? firstEntry === null
        ? 'Choisissez 4 chiffres pour protéger votre journal'
        : 'Saisissez une seconde fois votre code à 4 chiffres'
      : 'Entrez votre code à 4 chiffres');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={resolvedTitle}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding:
          'calc(36px + var(--sat)) 24px calc(32px + var(--sab))',
        background: `linear-gradient(180deg, ${theme.accentSoft} 0%, var(--bg) 42%, var(--bg) 100%)`,
        color: 'var(--brun)'
      }}
    >
      <style>{`
        @keyframes td-pin-shake {
          0%, 100% { transform: translateX(0); }
          18% { transform: translateX(-10px); }
          36% { transform: translateX(10px); }
          54% { transform: translateX(-7px); }
          72% { transform: translateX(7px); }
          88% { transform: translateX(-3px); }
        }
        .td-pin-shake {
          animation: td-pin-shake 0.42s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
        }
      `}</style>

      {onCancel && (
        <button
          type="button"
          className="round-btn hit"
          aria-label="Annuler"
          onClick={onCancel}
          style={{ position: 'absolute', left: 16, top: 'calc(16px + var(--sat))' }}
        >
          <Icon name="close" size={16} />
        </button>
      )}

      {/* En-tête doux */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          marginTop: 12
        }}
      >
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: '50%',
            background: 'var(--card)',
            border: `1.5px solid ${theme.accentBorder}`,
            boxShadow: `0 6px 20px ${theme.accentSoft}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16
          }}
        >
          <Icon name="lock" size={26} color={theme.accent} strokeWidth={2} />
        </div>

        <h1
          className="font-display"
          style={{
            margin: '0 0 8px',
            fontSize: 22,
            color: 'var(--brun)'
          }}
        >
          {resolvedTitle}
        </h1>
        <p
          style={{
            margin: 0,
            fontSize: 14,
            color: 'var(--brun2)',
            maxWidth: 260
          }}
        >
          {resolvedSubtitle}
        </p>

        {/* 4 pastilles PIN animées */}
        <div
          key={shakeCount}
          className={shakeCount > 0 ? 'td-pin-shake' : undefined}
          aria-label={`${digits.length} chiffres saisis sur ${PIN_LENGTH}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            marginTop: 28,
            height: 28
          }}
        >
          {Array.from({ length: PIN_LENGTH }, (_, idx) => {
            const filled = idx < digits.length;
            return (
              <span
                key={idx}
                aria-hidden="true"
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: filled ? theme.accent : 'transparent',
                  border: `2px solid ${filled ? theme.accent : theme.accentBorder}`,
                  transform: filled ? 'scale(1.18)' : 'scale(1)',
                  boxShadow: filled ? `0 2px 10px ${theme.accentSoft}` : 'none',
                  transition:
                    'transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 0.18s ease, border-color 0.18s ease'
                }}
              />
            );
          })}
        </div>

        {/* Message d'erreur discret */}
        <div
          role="status"
          aria-live="polite"
          style={{
            minHeight: 20,
            marginTop: 16,
            fontSize: 13,
            fontWeight: 600,
            color: errorMessage || waitSeconds > 0 ? COLORS.fonceDark : 'transparent'
          }}
        >
          {waitSeconds > 0 ? `Trop d’essais. Réessayez dans ${waitSeconds} s.` : (errorMessage ?? ' ')}
        </div>
        {onFingerprint && (
          <button type="button" className="link-btn" onClick={() => void tryFingerprint()}>
            Utiliser l’empreinte
          </button>
        )}
      </div>

      {/* Clavier numérique tactile 3×4 */}
      <div
        style={{
          width: '100%',
          maxWidth: 284,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 16,
          justifyItems: 'center',
          marginBottom: 12
        }}
      >
        {KEYPAD_ROWS.flat().map((key, idx) => {
          if (key === null) {
            return <div key={`empty-${idx}`} style={{ width: 72, height: 72 }} aria-hidden="true" />;
          }

          if (key === 'backspace') {
            return (
              <button
                key="backspace"
                type="button"
                aria-label="Effacer le dernier chiffre"
                disabled={isVerifying || digits.length === 0}
                onClick={handleBackspace}
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  border: '1.5px solid transparent',
                  background: 'transparent',
                  color: 'var(--brun2)',
                  fontSize: 22,
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: digits.length === 0 ? 0.35 : 1
                }}
              >
                ⌫
              </button>
            );
          }

          return (
            <button
              key={key}
              type="button"
              aria-label={`Chiffre ${key}`}
              disabled={blocked}
              onClick={() => handleDigit(key)}
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                border: `1.5px solid ${theme.accentBorder}`,
                background: 'var(--card)',
                color: 'var(--brun)',
                boxShadow: 'var(--shadow)',
                fontSize: 24,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
}
