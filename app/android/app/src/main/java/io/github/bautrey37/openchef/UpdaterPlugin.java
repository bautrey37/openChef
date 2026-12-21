package io.github.bautrey37.openchef;

import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private static final String RELEASES = "https://github.com/bautrey37/openChef/releases/download/";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private Intent pendingInstall;
    private PluginCall pendingCall;

    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", "");
        String sha256 = call.getString("sha256", "");
        if (!url.startsWith(RELEASES) || !sha256.matches("[0-9a-f]{64}")) {
            call.reject("Not an openChef release", "INVALID");
            return;
        }

        executor.execute(() -> {
            File apk = new File(getContext().getCacheDir(), "update.apk");
            try {
                if (!sha256.equals(download(url, apk))) {
                    apk.delete();
                    call.reject("The download didn't match its checksum", "MISMATCH");
                    return;
                }
            } catch (IOException | NoSuchAlgorithmException e) {
                apk.delete();
                call.reject("The download failed", "DOWNLOAD", e);
                return;
            }

            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().runOnUiThread(() -> open(call, intent));
        });
    }

    private void open(PluginCall call, Intent intent) {
        if (getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)) {
            getActivity().startActivity(intent);
            call.resolve();
        } else {
            pendingInstall = intent;
            pendingCall = call;
        }
    }

    @Override
    protected void handleOnResume() {
        if (pendingInstall == null) return;
        Intent intent = pendingInstall;
        PluginCall call = pendingCall;
        pendingInstall = null;
        pendingCall = null;
        getActivity().startActivity(intent);
        call.resolve();
    }

    private String download(String url, File apk) throws IOException, NoSuchAlgorithmException {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(30000);
        try {
            int code = connection.getResponseCode();
            if (code != HttpURLConnection.HTTP_OK) throw new IOException("GitHub answered " + code);
            long total = connection.getContentLengthLong();
            try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
                byte[] buffer = new byte[1 << 16];
                long received = 0;
                long reported = -1;
                for (int n; (n = in.read(buffer)) > 0; ) {
                    out.write(buffer, 0, n);
                    digest.update(buffer, 0, n);
                    received += n;
                    long percent = total > 0 ? received * 100 / total : -1;
                    if (percent > reported) {
                        reported = percent;
                        JSObject progress = new JSObject();
                        progress.put("fraction", received / (double) total);
                        notifyListeners("progress", progress);
                    }
                }
            }
        } finally {
            connection.disconnect();
        }

        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) hex.append(String.format("%02x", b));
        return hex.toString();
    }
}
