package app.trackingdiary.android;

import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Ce que l'app ne peut faire qu'avec Android : empreinte, réglages du téléphone et installation d'un APK. */
@CapacitorPlugin(name = "Phone")
public class PhonePlugin extends Plugin {

    @PluginMethod
    public void info(PluginCall call) {
        Context context = getContext();
        JSObject info = new JSObject();
        try {
            PackageInfo installed = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            info.put("apkVersion", installed.versionName);
        } catch (PackageManager.NameNotFoundException e) {
            info.put("apkVersion", "");
        }
        info.put("sdk", Build.VERSION.SDK_INT);
        info.put("fingerprint", fingerprintReady());
        info.put("canInstall", ApkInstaller.allowed(context));
        info.put("fullScreen", Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE
            || context.getSystemService(NotificationManager.class).canUseFullScreenIntent());
        info.put("alarmVolume", context.getSystemService(AudioManager.class).getStreamVolume(AudioManager.STREAM_ALARM));
        call.resolve(info);
    }

    private boolean fingerprintReady() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return false;
        BiometricManager manager = getContext().getSystemService(BiometricManager.class);
        return manager != null
            && manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK) == BiometricManager.BIOMETRIC_SUCCESS;
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R || !fingerprintReady()) {
            call.reject("Empreinte indisponible");
            return;
        }
        getActivity().runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt.Builder(getActivity())
                .setTitle(call.getString("title", "Tracking Diary"))
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK)
                .setConfirmationRequired(false)
                .setNegativeButton(
                    call.getString("cancel", "Utiliser le code"), getActivity().getMainExecutor(),
                    (dialog, which) -> answer(call, false)
                )
                .build();
            prompt.authenticate(new CancellationSignal(), getActivity().getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    answer(call, true);
                }

                @Override
                public void onAuthenticationError(int code, CharSequence message) {
                    answer(call, false);
                }
            });
        });
    }

    private static void answer(PluginCall call, boolean ok) {
        JSObject result = new JSObject();
        result.put("ok", ok);
        call.resolve(result);
    }

    /** Ouvre une page des réglages d'Android ; celle de l'app si la page demandée n'existe pas ici. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        String page = call.getString("page", "app");
        Uri app = Uri.parse("package:" + getContext().getPackageName());
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app);
        if ("install".equals(page) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, app);
        } else if ("fullScreen".equals(page) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, app);
        } else if ("notifications".equals(page) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        } else if ("sound".equals(page)) {
            intent = new Intent(Settings.ACTION_SOUND_SETTINGS);
        }
        try {
            getActivity().startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException e) {
            getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, app));
        }
        call.resolve();
    }

    /** Télécharge, vérifie et installe. L'app se ferme si tout va bien ; sinon l'appel est rejeté. */
    @PluginMethod
    public void installApk(PluginCall call) {
        ApkInstaller.install(getContext(), call.getString("url", ""), call.getString("sha256", ""), new ApkInstaller.Listener() {
            @Override
            public void onConfirm(Intent confirm) {
                getActivity().startActivity(confirm);
            }

            @Override
            public void onError(String code) {
                call.reject(code, code);
            }
        });
    }
}
