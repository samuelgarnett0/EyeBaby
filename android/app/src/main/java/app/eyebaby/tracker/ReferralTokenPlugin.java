package app.eyebaby.tracker;

import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.security.spec.ECGenParameterSpec;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;

/** Referral thank-you tokens: made on the friend's phone, checked on the inviter's (see ReferralVerify). */
@CapacitorPlugin(name = "ReferralToken")
public class ReferralTokenPlugin extends Plugin {
    private static final List<String> PACKAGES = Arrays.asList("app.eyebaby.tracker", "app.eyebaby.tracker.store");

    private String androidId() {
        String id = Settings.Secure.getString(getContext().getContentResolver(), Settings.Secure.ANDROID_ID);
        return id == null ? "" : id;
    }

    @PluginMethod
    public void create(PluginCall call) {
        String code = call.getString("code", "");
        try {
            String aid = androidId();
            String alias = "everycoo-referral";
            KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if (ks.containsAlias(alias)) ks.deleteEntry(alias);
            KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore");
            g.initialize(new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .setAttestationChallenge(ReferralVerify.challenge(code, aid))
                .build());
            g.generateKeyPair();
            Certificate[] chain = ks.getCertificateChain(alias);
            if (chain == null || chain.length < 2) { call.reject("This phone can't make a token (no secure hardware)."); return; }
            JSArray arr = new JSArray();
            for (Certificate c : chain) arr.put(Base64.getEncoder().encodeToString(c.getEncoded()));
            JSObject r = new JSObject();
            r.put("aid", aid);
            r.put("chain", arr);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("This phone couldn't make a token: " + e.getMessage());
        }
    }

    @PluginMethod
    public void verify(PluginCall call) {
        String code = call.getString("code", "");
        String aid = call.getString("aid", "");
        JSObject r = new JSObject();
        try {
            if (aid.isEmpty() || aid.equals(androidId())) { r.put("ok", false); r.put("reason", "same-phone"); call.resolve(r); return; }
            List<String> chain = new ArrayList<>();
            JSArray arr = call.getArray("chain");
            for (int i = 0; i < arr.length(); i++) chain.add(arr.getString(i));
            ReferralVerify.Result v = ReferralVerify.verify(chain, code, aid, PACKAGES, signingDigests(), ReferralVerify.GOOGLE_ROOTS, true);
            r.put("ok", v.ok);
            r.put("reason", v.reason);
        } catch (Exception e) {
            r.put("ok", false);
            r.put("reason", "unreadable");
        }
        call.resolve(r);
    }

    /** SHA-256 of this app's own signing certificate(s): a token must come from the same, unmodified app. */
    @SuppressWarnings("deprecation")
    private List<byte[]> signingDigests() throws Exception {
        PackageManager pm = getContext().getPackageManager();
        String pkg = getContext().getPackageName();
        Signature[] sigs;
        if (Build.VERSION.SDK_INT >= 28) {
            PackageInfo pi = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
            sigs = pi.signingInfo.hasMultipleSigners() ? pi.signingInfo.getApkContentsSigners() : pi.signingInfo.getSigningCertificateHistory();
        } else {
            sigs = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures;
        }
        List<byte[]> out = new ArrayList<>();
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        for (Signature s : sigs) out.add(md.digest(s.toByteArray()));
        return out;
    }
}
