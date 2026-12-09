package app.eyebaby.tracker;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Hands files opened with (or shared to) everycoo to the web app – used for swapping updates with a partner.
 * The file waits here until the app asks for it, so nothing is lost if it arrives before the page is ready.
 */
@CapacitorPlugin(name = "FileInbox")
public class FileInboxPlugin extends Plugin {

    private static final int MAX_BYTES = 40 * 1024 * 1024;
    private static JSObject pending = null;
    private static FileInboxPlugin instance = null;

    @Override
    public void load() {
        instance = this;
    }

    /** Called by MainActivity for every incoming intent. Returns true if it carried a file. */
    public static boolean receive(Context ctx, Intent intent) {
        if (intent == null) return false;
        Uri uri = null;
        String action = intent.getAction();
        if (Intent.ACTION_VIEW.equals(action)) {
            uri = intent.getData();
            if (uri != null && "everycoo".equals(uri.getScheme())) return false;
        } else if (Intent.ACTION_SEND.equals(action)) {
            Object extra = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (extra instanceof Uri) uri = (Uri) extra;
        }
        if (uri == null) return false;
        try {
            ContentResolver cr = ctx.getContentResolver();
            String name = "update.everycoo";
            try (Cursor c = cr.query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    String n = c.getString(0);
                    if (n != null) name = n;
                }
            } catch (Exception ignored) {
                // some apps don't share a name
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = cr.openInputStream(uri)) {
                if (in == null) return false;
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) != -1) {
                    out.write(buf, 0, n);
                    if (out.size() > MAX_BYTES) return false;
                }
            }
            JSObject file = new JSObject();
            file.put("name", name);
            file.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            pending = file;
            if (instance != null) instance.notifyListeners("fileReceived", new JSObject().put("name", name), true);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** The web app collects the waiting file (if any). */
    @PluginMethod
    public void take(PluginCall call) {
        JSObject ret = new JSObject();
        if (pending != null) {
            ret.put("name", pending.getString("name"));
            ret.put("data", pending.getString("data"));
            pending = null;
        }
        call.resolve(ret);
    }
}
