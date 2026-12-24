package app.trackingdiary.android;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Installe un nouvel APK publié dans les Releases du dépôt. Android refuse de toute façon un APK
 * signé avec une autre clé ou plus ancien que celui en place.
 */
public class ApkInstaller extends BroadcastReceiver {

    interface Listener {
        /** Android veut une confirmation à l'écran. */
        void onConfirm(Intent confirm);

        /** « permission », « download », « checksum », « cancelled », « blocked », « storage » ou « failed ». */
        void onError(String code);
    }

    private static final String TRUSTED_PREFIX = "https://github.com/cric1/tracking-diary/releases/download/";
    private static final long MAX_BYTES = 100L * 1024 * 1024;
    private static Listener listener;

    static boolean allowed(Context context) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context.getPackageManager().canRequestPackageInstalls();
    }

    static synchronized void install(Context context, String url, String sha256, Listener callback) {
        if (!allowed(context)) {
            callback.onError("permission");
            return;
        }
        if (!url.startsWith(TRUSTED_PREFIX) || !sha256.matches("[0-9a-f]{64}")) {
            callback.onError("checksum");
            return;
        }
        listener = callback;
        Context app = context.getApplicationContext();
        new Thread(() -> {
            String error = downloadAndCommit(app, url, sha256);
            if (error != null) finish(error);
        }, "installation-apk").start();
    }

    private static synchronized void finish(String error) {
        if (listener != null) listener.onError(error);
        listener = null;
    }

    /** Renvoie nul quand l'installation est confiée à Android, qui répond ensuite à onReceive. */
    private static String downloadAndCommit(Context context, String url, String sha256) {
        PackageInstaller installer = context.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(context.getPackageName());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        HttpURLConnection connection = null;
        PackageInstaller.Session session = null;
        boolean committed = false;
        try {
            session = installer.openSession(installer.createSession(params));
            connection = (HttpURLConnection) new URL(url).openConnection();
            connection.setConnectTimeout(20_000);
            connection.setReadTimeout(30_000);
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) return "download";

            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream in = connection.getInputStream(); OutputStream out = session.openWrite("base.apk", 0, -1)) {
                byte[] buffer = new byte[64 * 1024];
                long total = 0;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    total += read;
                    if (total > MAX_BYTES) return "download";
                    digest.update(buffer, 0, read);
                    out.write(buffer, 0, read);
                }
                session.fsync(out);
            }
            StringBuilder hex = new StringBuilder();
            for (byte b : digest.digest()) hex.append(String.format(Locale.US, "%02x", b));
            if (!hex.toString().equals(sha256)) return "checksum";

            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            // Android doit pouvoir y ajouter le résultat
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
            PendingIntent result = PendingIntent.getBroadcast(context, 6, new Intent(context, ApkInstaller.class), flags);
            session.commit(result.getIntentSender());
            committed = true;
            return null;
        } catch (IOException e) {
            return "download";
        } catch (Exception e) {
            return "failed";
        } finally {
            if (connection != null) connection.disconnect();
            if (session != null) {
                if (!committed) session.abandon();
                session.close();
            }
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            Listener current;
            synchronized (ApkInstaller.class) {
                current = listener;
            }
            if (confirm != null && current != null) current.onConfirm(confirm);
        } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
            finish("cancelled");
        } else if (status == PackageInstaller.STATUS_FAILURE_BLOCKED) {
            finish("blocked");
        } else if (status == PackageInstaller.STATUS_FAILURE_STORAGE) {
            finish("storage");
        } else if (status != PackageInstaller.STATUS_SUCCESS) {
            finish("failed");
        }
    }
}
