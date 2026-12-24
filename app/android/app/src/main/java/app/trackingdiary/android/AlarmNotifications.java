package app.trackingdiary.android;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationChannelCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

final class AlarmNotifications {

    static final int RINGING_ID = 9001;
    private static final int MISSED_ID = 9002;
    /** Muet : le son et la vibration en boucle viennent d'AlarmService. */
    private static final String CHANNEL_ALARM = "tracking-diary-alarme";
    /** Même canal que le rappel simple, créé aussi par reminders.ts. */
    private static final String CHANNEL_REMINDER = "tracking-diary-pilule";

    private AlarmNotifications() {}

    /** Sans notification visible, il n'y aurait aucun moyen d'arrêter l'alarme : elle ne sonne donc pas. */
    static boolean allowed(Context context) {
        NotificationManagerCompat manager = NotificationManagerCompat.from(context);
        if (!manager.areNotificationsEnabled()) return false;
        createChannels(manager);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        NotificationChannel channel = manager.getNotificationChannel(CHANNEL_ALARM);
        return channel == null || channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static void createChannels(NotificationManagerCompat manager) {
        manager.createNotificationChannel(
            new NotificationChannelCompat.Builder(CHANNEL_ALARM, NotificationManagerCompat.IMPORTANCE_HIGH)
                .setName("Alarme")
                .setDescription("Sonne et vibre jusqu’à votre réponse")
                .setSound(null, null)
                .setVibrationEnabled(false)
                .build()
        );
        manager.createNotificationChannel(
            new NotificationChannelCompat.Builder(CHANNEL_REMINDER, NotificationManagerCompat.IMPORTANCE_HIGH)
                .setName("Rappel quotidien")
                .setDescription("Notification avec son et vibration")
                .setVibrationEnabled(true)
                .build()
        );
    }

    static String title(Context context) {
        return PillAlarm.prefs(context).getString("title", "Tracking Diary");
    }

    static String body(Context context, boolean relance) {
        SharedPreferences p = PillAlarm.prefs(context);
        return p.getString(relance ? "relanceBody" : "body", "Petit rappel du soir");
    }

    static String doneLabel(Context context) {
        return PillAlarm.prefs(context).getString("doneLabel", "C’est fait");
    }

    static String snoozeLabel(Context context) {
        String label = PillAlarm.prefs(context).getString("snoozeLabel", "");
        return label.isEmpty() ? "Dans " + PillAlarm.snoozeMinutes(context) + " min" : label;
    }

    static String stopLabel(Context context) {
        return PillAlarm.prefs(context).getString("stopLabel", "Arrêter");
    }

    static Notification ringing(Context context, String date, boolean relance) {
        PendingIntent screen = PendingIntent.getActivity(
            context, 4, AlarmActivity.intent(context, date, relance),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return base(context, CHANNEL_ALARM, date, relance)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setOngoing(true)
            .setContentIntent(screen)
            .setFullScreenIntent(screen, true)
            .setDeleteIntent(answer(context, AlarmReceiver.ACTION_STOP, date))
            .addAction(0, snoozeLabel(context), answer(context, AlarmReceiver.ACTION_SNOOZE, date))
            .addAction(0, stopLabel(context), answer(context, AlarmReceiver.ACTION_STOP, date))
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build();
    }

    /** Reste affichée quand l'alarme s'est tue sans réponse, ou quand Android l'a empêchée de sonner. */
    @SuppressLint("MissingPermission")
    static void showMissed(Context context, String date, boolean relance, boolean loud) {
        if (date.isEmpty() || !allowed(context)) return;
        PendingIntent open = PendingIntent.getActivity(
            context, 3, new Intent(context, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification notification = base(context, loud ? CHANNEL_REMINDER : CHANNEL_ALARM, date, relance)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setDefaults(loud ? NotificationCompat.DEFAULT_ALL : 0)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build();
        PillAlarm.prefs(context).edit().putString("missedDate", date).apply();
        NotificationManagerCompat.from(context).notify(MISSED_ID, notification);
    }

    /** Date nulle : retire la notification quel que soit son jour. */
    static void cancelMissed(Context context, String date) {
        if (date != null && !date.equals(PillAlarm.prefs(context).getString("missedDate", ""))) return;
        NotificationManagerCompat.from(context).cancel(MISSED_ID);
    }

    private static NotificationCompat.Builder base(Context context, String channel, String date, boolean relance) {
        return new NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_stat_notification)
            .setColor(0xFFC84B78)
            .setContentTitle(title(context))
            .setContentText(body(context, relance))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .addAction(0, doneLabel(context), answer(context, AlarmReceiver.ACTION_DONE, date));
    }

    private static PendingIntent answer(Context context, String action, String date) {
        Intent intent = new Intent(context, AlarmReceiver.class).setAction(action).putExtra(PillAlarm.EXTRA_DATE, date);
        return PendingIntent.getBroadcast(
            context, 5, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
