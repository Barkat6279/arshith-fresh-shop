package com.arshithfresh.app;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/**
 * Downloads a newer app file and opens Android's own install screen.
 * Only our own download address is accepted and the file must match its checksum. Android itself
 * also refuses a file that is not signed with the same key as the installed app.
 * Remove this class and its permission from a Google Play version: Play updates the app itself.
 */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdate extends Plugin {
    private static final String SOURCE = "https://raw.githubusercontent.com/Barkat6279/arshith-fresh-shop/";
    private static final long MAX_SIZE = 200L * 1024 * 1024;

    @PluginMethod
    public void version(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject result = new JSObject();
            result.put("versionCode", Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode);
            result.put("versionName", info.versionName);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Version unavailable");
        }
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", ""), sha256 = call.getString("sha256", "");
        String testStore = getContext().getString(R.string.store_wifi_origin);
        boolean ours = url.startsWith(SOURCE) || (!testStore.isEmpty() && url.startsWith(testStore + "/"));
        if (!ours || !sha256.matches("[a-f0-9]{64}")) {
            call.reject("Update address not accepted");
            return;
        }
        new Thread(() -> {
            try {
                fetch(url, sha256);
                call.resolve();
            } catch (Exception e) {
                call.reject("Download failed");
            }
        }, "app-update").start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        String sha256 = call.getString("sha256", "");
        File file = sha256.matches("[a-f0-9]{64}") ? file(sha256) : null;
        if (file == null || !file.isFile()) {
            call.reject("Update file missing");
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            call.resolve();
        } catch (Exception e) {
            call.reject("Install screen unavailable");
        }
    }

    private File file(String sha256) {
        return new File(new File(getContext().getCacheDir(), "updates"), sha256 + ".apk");
    }

    private synchronized void fetch(String address, String sha256) throws Exception {
        File done = file(sha256), folder = done.getParentFile();
        if (done.isFile() && sha256.equals(checksum(done))) return;
        folder.mkdirs();
        File[] old = folder.listFiles();
        if (old != null) for (File each : old) each.delete();

        File part = new File(folder, "download.part");
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        try {
            connection.setConnectTimeout(20000);
            connection.setReadTimeout(30000);
            connection.setInstanceFollowRedirects(false);
            connection.setRequestProperty("Accept-Encoding", "identity");
            if (connection.getResponseCode() != 200) throw new IllegalStateException();
            long total = connection.getContentLengthLong(), received = 0;
            int shown = -1;
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                byte[] block = new byte[64 * 1024];
                for (int n; (n = in.read(block)) > 0; ) {
                    out.write(block, 0, n);
                    received += n;
                    if (received > MAX_SIZE) throw new IllegalStateException();
                    int percent = total > 0 ? (int) (received * 100 / total) : 0;
                    if (percent != shown) {
                        shown = percent;
                        JSObject progress = new JSObject();
                        progress.put("percent", percent);
                        notifyListeners("progress", progress);
                    }
                }
            }
            if (!sha256.equals(checksum(part)) || !part.renameTo(done)) throw new IllegalStateException();
        } finally {
            connection.disconnect();
            part.delete();
        }
    }

    private static String checksum(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] block = new byte[64 * 1024];
            for (int n; (n = in.read(block)) > 0; ) digest.update(block, 0, n);
        }
        StringBuilder text = new StringBuilder();
        for (byte b : digest.digest()) text.append(String.format("%02x", b));
        return text.toString();
    }
}
