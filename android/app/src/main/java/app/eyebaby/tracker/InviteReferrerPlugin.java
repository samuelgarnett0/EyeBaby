package app.eyebaby.tracker;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Reads the Play Store install referrer once, so a friend's invite link ("...&referrer=invite=ABC234")
 * fills in their invite code by itself. Returns { referrer: "" } when there is none (sideloaded, etc).
 */
@CapacitorPlugin(name = "InviteReferrer")
public class InviteReferrerPlugin extends Plugin {
    @PluginMethod
    public void get(PluginCall call) {
        final InstallReferrerClient client;
        try {
            client = InstallReferrerClient.newBuilder(getContext()).build();
        } catch (Exception e) {
            resolve(call, "");
            return;
        }
        try {
            client.startConnection(new InstallReferrerStateListener() {
                private boolean done = false;

                @Override
                public void onInstallReferrerSetupFinished(int code) {
                    if (done) return;
                    done = true;
                    String ref = "";
                    if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
                        try {
                            ReferrerDetails d = client.getInstallReferrer();
                            if (d != null && d.getInstallReferrer() != null) ref = d.getInstallReferrer();
                        } catch (Exception ignored) { }
                    }
                    try { client.endConnection(); } catch (Exception ignored) { }
                    resolve(call, ref);
                }

                @Override
                public void onInstallReferrerServiceDisconnected() {
                    if (done) return;
                    done = true;
                    resolve(call, "");
                }
            });
        } catch (Exception e) {
            resolve(call, "");
        }
    }

    private void resolve(PluginCall call, String ref) {
        JSObject r = new JSObject();
        r.put("referrer", ref);
        call.resolve(r);
    }
}
