package app.eyebaby.tracker;

import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;
import androidx.core.content.ContextCompat;
import androidx.window.area.WindowAreaCapability;
import androidx.window.area.WindowAreaController;
import androidx.window.area.WindowAreaInfo;
import androidx.window.area.WindowAreaPresentationSessionCallback;
import androidx.window.area.WindowAreaSessionPresenter;
import androidx.window.java.area.WindowAreaControllerCallbackAdapter;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;
import java.util.concurrent.Executor;
import org.json.JSONObject;

/**
 * Sleep mode on both screens of a folding phone: the inner screen glows softly (drawn by the web app)
 * while the cover screen shows the night clock and a few one-tap actions.
 * Uses Android's "dual screen" window area API; phones that don't offer it report "unsupported".
 */
@CapacitorPlugin(name = "CoverScreen")
public class CoverScreenPlugin extends Plugin {

    private WindowAreaController controller;
    private WindowAreaControllerCallbackAdapter adapter;
    private androidx.core.util.Consumer<List<WindowAreaInfo>> listener;
    private WindowAreaInfo rear;
    private WindowAreaSessionPresenter session;
    private final Handler main = new Handler(Looper.getMainLooper());
    private JSObject look = new JSObject();
    private LinearLayout panel;
    private final Runnable dim = () -> { if (panel != null) panel.animate().alpha(0.22f).setDuration(1200).start(); };

    @Override
    public void load() {
        try {
            controller = WindowAreaController.getOrCreate();
            adapter = new WindowAreaControllerCallbackAdapter(controller);
            listener = infos -> {
                WindowAreaInfo found = null;
                for (WindowAreaInfo i : infos) {
                    if (i.getType() == WindowAreaInfo.Type.TYPE_REAR_FACING) found = i;
                }
                rear = found;
                JSObject o = new JSObject();
                o.put("status", status());
                notifyListeners("status", o);
            };
            Executor ex = ContextCompat.getMainExecutor(getContext());
            adapter.addWindowAreaInfoListListener(ex, listener);
        } catch (Throwable t) {
            controller = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        try { if (adapter != null && listener != null) adapter.removeWindowAreaInfoListListener(listener); } catch (Throwable ignored) { }
        closeSession();
    }

    private String status() {
        if (controller == null || rear == null) return "unsupported";
        if (session != null) return "active";
        try {
            WindowAreaCapability cap = rear.getCapability(WindowAreaCapability.Operation.OPERATION_PRESENT_ON_AREA);
            WindowAreaCapability.Status st = cap.getStatus();
            if (st == WindowAreaCapability.Status.WINDOW_AREA_STATUS_AVAILABLE) return "available";
            if (st == WindowAreaCapability.Status.WINDOW_AREA_STATUS_ACTIVE) return "active";
            if (st == WindowAreaCapability.Status.WINDOW_AREA_STATUS_UNAVAILABLE) return "unavailable";
        } catch (Throwable ignored) { }
        return "unsupported";
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject o = new JSObject();
        o.put("status", status());
        call.resolve(o);
    }

    @PluginMethod
    public void start(PluginCall call) {
        look = call.getData();
        String st = status();
        if (session != null) { render(); call.resolve(result("active")); return; }
        if (!"available".equals(st)) { call.resolve(result(st)); return; }
        Activity act = getActivity();
        try {
            controller.presentContentOnWindowArea(rear.getToken(), act, ContextCompat.getMainExecutor(getContext()), new WindowAreaPresentationSessionCallback() {
                @Override
                public void onSessionStarted(WindowAreaSessionPresenter s) {
                    session = s;
                    render();
                    notifyListeners("started", new JSObject());
                }

                @Override
                public void onSessionEnded(Throwable t) {
                    session = null;
                    panel = null;
                    JSObject o = new JSObject();
                    if (t != null) o.put("error", String.valueOf(t.getMessage()));
                    notifyListeners("ended", o);
                }

                @Override
                public void onContainerVisibilityChanged(boolean visible) { }
            });
            call.resolve(result("starting"));
        } catch (Throwable t) {
            call.resolve(result("unsupported"));
        }
    }

    @PluginMethod
    public void update(PluginCall call) {
        look = call.getData();
        main.post(this::render);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(this::closeSession);
        call.resolve();
    }

    private void closeSession() {
        main.removeCallbacks(dim);
        WindowAreaSessionPresenter s = session;
        session = null;
        panel = null;
        try { if (s != null) s.close(); } catch (Throwable ignored) { }
    }

    private JSObject result(String st) {
        JSObject o = new JSObject();
        o.put("status", st);
        return o;
    }

    private float sp(Context c, float v) { return TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, v, c.getResources().getDisplayMetrics()); }
    private int dp(Context c, float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, c.getResources().getDisplayMetrics())); }

    /** Draws the cover screen: black, the clock in the night colour, a status line and big buttons. */
    private void render() {
        WindowAreaSessionPresenter s = session;
        if (s == null) return;
        Context c = s.getContext();
        int colour;
        try { colour = Color.parseColor(look.getString("color", "#ff5a4f")); } catch (Exception e) { colour = Color.parseColor("#ff5a4f"); }

        FrameLayout root = new FrameLayout(c);
        root.setBackgroundColor(Color.BLACK);
        root.setKeepScreenOn(true);

        panel = new LinearLayout(c);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        int pad = dp(c, 18);
        panel.setPadding(pad, pad, pad, pad);

        TextClock clock = new TextClock(c);
        boolean twelve = "12".equals(look.getString("clock", "24"));
        clock.setFormat12Hour(twelve ? "h:mm" : "H:mm");
        clock.setFormat24Hour(twelve ? "h:mm" : "H:mm");
        clock.setTextColor(colour);
        clock.setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(c, 76));
        clock.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        clock.setGravity(Gravity.CENTER);
        panel.addView(clock);

        String statusText = look.getString("status", "");
        if (statusText != null && !statusText.isEmpty()) {
            TextView st = new TextView(c);
            st.setText(statusText);
            st.setTextColor(colour);
            st.setAlpha(0.75f);
            st.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            st.setGravity(Gravity.CENTER);
            st.setPadding(0, 0, 0, dp(c, 18));
            panel.addView(st);
        }

        LinearLayout row = new LinearLayout(c);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        org.json.JSONArray actions = look.optJSONArray("actions");
        if (actions != null) {
            for (int i = 0; i < actions.length(); i++) {
                JSONObject a = actions.optJSONObject(i);
                if (a == null) continue;
                final String id = a.optString("id");
                TextView b = new TextView(c);
                b.setText(a.optString("icon") + "\n" + a.optString("label"));
                b.setTextColor(colour);
                b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
                b.setGravity(Gravity.CENTER);
                b.setLineSpacing(dp(c, 4), 1f);
                GradientDrawable bg = new GradientDrawable();
                bg.setCornerRadius(dp(c, 22));
                bg.setColor(Color.argb(28, Color.red(colour), Color.green(colour), Color.blue(colour)));
                bg.setStroke(dp(c, 1), Color.argb(90, Color.red(colour), Color.green(colour), Color.blue(colour)));
                b.setBackground(bg);
                LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(c, 84), 1f);
                lp.setMargins(dp(c, 5), 0, dp(c, 5), 0);
                b.setLayoutParams(lp);
                b.setOnClickListener(v -> {
                    if (panel != null && panel.getAlpha() < 0.6f) { wake(); return; }   // first tap just wakes the controls
                    v.performHapticFeedback(android.view.HapticFeedbackConstants.CONFIRM);
                    JSObject o = new JSObject();
                    o.put("id", id);
                    notifyListeners("action", o);
                    wake();
                });
                row.addView(b);
            }
        }
        panel.addView(row, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        root.addView(panel, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.setOnTouchListener((v, e) -> { if (e.getAction() == MotionEvent.ACTION_DOWN) wake(); return false; });
        try { s.setContentView(root); } catch (Throwable ignored) { }
        wake();
    }

    private void wake() {
        if (panel == null) return;
        panel.animate().cancel();
        panel.setAlpha(1f);
        main.removeCallbacks(dim);
        main.postDelayed(dim, 12000);
    }
}
