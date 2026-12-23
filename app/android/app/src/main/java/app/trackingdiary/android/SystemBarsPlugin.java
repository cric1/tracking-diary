package app.trackingdiary.android;

import android.graphics.Color;
import android.view.View;
import android.view.Window;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Barres système : couleur des icônes selon le mode clair ou sombre, hauteur réelle des barres
 * (Android 15 dessine l'app dessous et les anciens WebView ne la donnent pas) et place du clavier.
 */
@CapacitorPlugin(name = "SystemBars")
public class SystemBarsPlugin extends Plugin {

    private double top = 0;
    private double bottom = 0;

    @Override
    public void load() {
        View webView = getBridge().getWebView();
        View container = (View) webView.getParent();
        ViewCompat.setOnApplyWindowInsetsListener(container, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            int keyboard = insets.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            view.setPadding(bars.left, 0, bars.right, keyboard);

            float density = view.getResources().getDisplayMetrics().density;
            top = bars.top / density;
            // Clavier ouvert : il recouvre déjà la barre de navigation
            bottom = keyboard > 0 ? 0 : bars.bottom / density;
            notifyListeners("insets", current(), true);

            return new WindowInsetsCompat.Builder(insets)
                .setInsets(WindowInsetsCompat.Type.ime(), Insets.NONE)
                .build();
        });
        ViewCompat.requestApplyInsets(container);
    }

    private JSObject current() {
        JSObject result = new JSObject();
        result.put("top", top);
        result.put("bottom", bottom);
        return result;
    }

    @PluginMethod
    public void apply(PluginCall call) {
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            int background = Color.parseColor(dark ? "#1D1618" : "#FFFBF9");
            Window window = getActivity().getWindow();
            window.getDecorView().setBackgroundColor(background);
            // Sans effet depuis Android 15, où les barres sont transparentes
            window.setStatusBarColor(background);
            window.setNavigationBarColor(background);
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
            bars.setAppearanceLightStatusBars(!dark);
            bars.setAppearanceLightNavigationBars(!dark);
            call.resolve(current());
        });
    }
}
