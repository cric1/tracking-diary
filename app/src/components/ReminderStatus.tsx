import { useEffect, useState } from 'react';
import { fixReminderPermission, getReminderPermission, type ReminderPermission } from '../notifications/reminders';
import type { PastelTheme } from '../theme/themes';
import { COLORS } from '../theme/themes';
import { getPhoneInfo, Phone, type PhoneInfo } from '../utils/phone';

/** N'affiche quelque chose que si Android empêche les rappels d'arriver, ou d'arriver à l'heure. */
export function ReminderStatus({ theme, alarm = false }: { theme: PastelTheme; alarm?: boolean }) {
  const [status, setStatus] = useState<ReminderPermission>('web');
  const [phone, setPhone] = useState<PhoneInfo | null>(null);
  useEffect(() => {
    const refresh = () => {
      void getReminderPermission().then(setStatus);
      void getPhoneInfo().then(setPhone);
    };
    refresh();
    // Au retour des réglages Android
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  if (status !== 'denied' && alarm && phone && (phone.alarmVolume === 0 || !phone.fullScreen)) {
    const muted = phone.alarmVolume === 0;
    return (
      <div className="notice" role="alert" style={{ background: COLORS.missed, border: `1px solid ${COLORS.roseBorder}`, marginBottom: 8 }}>
        {muted ? (
          <>
            <strong>Volume des alarmes à zéro.</strong> L’alarme vibrera, mais ne sonnera pas.
          </>
        ) : (
          <>
            <strong>Écran d’alarme bloqué.</strong> L’alarme sonnera, mais seule une notification s’affichera.
          </>
        )}
        <button
          type="button"
          className="btn"
          style={{ marginTop: 8, width: '100%', background: theme.accent, color: '#FFFFFF', border: 0 }}
          onClick={() => void Phone.openSettings({ page: muted ? 'sound' : 'fullScreen' })}
        >
          {muted ? 'Régler le volume' : 'Autoriser'}
        </button>
      </div>
    );
  }
  if (status !== 'denied' && status !== 'inexact') return null;
  return (
    <div className="notice" role="alert" style={{ background: COLORS.missed, border: `1px solid ${COLORS.roseBorder}`, marginBottom: 8 }}>
      {status === 'denied' ? (
        <>
          <strong>Notifications bloquées : aucun rappel n’arrivera.</strong> Si le bouton ne fait rien, activez-les dans
          Réglages Android, Applications, Tracking Diary, Notifications.
        </>
      ) : (
        <>
          <strong>Rappels approximatifs.</strong> Sans l’autorisation « Alarmes et rappels », Android peut les retarder.
        </>
      )}
      <button
        type="button"
        className="btn"
        style={{ marginTop: 8, width: '100%', background: theme.accent, color: '#FFFFFF', border: 0 }}
        onClick={async () => {
          await fixReminderPermission(status);
          setStatus(await getReminderPermission());
        }}
      >
        Autoriser
      </button>
    </div>
  );
}
