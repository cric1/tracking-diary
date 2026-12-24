package app.trackingdiary.android;

import android.os.Build;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SystemBarsPlugin.class);
        registerPlugin(PillAlarmPlugin.class);
        registerPlugin(PhonePlugin.class);
        super.onCreate(savedInstanceState);
        // Rien d'intime dans la liste des applications récentes ; les captures d'écran restent possibles
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            setRecentsScreenshotEnabled(false);
        }
    }

    @Override
    public void onStop() {
        super.onStop();
        // L'app vient d'être quittée : le widget reflète tout de suite ce qui a été noté
        CycleWidgetProvider.refreshAll(this);
    }
}
