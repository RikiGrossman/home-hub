package com.baktana.home;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Downloads an app's APK into the cache and opens the phone's installer on it.
 * A new version installs over the old one, so each app keeps its own data.
 */
final class Installer {

    private final Activity activity;
    private boolean busy;
    private String pendingUrl;    // waiting for the one-time "install unknown apps" permission
    private String pendingLabel;
    private AlertDialog dialog;

    Installer(Activity activity) {
        this.activity = activity;
    }

    void onResume() {
        if (pendingUrl != null && activity.getPackageManager().canRequestPackageInstalls()) {
            String url = pendingUrl, label = pendingLabel;
            pendingUrl = null;
            download(url, label);
        }
    }

    void start(String url, String label) {
        if (busy) return;
        if (!activity.getPackageManager().canRequestPackageInstalls()) {
            pendingUrl = url;
            pendingLabel = label;
            new AlertDialog.Builder(activity)
                    .setTitle("צריך אישור חד פעמי")
                    .setMessage("במסך שייפתח, הפעילו את \"התקנה מהמקור הזה\" עבור הבית וחזרו לאפליקציה. ההורדה תתחיל לבד.")
                    .setPositiveButton("להגדרות", (d, w) -> {
                        try {
                            activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                    Uri.parse("package:" + activity.getPackageName())));
                        } catch (ActivityNotFoundException e) {
                            pendingUrl = null;
                            openInBrowser(url);
                        }
                    })
                    .setNegativeButton("ביטול", (d, w) -> pendingUrl = null)
                    .show();
            return;
        }
        download(url, label);
    }

    private void download(String url, String label) {
        busy = true;
        dialog = new AlertDialog.Builder(activity)
                .setTitle("מוריד את " + label)
                .setMessage("מתחיל...")
                .setCancelable(false)
                .show();
        new Thread(() -> {
            try {
                File dir = new File(activity.getCacheDir(), "apks");
                dir.mkdirs();
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                File out = new File(dir, "app-" + System.currentTimeMillis() + ".apk");

                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(20_000);
                c.setReadTimeout(60_000);
                c.setRequestProperty("User-Agent", "HomeHubApp");
                try {
                    if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
                    long total = c.getContentLengthLong();
                    try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                        byte[] buf = new byte[16384];
                        long done = 0;
                        int last = -1, n;
                        while ((n = in.read(buf)) > 0) {
                            fo.write(buf, 0, n);
                            done += n;
                            if (total > 0) {
                                int p = (int) (done * 100 / total);
                                if (p != last) {
                                    last = p;
                                    activity.runOnUiThread(() -> setMessage("מוריד... " + p + "%"));
                                }
                            }
                        }
                    }
                } finally {
                    c.disconnect();
                }

                Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".apks", out);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.runOnUiThread(() -> {
                    busy = false;
                    closeDialog();
                    activity.startActivity(i);
                });
            } catch (Exception e) {
                activity.runOnUiThread(() -> {
                    busy = false;
                    closeDialog();
                    new AlertDialog.Builder(activity)
                            .setTitle("ההורדה לא הצליחה")
                            .setMessage("אפשר להוריד את " + label + " בדפדפן ולהתקין משם.")
                            .setPositiveButton("הורדה בדפדפן", (d, w) -> openInBrowser(url))
                            .setNegativeButton("סגירה", null)
                            .show();
                });
            }
        }).start();
    }

    private void setMessage(String text) {
        if (dialog != null && dialog.isShowing()) dialog.setMessage(text);
    }

    private void closeDialog() {
        if (dialog != null && dialog.isShowing()) dialog.dismiss();
        dialog = null;
    }

    private void openInBrowser(String url) {
        try {
            activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (ActivityNotFoundException ignored) {
            // no browser
        }
    }
}
