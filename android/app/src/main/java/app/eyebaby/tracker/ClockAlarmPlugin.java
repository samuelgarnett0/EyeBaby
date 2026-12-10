package app.eyebaby.tracker;

import android.content.Intent;
import android.provider.AlarmClock;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;

/** Opens the phone's Clock app with a repeating alarm filled in (the parent confirms it there). */
@CapacitorPlugin(name = "ClockAlarm")
public class ClockAlarmPlugin extends Plugin {
    @PluginMethod
    public void set(PluginCall call) {
        try {
            Intent i = new Intent(AlarmClock.ACTION_SET_ALARM);
            i.putExtra(AlarmClock.EXTRA_HOUR, call.getInt("hour", 7));
            i.putExtra(AlarmClock.EXTRA_MINUTES, call.getInt("minute", 0));
            i.putExtra(AlarmClock.EXTRA_MESSAGE, call.getString("message", "School"));
            JSArray days = call.getArray("days");
            if (days != null && days.length() > 0) {
                ArrayList<Integer> list = new ArrayList<>();
                // JS weekdays 0=Sun..6=Sat → java.util.Calendar 1=Sun..7=Sat
                for (int k = 0; k < days.length(); k++) list.add(days.getInt(k) + 1);
                i.putExtra(AlarmClock.EXTRA_DAYS, list);
            }
            i.putExtra(AlarmClock.EXTRA_SKIP_UI, false);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("No clock app could take the alarm: " + e.getMessage());
        }
    }
}
