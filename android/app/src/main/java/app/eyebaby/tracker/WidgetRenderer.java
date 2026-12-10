package app.eyebaby.tracker;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Draws everycoo's glassy quick-log widgets from the JSON the app pushes via WidgetBridgePlugin. */
public final class WidgetRenderer {

    static final String PREFS = "everycoo_widget";
    static final String KEY = "data";

    private static final int[] CELLS = { R.id.cell0, R.id.cell1, R.id.cell2, R.id.cell3, R.id.cell4, R.id.cell5, R.id.cell6, R.id.cell7 };
    private static final int[] EMOJI = { R.id.emoji0, R.id.emoji1, R.id.emoji2, R.id.emoji3, R.id.emoji4, R.id.emoji5, R.id.emoji6, R.id.emoji7 };
    private static final int[] LABEL = { R.id.label0, R.id.label1, R.id.label2, R.id.label3, R.id.label4, R.id.label5, R.id.label6, R.id.label7 };

    private static final String DEFAULT_JSON =
        "{\"dark\":true,\"glow\":1,\"alpha\":\"glass\",\"blobs\":[\"#22d3ee\",\"#a78bfa\",\"#34d399\",\"#6366f1\"],"
            + "\"title\":\"EveryCoo\",\"sub\":\"Open the app once to sync your buttons\","
            + "\"actions\":[{\"id\":\"breast\",\"emoji\":\"🤱\",\"label\":\"Breast\"},{\"id\":\"bottle\",\"emoji\":\"🍼\",\"label\":\"Bottle\"},"
            + "{\"id\":\"nappy\",\"emoji\":\"🧷\",\"label\":\"Nappy\"},{\"id\":\"sleep\",\"emoji\":\"💤\",\"label\":\"Sleep\"},"
            + "{\"id\":\"meds\",\"emoji\":\"💊\",\"label\":\"Medicine\"},{\"id\":\"temp\",\"emoji\":\"🌡️\",\"label\":\"Temp\"},"
            + "{\"id\":\"pump\",\"emoji\":\"🫙\",\"label\":\"Pump\"},{\"id\":\"milestone\",\"emoji\":\"⭐\",\"label\":\"Milestone\"}]}";

    private WidgetRenderer() {}

    static JSONObject load(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            return new JSONObject(p.getString(KEY, DEFAULT_JSON));
        } catch (Exception e) {
            try {
                return new JSONObject(DEFAULT_JSON);
            } catch (Exception ignored) {
                return new JSONObject();
            }
        }
    }

    static void save(Context ctx, String json) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply();
    }

    static int count(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        return m.getAppWidgetIds(new ComponentName(ctx, SmallWidget.class)).length
            + m.getAppWidgetIds(new ComponentName(ctx, LargeWidget.class)).length;
    }

    static void updateAll(Context ctx) {
        AppWidgetManager m = AppWidgetManager.getInstance(ctx);
        for (int id : m.getAppWidgetIds(new ComponentName(ctx, SmallWidget.class))) render(ctx, m, id, false);
        for (int id : m.getAppWidgetIds(new ComponentName(ctx, LargeWidget.class))) render(ctx, m, id, true);
    }

    static void render(Context ctx, AppWidgetManager m, int widgetId, boolean large) {
        JSONObject d = load(ctx);
        // Free: the large widget shows a "Get Pro" button instead (the small one works as normal).
        if (large && d.optJSONObject("locked") != null) d = d.optJSONObject("locked");
        boolean dark = d.optBoolean("dark", true);
        int slots = large ? 8 : 4;
        RemoteViews v = new RemoteViews(ctx.getPackageName(), large ? R.layout.widget_large : R.layout.widget_small);

        // Size in dp → background bitmap
        Bundle o = m.getAppWidgetOptions(widgetId);
        int wDp = o != null ? o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
        int hDp = o != null ? o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) : 0;
        if (wDp <= 0) wDp = large ? 320 : 160;
        if (hDp <= 0) hDp = large ? 200 : 160;
        v.setImageViewBitmap(R.id.bg, drawGlass(ctx, wDp, hDp, d, dark));

        int text = dark ? 0xF2FFFFFF : 0xE61F1A33;
        int cellBg = dark ? R.drawable.widget_cell_dark : R.drawable.widget_cell_light;

        JSONArray acts = d.optJSONArray("actions");
        int n = acts == null ? 0 : acts.length();
        for (int i = 0; i < slots; i++) {
            if (i >= n) {
                v.setViewVisibility(CELLS[i], View.INVISIBLE);
                continue;
            }
            JSONObject a = acts.optJSONObject(i);
            if (a == null) continue;
            String id = a.optString("id", "");
            v.setViewVisibility(CELLS[i], View.VISIBLE);
            v.setInt(CELLS[i], "setBackgroundResource", cellBg);
            v.setTextViewText(EMOJI[i], a.optString("emoji", "✨"));
            v.setTextViewText(LABEL[i], a.optString("label", ""));
            v.setTextColor(LABEL[i], text);
            v.setOnClickPendingIntent(CELLS[i], intentFor(ctx, "everycoo://quick/" + Uri.encode(id), widgetId * 16 + i + 1));
        }

        if (large) {
            v.setTextViewText(R.id.title, d.optString("title", "everycoo"));
            v.setTextViewText(R.id.sub, d.optString("sub", ""));
            v.setTextColor(R.id.title, dark ? 0xFFFFFFFF : 0xFF1F1A33);
            v.setTextColor(R.id.sub, dark ? 0xB3FFFFFF : 0xB31F1A33);
            v.setOnClickPendingIntent(R.id.header, intentFor(ctx, "everycoo://open/today", widgetId * 16));
        }
        v.setOnClickPendingIntent(R.id.widget_root, intentFor(ctx, "everycoo://open/today", widgetId * 16 + 15));
        m.updateAppWidget(widgetId, v);
    }

    private static PendingIntent intentFor(Context ctx, String url, int requestCode) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setAction(Intent.ACTION_VIEW);
        i.setData(Uri.parse(url));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(ctx, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static int parse(String hex, int fallback) {
        try {
            return Color.parseColor(hex);
        } catch (Exception e) {
            return fallback;
        }
    }

    private static int withAlpha(int c, float a) {
        return Color.argb(Math.max(0, Math.min(255, Math.round(a * 255))), Color.red(c), Color.green(c), Color.blue(c));
    }

    /** Translucent rounded "glass" with the app's glow blobs bleeding in from the corners. */
    static Bitmap drawGlass(Context ctx, int wDp, int hDp, JSONObject d, boolean dark) {
        float density = ctx.getResources().getDisplayMetrics().density;
        float scale = density;
        // Keep the bitmap well under RemoteViews' memory limit.
        float maxPx = 900f;
        if (wDp * scale > maxPx) scale = maxPx / wDp;
        if (hDp * scale > maxPx) scale = Math.min(scale, maxPx / hDp);
        int w = Math.max(40, Math.round(wDp * scale));
        int h = Math.max(40, Math.round(hDp * scale));
        Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);
        float r = 26 * scale;
        RectF rect = new RectF(0, 0, w, h);
        Path clip = new Path();
        clip.addRoundRect(rect, r, r, Path.Direction.CW);
        c.clipPath(clip);

        String alpha = d.optString("alpha", "glass");
        float baseA = "clear".equals(alpha) ? 0.32f : "solid".equals(alpha) ? 0.94f : 0.62f;
        float glow = (float) Math.max(0.2, Math.min(1.6, d.optDouble("glow", 1)));

        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(withAlpha(dark ? 0xFF0B0716 : 0xFFF4F1FB, baseA));
        c.drawRect(rect, p);

        JSONArray blobs = d.optJSONArray("blobs");
        float[][] spots = { { 0.08f, 0.05f }, { 0.95f, 0.15f }, { 0.85f, 1.0f }, { 0.1f, 0.95f } };
        float rad = Math.max(w, h) * 0.75f;
        float blobA = (dark ? 0.5f : 0.38f) * glow;
        for (int i = 0; i < 4; i++) {
            int col = parse(blobs != null ? blobs.optString(i, "#8be9fd") : "#8be9fd", 0xFF8BE9FD);
            Paint g = new Paint(Paint.ANTI_ALIAS_FLAG);
            g.setShader(new RadialGradient(spots[i][0] * w, spots[i][1] * h, rad, withAlpha(col, Math.min(1f, blobA)), withAlpha(col, 0f), Shader.TileMode.CLAMP));
            c.drawRect(rect, g);
        }

        // Sheen across the top-left, like the in-app glass.
        Paint sheen = new Paint(Paint.ANTI_ALIAS_FLAG);
        sheen.setShader(new LinearGradient(0, 0, w * 0.7f, h, withAlpha(Color.WHITE, dark ? 0.16f : 0.45f), withAlpha(Color.WHITE, 0f), Shader.TileMode.CLAMP));
        c.drawRect(rect, sheen);

        Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(Math.max(1f, 1.2f * scale));
        stroke.setColor(withAlpha(Color.WHITE, dark ? 0.22f : 0.7f));
        float half = stroke.getStrokeWidth() / 2;
        c.drawRoundRect(new RectF(half, half, w - half, h - half), r - half, r - half, stroke);
        return bmp;
    }
}
