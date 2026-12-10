package app.eyebaby.tracker;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import java.io.File;
import java.io.FileInputStream;

/** Foreground service that loops a PCM buffer with AudioTrack – gapless, and alive with the screen off. */
public class SleepSoundService extends Service {
    static final String ACTION_PLAY = "app.eyebaby.tracker.SOUND_PLAY";
    static final String ACTION_STOP = "app.eyebaby.tracker.SOUND_STOP";
    static final String CHANNEL = "sleep_sounds";
    static volatile boolean running = false;
    static volatile float volume = 0.36f;
    static volatile long endsAt = 0L;

    private Thread thread;
    private volatile int gen = 0;
    private volatile boolean fadingOut = false;
    private PowerManager.WakeLock wake;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action) || intent == null) {
            if (intent != null && intent.getBooleanExtra("fromNotification", false)) SleepSoundPlugin.notifyStopped("notification");
            fadeAndStop();
            return START_NOT_STICKY;
        }
        if (ACTION_PLAY.equals(action)) {
            String title = intent.getStringExtra("title");
            startInForeground(title == null ? "Sleep sounds" : title);
            volume = intent.getFloatExtra("volume", 0.36f);
            endsAt = intent.getLongExtra("endsAt", 0L);
            startLoop(intent.getStringExtra("file"), intent.getIntExtra("rate", 22050));
        }
        return START_NOT_STICKY;
    }

    private void startInForeground(String title) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Sleep sounds", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shown while sleep sounds are playing");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        int pf = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent openPi = PendingIntent.getActivity(this, 0, open, pf);
        Intent stop = new Intent(this, SleepSoundService.class).setAction(ACTION_STOP).putExtra("fromNotification", true);
        PendingIntent stopPi = PendingIntent.getService(this, 1, stop, pf);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        Notification n = b.setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(title)
            .setContentText("Playing in EveryCoo. Tap Stop to end.")
            .setContentIntent(openPi)
            .setOngoing(true)
            .setShowWhen(false)
            .addAction(new Notification.Action.Builder(null, "Stop", stopPi).build())
            .build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(42, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(42, n);
    }

    private void startLoop(String path, int rate) {
        final int myGen = ++gen;   // any older loop sees this and quits quietly
        fadingOut = false;
        running = true;
        if (wake == null) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "EveryCoo:sleepSounds");
            wake.setReferenceCounted(false);
        }
        wake.acquire(12 * 60 * 60 * 1000L);
        thread = new Thread(() -> loop(path, rate, myGen), "sleep-sounds");
        thread.start();
    }

    private void loop(String path, int rate, int myGen) {
        AudioTrack track = null;
        try {
            File f = new File(path);
            byte[] bytes = new byte[(int) f.length()];
            try (FileInputStream in = new FileInputStream(f)) {
                int off = 0;
                while (off < bytes.length) { int r = in.read(bytes, off, bytes.length - off); if (r < 0) break; off += r; }
            }
            short[] pcm = new short[bytes.length / 2];
            for (int i = 0; i < pcm.length; i++) pcm[i] = (short) ((bytes[2 * i] & 0xff) | (bytes[2 * i + 1] << 8));
            int minBuf = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            track = new AudioTrack.Builder()
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setBufferSizeInBytes(Math.max(minBuf * 4, rate))
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build();
            float cur = 0f;
            track.setVolume(0f);
            track.play();
            int chunk = rate / 10;
            int pos = 0;
            short[] buf = new short[chunk];
            long fadeStart = 0;
            while (gen == myGen) {
                long now = System.currentTimeMillis();
                long end = endsAt;
                boolean timerFade = end > 0 && now > end - 30000;
                float target = volume;
                if (timerFade || fadingOut) {
                    if (fadeStart == 0) fadeStart = now;
                    float len = fadingOut ? 1200f : 30000f;
                    float k = Math.max(0f, 1f - (now - fadeStart) / len);
                    target = volume * k;
                    if (k <= 0f) break;
                } else {
                    fadeStart = 0;
                }
                // ease towards the target so volume changes never click
                cur += (target - cur) * (cur < target && fadeStart == 0 ? 0.08f : 0.5f);
                track.setVolume(cur);
                for (int i = 0; i < chunk; i++) { buf[i] = pcm[pos]; pos = (pos + 1) % pcm.length; }
                track.write(buf, 0, chunk);
            }
        } catch (Exception ignored) {
        } finally {
            if (track != null) { try { track.stop(); } catch (Exception ignored) { } track.release(); }
            if (gen == myGen) {
                if (!fadingOut) SleepSoundPlugin.notifyStopped("timer");
                shutdown();
            }
        }
    }

    private void fadeAndStop() {
        if (thread != null && thread.isAlive()) { fadingOut = true; }
        else shutdown();
    }

    private void shutdown() {
        running = false;
        if (wake != null && wake.isHeld()) wake.release();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        gen++;
        running = false;
        if (wake != null && wake.isHeld()) wake.release();
        super.onDestroy();
    }
}
