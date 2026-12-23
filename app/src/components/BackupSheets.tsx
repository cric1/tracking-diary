import { useState } from 'react';
import { BackupError, isEncryptedBackup, readBackup } from '../storage/backup';
import { saveTextFile } from '../storage/files';
import { encryptVerifiedBackup } from '../storage/vault';
import type { PastelTheme } from '../theme/themes';
import type { AppData } from '../types/cycle';
import { hapticSuccess } from '../utils/haptics';
import { plural } from '../utils/labels';
import { Sheet } from './Sheet';

const MIN_PASSPHRASE = 8;

function PassphraseField({ id, label, value, onChange, isNew }: { id: string; label: string; value: string; onChange: (v: string) => void; isNew: boolean }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} style={{ display: 'block', fontSize: 13, fontWeight: 700, marginBottom: 8 }}>
        {label}
      </label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          id={id}
          className="field"
          type={visible ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="btn" aria-pressed={visible} onClick={() => setVisible((v) => !v)}>
          {visible ? 'Cacher' : 'Voir'}
        </button>
      </div>
    </div>
  );
}

export function BackupSheet({ data, todayIso, theme, onDone, onClose }: { data: AppData; todayIso: string; theme: PastelTheme; onDone: () => void; onClose: () => void }) {
  const [phrase, setPhrase] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async () => {
    const secret = phrase.trim();
    if (secret.length < MIN_PASSPHRASE) return setMessage({ ok: false, text: `Il faut au moins ${MIN_PASSPHRASE} caractères.` });
    if (secret !== again.trim()) return setMessage({ ok: false, text: 'Les deux phrases ne sont pas identiques.' });
    setBusy(true);
    setMessage(null);
    try {
      // Le verrouillage reste propre à cet appareil : il n'est pas copié dans le fichier
      const { appLockPin: _p, appLockHash: _h, appLockSalt: _s, ...settings } = data.settings;
      const content = await encryptVerifiedBackup({ ...data, settings: { ...settings, appLockEnabled: false } }, secret);
      const outcome = await saveTextFile(`tracking-diary-${todayIso}.tdbackup.json`, content, 'application/json');
      if (outcome === 'shared' || outcome === 'downloaded' || outcome === 'copied') {
        hapticSuccess();
        onDone();
        setMessage({
          ok: true,
          text:
            outcome === 'copied'
              ? 'Sauvegarde copiée. Collez-la maintenant dans une note ou un courriel à vous-même. Installez le nouvel APK pour enregistrer un vrai fichier.'
              : outcome === 'shared'
                ? 'Sauvegarde envoyée. Vérifiez que le fichier est bien arrivé à l’endroit choisi.'
                : 'Sauvegarde téléchargée.'
        });
      } else if (outcome === 'failed') {
        setMessage({ ok: false, text: 'La sauvegarde n’a pas pu être enregistrée. Réessayez.' });
      }
    } catch {
      setMessage({ ok: false, text: 'La sauvegarde n’a pas pu être créée. Réessayez.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="Sauvegarder mes données" onClose={onClose}>
      <form
        style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p style={{ margin: 0, fontSize: 14, color: 'var(--brun2)' }}>
          Le fichier est chiffré avec votre phrase secrète. Vous choisissez ensuite où le garder : Drive, courriel, Fichiers…
        </p>
        <PassphraseField id="phrase" label="Phrase secrète" value={phrase} onChange={setPhrase} isNew />
        <PassphraseField id="phrase2" label="La même, une seconde fois" value={again} onChange={setAgain} isNew />
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>
          Notez-la quelque part. Sans elle, personne ne peut récupérer cette sauvegarde.
        </p>
        {message && (
          <div role="status" className="notice" style={{ background: message.ok ? 'var(--sauge)' : 'var(--missed)' }}>
            {message.text}
          </div>
        )}
        <button type="submit" className="cta-btn" disabled={busy || !phrase} style={{ background: theme.cta }}>
          {busy ? 'Chiffrement…' : 'Créer la sauvegarde'}
        </button>
      </form>
    </Sheet>
  );
}

export function RestoreSheet({ theme, warnOverwrite, onRestore, onClose }: { theme: PastelTheme; warnOverwrite: boolean; onRestore: (d: AppData) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState('');
  const [pasting, setPasting] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<AppData | null>(null);
  const encrypted = isEncryptedBackup(text);

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      setFound(await readBackup(text, phrase.trim()));
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'Lecture impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="Restaurer une sauvegarde" onClose={onClose}>
      {found ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="notice" style={{ background: 'var(--sauge)' }}>
            <strong>Sauvegarde valide.</strong> {plural(found.periods.length, 'épisode')} de règles et{' '}
            {plural(Object.keys(found.journal).length, 'journée')} de journal.
          </div>
          {warnOverwrite && <p style={{ margin: 0, fontSize: 14 }}>Vos données actuelles seront remplacées. Vous pourrez annuler juste après.</p>}
          <button
            type="button"
            className="cta-btn"
            style={{ background: theme.cta }}
            onClick={() => {
              hapticSuccess();
              onRestore(found);
              onClose();
            }}
          >
            Restaurer ces données
          </button>
        </div>
      ) : (
        <form
          style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}
        >
          <label className="btn" style={{ cursor: 'pointer', minHeight: 52, borderStyle: 'dashed' }}>
            {fileName || 'Choisir le fichier de sauvegarde'}
            {/* Pas de filtre « accept » : Android grise les extensions qu'il ne connaît pas */}
            <input
              type="file"
              style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setError(null);
                setFileName(file.name);
                setText(await file.text());
              }}
            />
          </label>
          {pasting ? (
            <textarea
              className="field"
              aria-label="Contenu de la sauvegarde"
              placeholder="Collez ici tout le contenu de la sauvegarde"
              value={fileName ? '' : text}
              onChange={(e) => {
                setFileName('');
                setText(e.target.value.trim());
              }}
              style={{ height: 90, padding: 12, fontSize: 13 }}
            />
          ) : (
            <button type="button" className="link-btn" onClick={() => setPasting(true)}>
              Coller une sauvegarde copiée
            </button>
          )}
          {encrypted && <PassphraseField id="phrase-r" label="Phrase secrète de cette sauvegarde" value={phrase} onChange={setPhrase} isNew={false} />}
          {error && (
            <div role="alert" className="notice" style={{ background: 'var(--missed)' }}>
              {error}
            </div>
          )}
          <button type="submit" className="cta-btn" disabled={busy || !text || (encrypted && !phrase)} style={{ background: theme.cta }}>
            {busy ? 'Lecture…' : 'Vérifier la sauvegarde'}
          </button>
        </form>
      )}
    </Sheet>
  );
}
