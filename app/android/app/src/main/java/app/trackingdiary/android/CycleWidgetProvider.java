package app.trackingdiary.android;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

import org.json.JSONObject;

public class CycleWidgetProvider extends AppWidgetProvider {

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
                boolean isPeriod = json.optBoolean("isPeriodActive", false);
                int cycleDay = json.optInt("cycleDay", 1);
                int periodDay = json.optInt("activePeriodDay", 1);
                String phaseName = json.optString("phaseName", "");
                int daysUntil = json.optInt("daysUntilNextPeriod", 0);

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
            } catch (Exception ignored) {
                // Keep defaults
            }
        }

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_cycle);
            views.setTextViewText(R.id.widget_label, dayLabel);
            views.setTextViewText(R.id.widget_day, dayNumber);
            views.setTextViewText(R.id.widget_phase, phaseText);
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
