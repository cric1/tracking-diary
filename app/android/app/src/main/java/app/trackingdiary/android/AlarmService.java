package app.trackingdiary.android;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;

import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/** Fait sonner et vibrer le téléphone jusqu'à une réponse, deux minutes par défaut. */
public class AlarmService extends Service {

    private static final long[] VIBRATION = { 0, 700, 400, 700, 900 };
    private static final AudioAttributes ALARM_AUDIO = new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build();

    /** Jour pour lequel l'alarme sonne ; vide pendant un essai, nul au repos. */
    static volatile String ringingDate;
    /** Ferme l'écran d'alarme quand la sonnerie s'arrête. */
    static Runnable onStopped;
    private static PowerManager.WakeLock wakeLock;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private Vibrator vibrator;
    private AudioFocusRequest focus;

    private static long ringMs(Context context) {
        return PillAlarm.prefs(context).getInt("ringSeconds", 120) * 1000L;
    }

    /** Durées en millisecondes séparées par des virgules : pause, vibration, pause… ; « 0 » = aucune vibration. */
    private long[] vibrationPattern() {
        String raw = PillAlarm.prefs(this).getString("vibration", "");
        if (raw.isEmpty()) return VIBRATION;
        try {
            String[] parts = raw.split(",");
            long[] pattern = new long[parts.length];
            long total = 0;
            for (int i = 0; i < parts.length; i++) {
                pattern[i] = Math.max(0, Long.parseLong(parts[i].trim()));
                total += pattern[i];
            }
            return total == 0 ? new long[0] : pattern;
        } catch (NumberFormatException e) {
            return VIBRATION;
        }
    }

    static void start(Context context, String date, boolean relance) {
        if (!AlarmNotifications.allowed(context)) return;
        releaseWakeLock();
        wakeLock = ((PowerManager) context.getSystemService(Context.POWER_SERVICE))
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "TrackingDiary:alarme");
        wakeLock.setReferenceCounted(false);
        wakeLock.acquire(ringMs(context) + 10_000);
        try {
            ContextCompat.startForegroundService(context, new Intent(context, AlarmService.class)
                .putExtra(PillAlarm.EXTRA_DATE, date)
                .putExtra(PillAlarm.EXTRA_RELANCE, relance));
        } catch (RuntimeException e) {
            // Démarrage refusé en arrière-plan (alarme approximative) : au moins une notification qui vibre
            releaseWakeLock();
            AlarmNotifications.showMissed(context, date, relance, true);
        }
    }

    static void stop(Context context) {
        context.stopService(new Intent(context, AlarmService.class));
    }

    private static void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String extra = intent == null ? null : intent.getStringExtra(PillAlarm.EXTRA_DATE);
        String date = extra == null ? "" : extra;
        boolean relance = intent != null && intent.getBooleanExtra(PillAlarm.EXTRA_RELANCE, false);
        ringingDate = date;
        try {
            ServiceCompat.startForeground(
                this, AlarmNotifications.RINGING_ID, AlarmNotifications.ringing(this, date, relance),
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0
            );
        } catch (RuntimeException e) {
            AlarmNotifications.showMissed(this, date, relance, true);
            stopSelf();
            return START_NOT_STICKY;
        }
        silence();
        AlarmNotifications.cancelMissed(this, null);
        vibrate();
        playSound();
        handler.postDelayed(() -> {
            AlarmNotifications.showMissed(this, date, relance, false);
            stopSelf();
        }, ringMs(this));
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        silence();
        ringingDate = null;
        releaseWakeLock();
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        if (onStopped != null) onStopped.run();
        super.onDestroy();
    }

    private void vibrate() {
        vibrator = getSystemService(Vibrator.class);
        long[] pattern = vibrationPattern();
        if (vibrator == null || !vibrator.hasVibrator() || pattern.length == 0) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            vibrator.vibrate(
                VibrationEffect.createWaveform(pattern, 0),
                VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM)
            );
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), ALARM_AUDIO);
        } else {
            vibrator.vibrate(pattern, 0, ALARM_AUDIO);
        }
    }

    /** Sonnerie d'alarme du téléphone, au volume des alarmes : elle s'entend même en mode silencieux. */
    private void playSound() {
        AudioManager audio = getSystemService(AudioManager.class);
        int mode = audio.getMode();
        // Pas de sonnerie dans l'oreille pendant un appel : la vibration suffit
        if (mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION) return;

        String chosen = PillAlarm.prefs(this).getString("sound", "");
        if ("none".equals(chosen)) return;
        // Une sonnerie choisie puis supprimée laisse la place à celle du téléphone
        Uri[] candidates = {
            chosen.isEmpty() ? null : Uri.parse(chosen),
            RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM),
            Settings.System.DEFAULT_ALARM_ALERT_URI,
            Settings.System.DEFAULT_RINGTONE_URI,
            Settings.System.DEFAULT_NOTIFICATION_URI
        };
        int fade = PillAlarm.prefs(this).getInt("fadeSeconds", 15);
        for (Uri uri : candidates) {
            if (uri == null) continue;
            MediaPlayer candidate = new MediaPlayer();
            try {
                candidate.setAudioAttributes(ALARM_AUDIO);
                candidate.setDataSource(this, uri);
                candidate.setLooping(true);
                candidate.prepare();
                if (fade > 0) candidate.setVolume(0.1f, 0.1f);
                candidate.start();
                player = candidate;
                break;
            } catch (Exception e) {
                candidate.release();
            }
        }
        if (player == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT).setAudioAttributes(ALARM_AUDIO).build();
            audio.requestAudioFocus(focus);
        }
        if (fade > 0) fadeIn(1, fade);
    }

    private void fadeIn(int second, int fade) {
        handler.postDelayed(() -> {
            if (player == null) return;
            float volume = 0.1f + 0.9f * second / fade;
            player.setVolume(volume, volume);
            if (second < fade) fadeIn(second + 1, fade);
        }, 1000);
    }

    private void silence() {
        handler.removeCallbacksAndMessages(null);
        if (vibrator != null) vibrator.cancel();
        if (player != null) {
            player.release();
            player = null;
        }
        if (focus != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);
            focus = null;
        }
    }
}
