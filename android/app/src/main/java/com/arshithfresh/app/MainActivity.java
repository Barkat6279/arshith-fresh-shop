package com.arshithfresh.app;

import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.net.Uri;
import android.os.SystemClock;
import android.webkit.WebBackForwardList;
import android.webkit.WebView;
import android.widget.Toast;
import androidx.activity.OnBackPressedCallback;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.json.JSONObject;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    /** Whether the app is on the screen now. */
    static volatile boolean visible;
    private boolean backPending;
    private long rootBackAt;

    private boolean internal(String url) {
        if (url == null) return false;
        Uri uri = Uri.parse(url);
        Uri app = Uri.parse(getBridge().getAppUrl());
        return java.util.Objects.equals(app.getScheme(), uri.getScheme())
            && java.util.Objects.equals(app.getHost(), uri.getHost()) && app.getPort() == uri.getPort();
    }

    /** Admin pages have a dark green header behind the clock, so they need white icons. Every other page is cream. */
    private void matchStatusBarIcons(String url) {
        if (Opening.running()) return; // the opening video sets its own
        String path = internal(url) ? Uri.parse(url).getPath() : null;
        boolean darkHeader = path != null && path.startsWith("/admin/") && !path.equals("/admin/login.html");
        new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(!darkHeader);
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // Capacitor puts its own bar style back after a rotation, so apply ours after it.
        getWindow().getDecorView().post(() -> matchStatusBarIcons(getBridge().getWebView().getUrl()));
    }

    // While the app is open, ask for new products every minute instead of waiting for the background check.
    private final Handler clock = new Handler(Looper.getMainLooper());
    private final Runnable lookForNewProducts = new Runnable() {
        @Override public void run() {
            new Thread(() -> NewProducts.check(getApplicationContext()), "new-products").start();
            clock.postDelayed(this, 60000);
        }
    };

    @Override
    public void onStart() {
        super.onStart();
        visible = true;
        if (askLater) openingGone();
        Reminders.visited(this);
        clock.postDelayed(lookForNewProducts, 5000);
    }

    @Override
    public void onStop() {
        visible = false;
        Opening.stopNow();
        Reminders.visited(this);
        clock.removeCallbacks(lookForNewProducts);
        super.onStop();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openProduct(intent);
        openReminder(intent);
    }

    /** A tapped notification opens the page of its product. */
    private void openProduct(Intent intent) {
        String id = intent == null ? null : intent.getStringExtra(NewProducts.PRODUCT_ID);
        if (!NewProducts.validId(id)) return;
        intent.removeExtra(NewProducts.PRODUCT_ID);
        getBridge().getWebView().loadUrl(Uri.parse(getBridge().getAppUrl()).buildUpon()
            .path("/pages/product.html").appendQueryParameter("id", id).build().toString());
    }

    /** A tapped payment reminder opens the checkout, which first asks the store whether the order is already paid. */
    private void openReminder(Intent intent) {
        String page = intent == null ? null : intent.getStringExtra(Reminders.PAGE);
        if (page == null || (intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        intent.removeExtra(Reminders.PAGE);
        String target = "payment".equals(page) ? "/pages/checkout.html" : "/index.html", now = getBridge().getWebView().getUrl();
        // Already there: loading the page again would close an open payment.
        if (internal(now) && target.equals(Uri.parse(now).getPath())) return;
        getBridge().getWebView().loadUrl(Uri.parse(getBridge().getAppUrl()).buildUpon().path(target).build().toString());
    }

    private boolean askLater;

    /** Android's permission question must not cover the opening video. */
    private void openingGone() {
        askLater = !visible;
        if (askLater) return;
        matchStatusBarIcons(getBridge().getWebView().getUrl());
        askForPermissions();
    }

    private static final String LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK";

    /** Notifications (Android 13 and later) are asked until answered once. The test build also needs the laptop's Wi-Fi (Android 17). */
    private void askForPermissions() {
        List<String> wanted = new ArrayList<>();
        if (android.os.Build.VERSION.SDK_INT >= 37 && !getString(R.string.store_wifi_origin).isEmpty()
            && checkSelfPermission(LOCAL_NETWORK) != PackageManager.PERMISSION_GRANTED) wanted.add(LOCAL_NETWORK);
        SharedPreferences saved = getSharedPreferences("new-products", MODE_PRIVATE);
        if (!NewProducts.allowed(this) && !saved.getBoolean("answered", false)) wanted.add(android.Manifest.permission.POST_NOTIFICATIONS);
        // Android shows only one request at a time, so both go together.
        if (!wanted.isEmpty()) requestPermissions(wanted.toArray(new String[0]), 4102);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        // An empty answer means the question was closed without a choice, so it may be asked at the next opening.
        if (requestCode != 4102) return;
        for (int i = 0; i < grantResults.length; i++) {
            if (android.Manifest.permission.POST_NOTIFICATIONS.equals(permissions[i]))
                getSharedPreferences("new-products", MODE_PRIVATE).edit().putBoolean("answered", true).apply();
            // The first page was loaded without the store, so load it again now that it can be reached.
            if (LOCAL_NETWORK.equals(permissions[i]) && grantResults[i] == PackageManager.PERMISSION_GRANTED)
                getBridge().getWebView().reload();
        }
    }

    @Override
    protected void load() {
        String wifiOrigin = getString(R.string.store_wifi_origin);
        if (!wifiOrigin.isEmpty() && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebView webView = findViewById(com.getcapacitor.android.R.id.webview);
            WebViewCompat.addDocumentStartJavaScript(webView,
                "window.arshithWifiApiOrigin = " + JSONObject.quote(wifiOrigin) + ";",
                Collections.singleton("https://localhost"));
        }
        super.load();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Android's own launch screen (teal with our letter) hands over to the opening video. Without the
        // video, for example after Android restarted the app, it stays until the page is ready.
        SplashScreen launch = SplashScreen.installSplashScreen(this);
        Opening opening = savedInstanceState == null && Opening.firstStart() ? new Opening(this, this::openingGone) : null;
        long launched = SystemClock.elapsedRealtime();
        launch.setKeepOnScreenCondition(() -> opening == null && !Opening.pageIsReady() && SystemClock.elapsedRealtime() - launched < 3000);
        launch.setOnExitAnimationListener(screen -> {
            if (opening != null) screen.remove();
            else screen.getView().animate().alpha(0).setDuration(200).withEndAction(screen::remove).start();
        });
        registerPlugin(SessionVault.class);
        registerPlugin(AppUpdate.class);
        registerPlugin(Reminders.Plugin.class);
        registerPlugin(Opening.Plugin.class);
        super.onCreate(savedInstanceState);
        int cream = android.graphics.Color.rgb(243, 235, 221);
        // Capacitor owns native inset padding and the configured bar style.
        // Avoid a second edge-to-edge protection layer over the WebView.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().getDecorView().setBackgroundColor(cream);
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }
        getBridge().getWebView().setBackgroundColor(cream);
        getBridge().addWebViewListener(new WebViewListener() {
            @Override public void onPageStarted(WebView view) { Opening.pageStarted(); }
            @Override public void onPageCommitVisible(WebView view, String url) { matchStatusBarIcons(url); }
        });
        if (opening != null) opening.attach(() -> {
            WebView webView = getBridge().getWebView();
            if (webView.getUrl() == null) webView.loadUrl(getBridge().getAppUrl());
            else webView.reload();
        });
        NewProducts.start(this);
        Reminders.start(this);
        if (opening == null) askForPermissions();
        if (savedInstanceState == null) {
            openProduct(getIntent());
            openReminder(getIntent());
        }
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (Opening.running()) { moveTaskToBack(true); return; }
                WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(getWindow().getDecorView());
                if (insets != null && insets.isVisible(WindowInsetsCompat.Type.ime())) {
                    new WindowInsetsControllerCompat(getWindow(), getWindow().getDecorView()).hide(WindowInsetsCompat.Type.ime());
                    return;
                }
                if (backPending) return;
                WebView web = getBridge().getWebView();
                backPending = true;
                web.evaluateJavascript("(() => { if (window.ArshithAndroidBack && window.ArshithAndroidBack()) return 'handled'; try { return JSON.parse(localStorage.getItem('arshith_user') || '{}')._id ? 'signed-in' : 'signed-out'; } catch (_) { return 'signed-out'; } })()", handled -> {
                    backPending = false;
                    if ("\"handled\"".equals(handled)) return;
                    WebBackForwardList history = web.copyBackForwardList();
                    for (int i = history.getCurrentIndex() - 1; i >= 0; i--) {
                        String previous = history.getItemAtIndex(i).getUrl();
                        // Skip identical entries and signed-out profile redirect loops.
                        boolean redirectedProfile = previous != null && "\"signed-out\"".equals(handled) && "/pages/profile.html".equals(Uri.parse(previous).getPath());
                        if (internal(previous) && !previous.equals(web.getUrl()) && !redirectedProfile) {
                            web.goBackOrForward(i - history.getCurrentIndex());
                            rootBackAt = 0;
                            return;
                        }
                    }
                    Uri current = Uri.parse(web.getUrl() == null ? "" : web.getUrl());
                    String path = current.getPath();
                    if (!internal(web.getUrl()) || !("/".equals(path) || "/index.html".equals(path))) {
                        web.loadUrl(Uri.parse(getBridge().getAppUrl()).buildUpon().path("/index.html").build().toString());
                        return;
                    }
                    long now = SystemClock.elapsedRealtime();
                    if (rootBackAt != 0 && now - rootBackAt < 2000) {
                        rootBackAt = 0;
                        moveTaskToBack(true);
                    } else {
                        rootBackAt = now;
                        Toast.makeText(MainActivity.this, "Press Back again to leave Arshith Fresh", Toast.LENGTH_SHORT).show();
                    }
                });
            }
        });
    }
}
