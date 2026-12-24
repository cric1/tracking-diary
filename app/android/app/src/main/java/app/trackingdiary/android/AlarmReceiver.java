package app.trackingdiary.android;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Déclenchement de l'alarme, boutons de la notification, et reprogrammation après un redémarrage. */
public class AlarmReceiver extends BroadcastReceiver {

    static final String ACTION_RING = "app.trackingdiary.android.ALARM_RING";
    static final String ACTION_DONE = "app.trackingdiary.android.ALARM_DONE";
    static final String ACTION_SNOOZE = "app.trackingdiary.android.ALARM_SNOOZE";
    static final String ACTION_STOP = "app.trackingdiary.android.ALARM_STOP";

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        String date = intent.getStringExtra(PillAlarm.EXTRA_DATE);
        if (action == null) return;
        if (ACTION_RING.equals(action)) {
            if (date == null) return;
            boolean isTest = date.isEmpty();
            if (isTest || PillAlarm.onFired(context, date)) {
                AlarmService.start(context, date, intent.getBooleanExtra(PillAlarm.EXTRA_RELANCE, false));
            }
        } else if (ACTION_DONE.equals(action) || ACTION_SNOOZE.equals(action) || ACTION_STOP.equals(action)) {
            answer(context, action, date);
        } else {
            // Redémarrage, mise à jour de l'app, changement d'heure ou de fuseau, autorisation accordée
            PillAlarm.schedule(context);
        }
    }

    /** Réponse à l'alarme, depuis la notification ou l'écran d'alarme. Une date vide est un essai. */
    static void answer(Context context, String action, String date) {
        AlarmService.stop(context);
        AlarmNotifications.cancelMissed(context, null);
        if (date == null || date.isEmpty()) return;
        if (ACTION_DONE.equals(action)) {
            PillAlarm.markDone(context, date);
            PillAlarmPlugin.notifyTaken();
        } else if (ACTION_SNOOZE.equals(action)) {
            PillAlarm.snooze(context, date);
        }
    }
}
