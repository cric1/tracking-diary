package app.trackingdiary.android;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

public class CycleWidgetProvider extends AppWidgetProvider {

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CycleWidgetProvider.class));
        if (ids.length > 0) new CycleWidgetProvider().onUpdate(context, manager, ids);
    }

    /** Jours entre deux dates « AAAA-MM-JJ », calculés en UTC pour ignorer les changements d'heure. */
    private static int daysBetween(String from, String to) throws Exception {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return (int) Math.round((f.parse(to).getTime() - f.parse(from).getTime()) / 86400000.0);
    }

    private static String phaseFor(JSONArray phases, int day) {
        if (phases == null || phases.length() == 0) return "";
        for (int i = 0; i < phases.length(); i++) {
            JSONObject phase = phases.optJSONObject(i);
            if (phase != null && day <= phase.optInt("end")) return phase.optString("name");
        }
        JSONObject last = phases.optJSONObject(phases.length() - 1);
        return last == null ? "" : last.optString("name");
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
        String raw = prefs.getString("widget_summary", null);

        String dayLabel = "Jour du cycle";
        String dayNumber = "—";
        String phaseText = "Ouvrir Tracking Diary";
        String nextText = "";

        if (raw != null) {
            try {
                JSONObject json = new JSONObject(raw);
                // Les dates sont recalculées ici : le widget reste juste même si l'app n'est pas ouverte
                String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
                int cycleDay = daysBetween(json.getString("cycleStart"), today) + 1;
                int daysUntil = daysBetween(today, json.getString("nextPeriod"));
                String periodStart = json.optString("periodStart", "");
                int periodDay = periodStart.isEmpty() ? 0 : daysBetween(periodStart, today) + 1;
                // Même limite que l'app : des règles jamais terminées ne durent pas indéfiniment
                boolean isPeriod = periodDay >= 1 && periodDay <= 10;
                String phaseName = isPeriod ? "" : phaseFor(json.optJSONArray("phases"), cycleDay);

                dayLabel = isPeriod ? "Règles · Jour" : "Jour du cycle";
                dayNumber = String.valueOf(isPeriod ? periodDay : cycleDay);
                phaseText = phaseName;
                if (daysUntil > 1) {
                    nextText = "Prochaines règles dans " + daysUntil + " j";
                } else if (daysUntil == 1) {
                    nextText = "Prochaines règles demain";
                } else if (daysUntil == 0) {
                    nextText = "Règles prévues aujourd'hui";
                } else {
                    int late = Math.abs(daysUntil);
                    nextText = "Retard de " + late + (late > 1 ? " jours" : " jour");
                }

                // Textes préparés par l'app pour ce jour : le widget peut changer sans nouvel APK
                JSONObject days = json.optJSONObject("days");
                JSONObject custom = days == null ? null : days.optJSONObject(today);
                if (custom != null) {
                    dayLabel = custom.optString("label", dayLabel);
                    dayNumber = custom.optString("day", dayNumber);
                    phaseText = custom.optString("phase", phaseText);
                    nextText = custom.optString("next", nextText);
                }
            } catch (Exception ignored) {
                // Keep defaults
            }
        }

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_cycle);
            views.setTextViewText(R.id.widget_label, dayLabel);
            views.setTextViewText(R.id.widget_day, dayNumber);
            views.setTextViewText(R.id.widget_phase, phaseText);
            views.setViewVisibility(R.id.widget_phase, phaseText.isEmpty() ? View.GONE : View.VISIBLE);
            views.setTextViewText(R.id.widget_next, nextText);

            Intent intent = new Intent(context, MainActivity.class);
            PendingIntent pendingIntent = PendingIntent.getActivity(
                context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_root, pendingIntent);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}
