package app.trackingdiary.android;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Collection;
import java.util.Collections;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Réglages et calcul de l'alarme de la pilule. Seule la prochaine sonnerie est programmée : chaque
 * sonnerie programme la suivante, donc l'alarme continue même si l'app n'est jamais rouverte.
 */
final class PillAlarm {

    private static final String PREFS = "pill_alarm";
    /** Sonnerie manquée (téléphone éteint) : rattrapée au rallumage dans ce délai. */
    private static final long CATCH_UP_MS = 2 * 3600_000L;

    static final String EXTRA_DATE = "date";
    static final String EXTRA_RELANCE = "relance";

    static final class Next {
        final long at;
        final String date;
        final boolean relance;

        Next(long at, String date, boolean relance) {
            this.at = at;
            this.date = date;
            this.relance = relance;
        }
    }

    private PillAlarm() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Première sonnerie strictement après « now » ; relance à 0 = aucune. Les jours déjà cochés sont sautés. */
    static Next next(long now, int minutes, int relanceMinutes, Set<String> done, long snoozeAt, String snoozeDate) {
        Next best = null;
        if (snoozeAt > now && !done.contains(snoozeDate)) best = new Next(snoozeAt, snoozeDate, true);
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        // Depuis la veille : une relance peut tomber après minuit
        for (int i = -1; i <= done.size() + 1; i++) {
            Calendar day = Calendar.getInstance();
            day.setTimeInMillis(now);
            day.add(Calendar.DAY_OF_MONTH, i);
            day.set(Calendar.HOUR_OF_DAY, minutes / 60);
            day.set(Calendar.MINUTE, minutes % 60);
            day.set(Calendar.SECOND, 0);
            day.set(Calendar.MILLISECOND, 0);
            String date = iso.format(day.getTime());
            if (done.contains(date)) continue;
            long at = day.getTimeInMillis();
            if (at > now && (best == null || at < best.at)) best = new Next(at, date, false);
            long again = at + relanceMinutes * 60_000L;
            if (relanceMinutes > 0 && again > now && (best == null || again < best.at)) best = new Next(again, date, true);
        }
        return best;
    }

    /**
     * Tout ce qui suit est décidé par l'app, donc modifiable par une mise à jour automatique, sans
     * nouvel APK. Une valeur absente garde le comportement par défaut.
     */
    static synchronized void configure(Context context, JSONObject options, Collection<String> taken) {
        Set<String> done = new HashSet<>(taken);
        // Coché depuis l'alarme, mais pas encore lu par l'app
        done.addAll(prefs(context).getStringSet("pending", Collections.emptySet()));
        prefs(context).edit()
            .putBoolean("enabled", true)
            .putInt("minutes", options.optInt("minutes", 21 * 60))
            .putInt("relanceMinutes", options.optInt("relanceMinutes", 0))
            .putInt("snoozeMinutes", Math.max(1, options.optInt("snoozeMinutes", 10)))
            .putInt("ringSeconds", Math.max(5, Math.min(600, options.optInt("ringSeconds", 120))))
            .putInt("fadeSeconds", Math.max(0, options.optInt("fadeSeconds", 15)))
            .putString("vibration", options.optString("vibration", ""))
            .putString("sound", options.optString("sound", ""))
            .putStringSet("done", done)
            .putString("title", options.optString("title", "Tracking Diary"))
            .putString("body", options.optString("body", "Petit rappel du soir"))
            .putString("relanceBody", options.optString("relanceBody", "Petit rappel du soir"))
            .putString("doneLabel", options.optString("doneLabel", "C’est fait"))
            .putString("snoozeLabel", options.optString("snoozeLabel", ""))
            .putString("stopLabel", options.optString("stopLabel", "Arrêter"))
            .apply();
        String ringing = AlarmService.ringingDate;
        if (ringing != null && done.contains(ringing)) AlarmService.stop(context);
        for (String date : done) AlarmNotifications.cancelMissed(context, date);
        schedule(context);
    }

    static synchronized void disable(Context context) {
        prefs(context).edit().putBoolean("enabled", false).remove("snoozeAt").remove("snoozeDate").apply();
        // « "" » est l'essai de l'alarme : il reste possible
        String ringing = AlarmService.ringingDate;
        if (ringing != null && !ringing.isEmpty()) AlarmService.stop(context);
        AlarmNotifications.cancelMissed(context, null);
        schedule(context);
    }

    static synchronized void schedule(Context context) {
        SharedPreferences p = prefs(context);
        long now = System.currentTimeMillis();
        if (!p.getBoolean("enabled", false)) {
            p.edit().remove("nextAt").remove("nextDate").remove("nextRelance").apply();
            alarms(context).cancel(ringIntent(context, 1, "", false));
            return;
        }
        Set<String> done = p.getStringSet("done", Collections.emptySet());
        long dueAt = p.getLong("nextAt", 0);
        String dueDate = p.getString("nextDate", "");
        if (dueAt > 0 && dueAt <= now && now - dueAt < CATCH_UP_MS && !done.contains(dueDate)) {
            setAlarm(context, now + 5000, ringIntent(context, 1, dueDate, p.getBoolean("nextRelance", false)));
            return;
        }
        Next next = next(
            now, p.getInt("minutes", 21 * 60), p.getInt("relanceMinutes", 0), done,
            p.getLong("snoozeAt", 0), p.getString("snoozeDate", "")
        );
        p.edit().putLong("nextAt", next.at).putString("nextDate", next.date).putBoolean("nextRelance", next.relance).apply();
        setAlarm(context, next.at, ringIntent(context, 1, next.date, next.relance));
    }

    /** L'alarme vient de se déclencher. Renvoie faux si le jour est déjà coché. */
    static synchronized boolean onFired(Context context, String date) {
        SharedPreferences p = prefs(context);
        p.edit().remove("nextAt").remove("nextDate").remove("nextRelance").remove("snoozeAt").remove("snoozeDate").apply();
        schedule(context);
        return p.getBoolean("enabled", false) && !p.getStringSet("done", Collections.emptySet()).contains(date);
    }

    static synchronized void markDone(Context context, String date) {
        SharedPreferences p = prefs(context);
        Set<String> done = new HashSet<>(p.getStringSet("done", Collections.emptySet()));
        Set<String> pending = new HashSet<>(p.getStringSet("pending", Collections.emptySet()));
        done.add(date);
        pending.add(date);
        p.edit().putStringSet("done", done).putStringSet("pending", pending).remove("snoozeAt").remove("snoozeDate").apply();
        schedule(context);
    }

    static synchronized void snooze(Context context, String date) {
        prefs(context).edit()
            .putLong("snoozeAt", System.currentTimeMillis() + snoozeMinutes(context) * 60_000L)
            .putString("snoozeDate", date)
            .apply();
        schedule(context);
    }

    /** Jours cochés depuis l'alarme et pas encore enregistrés par l'app. */
    static synchronized Set<String> consumePending(Context context) {
        SharedPreferences p = prefs(context);
        Set<String> pending = new HashSet<>(p.getStringSet("pending", Collections.emptySet()));
        if (!pending.isEmpty()) p.edit().remove("pending").apply();
        return pending;
    }

    static int snoozeMinutes(Context context) {
        return prefs(context).getInt("snoozeMinutes", 10);
    }

    static void test(Context context) {
        setAlarm(context, System.currentTimeMillis() + 5000, ringIntent(context, 2, "", false));
    }

    private static AlarmManager alarms(Context context) {
        return (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
    }

    private static PendingIntent ringIntent(Context context, int requestCode, String date, boolean relance) {
        Intent intent = new Intent(context, AlarmReceiver.class)
            .setAction(AlarmReceiver.ACTION_RING)
            .putExtra(EXTRA_DATE, date)
            .putExtra(EXTRA_RELANCE, relance);
        return PendingIntent.getBroadcast(
            context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }

    private static void setAlarm(Context context, long at, PendingIntent ring) {
        PendingIntent open = PendingIntent.getActivity(
            context, 3, new Intent(context, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        try {
            // Le seul type d'alarme qu'Android ne retarde jamais, même téléphone en veille
            alarms(context).setAlarmClock(new AlarmManager.AlarmClockInfo(at, open), ring);
        } catch (SecurityException e) {
            // « Alarmes et rappels » refusé (Android 12) : heure approximative
            alarms(context).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, ring);
        }
    }
}
