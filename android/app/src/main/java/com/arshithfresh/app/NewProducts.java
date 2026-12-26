package com.arshithfresh.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONArray;
import org.json.JSONObject;

/** Asks the store for newly added products now and then, and tells the customer about each one once. */
public class NewProducts extends JobService {
    static final String PRODUCT_ID = "arshith.product";
    private static final String CHANNEL = "new-products";
    private static final String LIVE_STORE = "https://arshith-fresh-app.onrender.com";
    private static final int JOB = 4101;
    private static final int MAX_ANSWER = 64 * 1024;

    /** Android runs this about every 15 minutes, also after a restart and while the app is closed. */
    static void start(Context context) {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "New products", NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription("When a new product is added to Arshith Fresh");
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        if (jobs.getPendingJob(JOB) != null) return;
        jobs.schedule(new JobInfo.Builder(JOB, new ComponentName(context, NewProducts.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setPeriodic(JobInfo.getMinPeriodMillis())
            .setPersisted(true)
            .build());
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            check(getApplicationContext());
            jobFinished(params, false);
        }, "new-products").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false; // The next regular run asks again from the same point.
    }

    static synchronized void check(Context context) {
        SharedPreferences saved = context.getSharedPreferences("new-products", Context.MODE_PRIVATE);
        String wifiStore = context.getString(R.string.store_wifi_origin);
        String store = wifiStore.isEmpty() ? LIVE_STORE : wifiStore;
        // A different store has its own products: start again there without announcing its whole list.
        long since = store.equals(saved.getString("store", null)) ? saved.getLong("since", 0) : 0;
        try {
            JSONObject answer = new JSONObject(read(store + "/api/products/new" + (since > 0 ? "?since=" + since : "")));
            long now = answer.getLong("now");
            JSONArray products = answer.getJSONArray("products");
            saved.edit().putString("store", store).putLong("since", now).commit();
            if (since > 0) announce(context, products);
        } catch (Exception offlineOrOlderServer) {
            // Nothing is lost: the time is only moved forward after a good answer.
        }
    }

    private static String read(String address) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        try {
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(60000); // The free server can take a while to wake up.
            connection.setRequestProperty("Accept", "application/json");
            connection.setInstanceFollowRedirects(false);
            if (connection.getResponseCode() != 200) throw new IllegalStateException();
            try (InputStream in = connection.getInputStream()) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] part = new byte[4096];
                for (int n; (n = in.read(part)) > 0; ) {
                    out.write(part, 0, n);
                    if (out.size() > MAX_ANSWER) throw new IllegalStateException();
                }
                return out.toString("UTF-8");
            }
        } finally {
            connection.disconnect();
        }
    }

    static boolean allowed(Context context) {
        return Build.VERSION.SDK_INT < 33
            || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean validId(String id) {
        return id != null && id.matches("[a-fA-F0-9]{24}");
    }

    private static void announce(Context context, JSONArray products) throws Exception {
        if (!allowed(context)) return;
        if (products.length() > 3) {
            show(context, "more", products.length() + " new products were just added to the Arshith Fresh store. Take a look!", null);
            return;
        }
        for (int i = products.length() - 1; i >= 0; i--) {
            JSONObject product = products.getJSONObject(i);
            String id = product.getString("id"), name = product.getString("name").trim();
            if (!validId(id) || name.isEmpty()) continue;
            show(context, id, "Hey there! " + name + " was just added to the Arshith Fresh store.", id);
        }
    }

    private static void show(Context context, String tag, String text, String productId) {
        Intent open = new Intent(context, MainActivity.class)
            .setAction("arshith.open." + tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (productId != null) open.putExtra(PRODUCT_ID, productId);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        context.getSystemService(NotificationManager.class).notify(tag, JOB, new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(0xFF013230)
            .setContentTitle("New at Arshith Fresh")
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_RECOMMENDATION)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .build());
    }
}
