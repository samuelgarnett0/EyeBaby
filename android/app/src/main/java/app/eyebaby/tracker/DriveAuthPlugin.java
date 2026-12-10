package app.eyebaby.tracker;

import android.app.Activity;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.GoogleAuthUtil;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import java.util.Collections;

/**
 * Google Drive access for family sharing, using Google's own account picker and permission screen.
 * Only the narrow "drive.file" scope: the app can see files it created, nothing else in the Drive.
 * Needs an Android OAuth client (package name + signing SHA-1) in the Google Cloud project.
 */
@CapacitorPlugin(name = "DriveAuth")
public class DriveAuthPlugin extends Plugin {

    private static final String SCOPE = "https://www.googleapis.com/auth/drive.file";
    private ActivityResultLauncher<IntentSenderRequest> launcher;
    private PluginCall pending;

    @Override
    public void load() {
        launcher = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), res -> {
            PluginCall call = pending;
            pending = null;
            if (call == null) return;
            if (res.getResultCode() != Activity.RESULT_OK || res.getData() == null) {
                call.reject("cancelled");
                return;
            }
            try {
                AuthorizationResult r = Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(res.getData());
                resolve(call, r);
            } catch (ApiException e) {
                call.reject("Google sign-in failed (" + e.getStatusCode() + ")");
            }
        });
    }

    @PluginMethod
    public void authorize(PluginCall call) {
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", true));
        AuthorizationRequest req = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope(SCOPE)))
            .build();
        Identity.getAuthorizationClient(getActivity()).authorize(req)
            .addOnSuccessListener(r -> {
                if (r.hasResolution()) {
                    if (!interactive || r.getPendingIntent() == null) { call.reject("needs-consent"); return; }
                    if (pending != null) pending.reject("cancelled");
                    pending = call;
                    try {
                        launcher.launch(new IntentSenderRequest.Builder(r.getPendingIntent().getIntentSender()).build());
                    } catch (Exception e) {
                        pending = null;
                        call.reject("Couldn't open Google sign-in: " + e.getMessage());
                    }
                } else {
                    resolve(call, r);
                }
            })
            .addOnFailureListener(e -> {
                String code = e instanceof ApiException ? " (" + ((ApiException) e).getStatusCode() + ")" : "";
                call.reject("Google sign-in failed" + code + ": " + e.getMessage());
            });
    }

    private void resolve(PluginCall call, AuthorizationResult r) {
        String t = r.getAccessToken();
        if (t == null) { call.reject("No access token"); return; }
        JSObject o = new JSObject();
        o.put("accessToken", t);
        call.resolve(o);
    }

    /** Forget a token on this phone (when leaving family sharing). */
    @PluginMethod
    public void clearToken(PluginCall call) {
        String t = call.getString("token");
        new Thread(() -> {
            try { if (t != null) GoogleAuthUtil.clearToken(getContext(), t); } catch (Exception ignored) { }
            call.resolve();
        }).start();
    }
}
