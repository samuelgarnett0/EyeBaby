package app.eyebaby.tracker;

import android.content.Intent;
import android.os.Build;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;

/**
 * Plays sleep sounds from a native foreground service, so they keep going with the screen off.
 * The web app renders a seamless loop (16-bit mono PCM) and hands it over once per sound.
 */
@CapacitorPlugin(name = "SleepSound")
public class SleepSoundPlugin extends Plugin {

    static SleepSoundPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    /** Called by the service when playback ends (timer, notification Stop, or another app took the audio). */
    static void notifyStopped(String reason) {
        SleepSoundPlugin p = instance;
        if (p == null) return;
        JSObject o = new JSObject();
        o.put("reason", reason);
        p.notifyListeners("stopped", o);
    }

    @PluginMethod
    public void play(PluginCall call) {
        String pcm = call.getString("pcm");
        String id = call.getString("id", "sound");
        if (pcm == null) { call.reject("Missing pcm"); return; }
        try {
            File f = new File(getContext().getCacheDir(), "sleep-" + id.replaceAll("[^a-z0-9]", "") + ".pcm");
            try (FileOutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(pcm, Base64.DEFAULT)); }
            Intent i = new Intent(getContext(), SleepSoundService.class);
            i.setAction(SleepSoundService.ACTION_PLAY);
            i.putExtra("file", f.getAbsolutePath());
            i.putExtra("rate", call.getInt("rate", 22050));
            i.putExtra("volume", call.getFloat("volume", 0.36f));
            i.putExtra("endsAt", call.getLong("endsAt", 0L));
            i.putExtra("title", call.getString("title", "Sleep sounds"));
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(i); else getContext().startService(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not start sleep sounds", e);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        send(SleepSoundService.ACTION_STOP, call);
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        if (SleepSoundService.running) SleepSoundService.volume = call.getFloat("volume", 0.36f);
        call.resolve();
    }

    @PluginMethod
    public void setTimer(PluginCall call) {
        SleepSoundService.endsAt = call.getLong("endsAt", 0L);
        call.resolve();
    }

    private void send(String action, PluginCall call) {
        if (SleepSoundService.running) {
            Intent i = new Intent(getContext(), SleepSoundService.class);
            i.setAction(action);
            getContext().startService(i);
        }
        call.resolve();
    }
}
