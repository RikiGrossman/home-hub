package com.baktana.home;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONObject;

/**
 * The hub shows assets/index.html: one tile per family app.
 * The page asks this activity (through the "Hub" bridge) whether an app is installed and which version,
 * opens apps, reads release info, and downloads and installs a new version.
 * Only the apps and addresses listed here can be reached, whatever the page asks.
 */
public class MainActivity extends Activity {

    private static final String HOME = "file:///android_asset/index.html";

    /** Apps the hub may look at and open (also listed under <queries> in the manifest). */
    static final Set<String> APPS = new HashSet<>(Arrays.asList(
            "com.yachad.app",
            "com.clubit.app",
            "com.baktana.clubit",
            "com.baktana.clubit.play",
            "com.mytasks.app",
            "com.baktana.shortworkout",
            "com.spourt.english",
            "com.baktana.minuyim",
            "com.baktana.english",
            "com.baktana.english.sideload",
            "com.baktana.home"));

    /** Where release info and APKs may come from. */
    static boolean allowedUrl(String url) {
        return url != null && (url.startsWith("https://api.github.com/repos/RikiGrossman/")
                || url.startsWith("https://github.com/RikiGrossman/")
                || url.startsWith("https://kfwjenyihmnjjbdnqcvs.supabase.co/storage/v1/object/public/app-releases/"));
    }

    private WebView web;
    private Installer installer;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);

        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("file".equals(uri.getScheme())) return false;
                if ("https".equals(uri.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException ignored) {
                        // no browser
                    }
                }
                return true;
            }
        });

        // The Play edition has no installer: Play installs and updates apps.
        if (!BuildConfig.PLAY_STORE) installer = new Installer(this);
        web.addJavascriptInterface(new Bridge(), "Hub");
        web.loadUrl(HOME);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (installer != null) installer.onResume();
        // Back from an app or from the installer: show what is installed now.
        if (web != null) web.evaluateJavascript("window.hubResume && hubResume()", null);
    }

    private void callback(String id, boolean ok, String text) {
        String js = "window.hubDone && hubDone(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(text == null ? "" : text) + ")";
        runOnUiThread(() -> web.evaluateJavascript(js, null));
    }

    /** What the page can ask for. */
    private final class Bridge {

        /** The installed versionCode, or "" when the app isn't on this phone. */
        @JavascriptInterface
        public String installed(String pkg) {
            if (!APPS.contains(pkg)) return "";
            try {
                return String.valueOf(getPackageManager().getPackageInfo(pkg, 0).getLongVersionCode());
            } catch (PackageManager.NameNotFoundException e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean open(String pkg) {
            if (!APPS.contains(pkg)) return false;
            Intent launch = getPackageManager().getLaunchIntentForPackage(pkg);
            if (launch == null) return false;
            try {
                startActivity(launch);
                return true;
            } catch (ActivityNotFoundException e) {
                return false;
            }
        }

        /** True in the Google Play edition (בקטנה): no installing from outside, apps come from Google Play. */
        @JavascriptInterface
        public boolean isPlay() {
            return BuildConfig.PLAY_STORE;
        }

        /** Opens an app's Google Play page. Only the family's apps. */
        @JavascriptInterface
        public boolean store(String pkg) {
            if (!APPS.contains(pkg)) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)));
                return true;
            } catch (ActivityNotFoundException e) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW,
                            Uri.parse("https://play.google.com/store/apps/details?id=" + pkg)));
                    return true;
                } catch (ActivityNotFoundException e2) {
                    return false;
                }
            }
        }

        /** Reads release info in the background; answers through hubDone(id, ok, text). */
        @JavascriptInterface
        public void fetch(String url, String id) {
            if (!allowedUrl(url)) {
                callback(id, false, "blocked");
                return;
            }
            new Thread(() -> {
                try {
                    callback(id, true, get(url));
                } catch (Exception e) {
                    callback(id, false, String.valueOf(e.getMessage()));
                }
            }).start();
        }

        /** Downloads an app's APK and hands it to the phone's installer. */
        @JavascriptInterface
        public void install(String url, String label) {
            if (installer == null || !allowedUrl(url)) return;
            runOnUiThread(() -> installer.start(url, label));
        }
    }

    static String get(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(20_000);
        c.setReadTimeout(30_000);
        c.setRequestProperty("User-Agent", "HomeHubApp");
        c.setRequestProperty("Accept", "application/vnd.github+json, application/json");
        c.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
                return b.toString("UTF-8");
            }
        } finally {
            c.disconnect();
        }
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
