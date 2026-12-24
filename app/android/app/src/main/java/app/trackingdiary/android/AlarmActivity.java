package app.trackingdiary.android;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.widget.TextView;

/** Écran d'alarme, affiché par-dessus l'écran verrouillé. Il ne montre rien des données de l'app. */
public class AlarmActivity extends Activity {

    private final Runnable close = this::finishAndRemoveTask;

    static Intent intent(Context context, String date, boolean relance) {
        return new Intent(context, AlarmActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            .putExtra(PillAlarm.EXTRA_DATE, date)
            .putExtra(PillAlarm.EXTRA_RELANCE, relance);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
            );
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (AlarmService.ringingDate == null) {
            // Déjà arrêtée
            finishAndRemoveTask();
            return;
        }
        AlarmService.onStopped = close;
        setContentView(R.layout.activity_alarm);
        show();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        show();
    }

    @Override
    protected void onDestroy() {
        if (AlarmService.onStopped == close) AlarmService.onStopped = null;
        super.onDestroy();
    }

    private void show() {
        TextView title = findViewById(R.id.alarm_title);
        if (title == null) return;
        String date = getIntent().getStringExtra(PillAlarm.EXTRA_DATE);
        boolean relance = getIntent().getBooleanExtra(PillAlarm.EXTRA_RELANCE, false);
        title.setText(AlarmNotifications.title(this));
        ((TextView) findViewById(R.id.alarm_body)).setText(AlarmNotifications.body(this, relance));
        TextView done = findViewById(R.id.alarm_done);
        done.setText(AlarmNotifications.doneLabel(this));
        done.setOnClickListener((v) -> answer(AlarmReceiver.ACTION_DONE, date));
        ((TextView) findViewById(R.id.alarm_snooze)).setText(AlarmNotifications.snoozeLabel(this));
        ((TextView) findViewById(R.id.alarm_stop)).setText(AlarmNotifications.stopLabel(this));
        findViewById(R.id.alarm_snooze).setOnClickListener((v) -> answer(AlarmReceiver.ACTION_SNOOZE, date));
        findViewById(R.id.alarm_stop).setOnClickListener((v) -> answer(AlarmReceiver.ACTION_STOP, date));
    }

    private void answer(String action, String date) {
        AlarmReceiver.answer(this, action, date);
        finishAndRemoveTask();
    }
}
