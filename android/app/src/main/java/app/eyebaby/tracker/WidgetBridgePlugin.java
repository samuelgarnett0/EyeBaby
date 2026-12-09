package app.eyebaby.tracker;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the web app hand the widgets their buttons and colours. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("data");
        if (json == null) {
            call.reject("Missing data");
            return;
        }
        WidgetRenderer.save(getContext(), json);
        try {
            WidgetRenderer.updateAll(getContext());
        } catch (Exception e) {
            call.reject("Widget update failed", e);
            return;
        }
        JSObject ret = new JSObject();
        ret.put("count", WidgetRenderer.count(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void count(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("count", WidgetRenderer.count(getContext()));
        call.resolve(ret);
    }
}
