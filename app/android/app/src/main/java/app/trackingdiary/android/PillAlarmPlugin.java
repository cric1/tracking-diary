package app.trackingdiary.android;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;

import java.util.Collection;

/** Pont entre l'app et l'alarme native de la pilule. */
@CapacitorPlugin(name = "PillAlarm")
public class PillAlarmPlugin extends Plugin {

    private static PillAlarmPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instance == this) instance = null;
    }

    /** L'alarme vient d'être cochée alors que l'app est ouverte. */
    static void notifyTaken() {
        if (instance != null) instance.notifyListeners("taken", new JSObject());
    }

    @PluginMethod
    public void configure(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("enabled", false))) {
            PillAlarm.disable(getContext());
            call.resolve();
            return;
        }
        Collection<String> taken;
        try {
            taken = call.getArray("taken", new JSArray()).toList();
        } catch (JSONException e) {
            call.reject("taken invalide");
            return;
        }
        PillAlarm.configure(getContext(), call.getData(), taken);
        call.resolve();
    }

    @PluginMethod
    public void consumeTaken(PluginCall call) {
        JSArray dates = new JSArray();
        for (String date : PillAlarm.consumePending(getContext())) dates.put(date);
        JSObject result = new JSObject();
        result.put("dates", dates);
        call.resolve(result);
    }

    /** Sonne dans 5 secondes : le temps de verrouiller le téléphone. */
    @PluginMethod
    public void test(PluginCall call) {
        if (!AlarmNotifications.allowed(getContext())) {
            call.reject("Notifications bloquées");
            return;
        }
        PillAlarm.test(getContext());
        call.resolve();
    }

    /** Sélecteur de sonneries d'Android. Une adresse vide veut dire « celle du téléphone ». */
    @PluginMethod
    public void pickSound(PluginCall call) {
        String current = call.getString("uri", "");
        Uri standard = Settings.System.DEFAULT_ALARM_ALERT_URI;
        Intent intent = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, standard)
            .putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, current.isEmpty() ? standard : Uri.parse(current));
        try {
            startActivityForResult(call, intent, "soundPicked");
        } catch (ActivityNotFoundException e) {
            call.reject("Aucun sélecteur de sonnerie");
        }
    }

    @ActivityCallback
    private void soundPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        JSObject picked = new JSObject();
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) {
            picked.put("cancelled", true);
        } else if (uri.equals(Settings.System.DEFAULT_ALARM_ALERT_URI)) {
            picked.put("uri", "");
            picked.put("name", "");
        } else {
            Ringtone ringtone = RingtoneManager.getRingtone(getContext(), uri);
            picked.put("uri", uri.toString());
            picked.put("name", ringtone == null ? "" : ringtone.getTitle(getContext()));
        }
        call.resolve(picked);
    }
}
