package app.eyebaby.tracker;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;

/**
 * Checks a friend's "thank-you token" for a referral, with no server.
 *
 * The friend's phone makes a key inside its secure hardware and asks Android to attest it. The
 * attestation is a certificate chain signed by Google's attestation root, and it records – in a way the
 * app itself can't fake – which app asked (package name and signing certificate), whether the key really
 * lives in secure hardware, whether the phone is unmodified (locked bootloader, verified boot), and a
 * "challenge" the app chose. We set that challenge to a hash of the inviter's code and the friend's
 * Android ID, so a token only counts for the person who invited them, once per phone.
 *
 * Plain Java (no Android classes) so it can be tested on a computer.
 */
public final class ReferralVerify {
    private ReferralVerify() {}

    /** Google's hardware attestation roots (SubjectPublicKeyInfo, DER, base64): RSA root and EC "Key Attestation CA1". */
    public static final String[] GOOGLE_ROOTS = {
        "MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAr7bHgiuxpwHsK7Qui8xUFmOr75gvMsd/dTEDDJdSSxtf6An7xyqpRR90PL2abxM1dEqlXnf2tqw1Ne4Xwl5jlRfdnJLmN0pTy/4lj4/7tv0Sk3iiKkypnEUtR6WfMgH0QZfKHM1+di+y9TFRtv6y//0rb+T+W8a9nsNL/ggjnar86461qO0rOs2cXjp3kOG1FEJ5MVmFmBGtnrKpa73XpXyTqRxB/M0n1n/W9nGqC4FSYa04T6N5RIZGBN2z2MT5IKGbFlbC8UrW0DxW7AYImQQcHtGl/m00QLVWutHQoVJYnFPlXTcHYvASLu+RhhsbDmxMgJJ0mcDpvsC4PjvB+TxywElgS70vE0XmLD+OJtvsBslHZvPBKCOdT0MS+tgSOIfga+z1Z1g7+DVagf7quvmag8jfPioyKvxnK/EgsTUVi2ghzq8wm27ud/mIM7AY2qEORR8Go3TVB4HzWQgpZrt3i5MIlCaY504LzSRiigHCzAPlHws+W0rB5N+er5/2pJKnfBSDiCiFAVtCLOZ7gLiMm0jhO2B6tUXHI/+MRPjy02i59lINMRRev56GKtcd9qO/0kUJWdZTdA2XoS82ixPvZtXQpUpuL12ab+9EaDK8Z4RHJYYfCT3Q5vNAXaiWQ+8PTWm2QgBR/bkwSWc+NpUFgNPN9PvQi8WEg5UmAGMCAwEAAQ==",
        "MHYwEAYHKoZIzj0CAQYFK4EEACIDYgAEI9ojcU7fPlsFCjxy6IRqzgeOoK0b+YsV9FPQywiyw8EQRTkJ9u3qwfnI4DGoSLlBqClTXJfgfCcZvs60FikNMHnu4fkRzObfgDkU2KNXezT9/RQ+XvNslxPHrHCowhGr",
    };
    static final String OID = "1.3.6.1.4.1.11129.2.1.17";

    public static final class Result {
        public final boolean ok; public final String reason;
        Result(boolean ok, String reason) { this.ok = ok; this.reason = reason; }
    }

    public static byte[] challenge(String code, String androidId) throws Exception {
        return MessageDigest.getInstance("SHA-256").digest(("everycoo-referral-v1|" + code + "|" + androidId).getBytes(StandardCharsets.UTF_8));
    }

    /**
     * @param chainB64   the token's certificates, leaf first
     * @param packages   package names allowed to have made it
     * @param digests    SHA-256 digests of signing certificates allowed to have made it
     * @param roots      trusted root public keys (normally GOOGLE_ROOTS; tests pass their own)
     * @param needLocked require a locked bootloader and verified boot
     */
    public static Result verify(List<String> chainB64, String code, String androidId, List<String> packages,
                                List<byte[]> digests, String[] roots, boolean needLocked) {
        try {
            if (chainB64 == null || chainB64.size() < 2) return new Result(false, "incomplete");
            CertificateFactory cf = CertificateFactory.getInstance("X.509");
            List<X509Certificate> chain = new ArrayList<>();
            for (String b : chainB64) chain.add((X509Certificate) cf.generateCertificate(new ByteArrayInputStream(Base64.getDecoder().decode(b))));
            // each certificate is signed by the next
            for (int i = 0; i < chain.size() - 1; i++) chain.get(i).verify(chain.get(i + 1).getPublicKey());
            X509Certificate top = chain.get(chain.size() - 1);
            top.verify(top.getPublicKey());
            byte[] topKey = top.getPublicKey().getEncoded();
            boolean trusted = false;
            for (String r : roots) if (Arrays.equals(topKey, Base64.getDecoder().decode(r))) trusted = true;
            if (!trusted) return new Result(false, "untrusted");

            // the attestation record sits in the first certificate that carries it (the key's own)
            byte[] ext = null;
            for (X509Certificate c : chain) { ext = c.getExtensionValue(OID); if (ext != null) break; }
            if (ext == null) return new Result(false, "no-attestation");
            Der kd = Der.read(Der.read(ext, 0).value, 0);        // OCTET STRING wrapping the KeyDescription SEQUENCE
            List<Der> f = kd.children();
            if (f.size() < 8) return new Result(false, "bad-record");
            int secLevel = f.get(1).intValue();
            if (secLevel != 1 && secLevel != 2) return new Result(false, "software-key");   // TEE or StrongBox only
            if (!Arrays.equals(f.get(4).value, challenge(code, androidId))) return new Result(false, "wrong-code");

            List<Der> sw = f.get(6).children(), hw = f.get(7).children();
            byte[] appId = find(sw, 709);
            if (appId == null) appId = find(hw, 709);
            if (appId == null) return new Result(false, "no-app-id");
            Der app = Der.read(Der.read(appId, 0).value, 0);    // [709] EXPLICIT OCTET STRING → AttestationApplicationId
            List<Der> parts = app.children();
            boolean pkgOk = false, sigOk = false;
            for (Der info : parts.get(0).children()) {
                String name = new String(info.children().get(0).value, StandardCharsets.UTF_8);
                if (packages.contains(name)) pkgOk = true;
            }
            for (Der d : parts.get(1).children()) for (byte[] want : digests) if (Arrays.equals(d.value, want)) sigOk = true;
            if (!pkgOk) return new Result(false, "other-app");
            if (!sigOk) return new Result(false, "modified-app");

            if (needLocked) {
                byte[] rot = find(hw, 704);
                if (rot == null) return new Result(false, "no-boot-state");
                List<Der> r = Der.read(rot, 0).children();
                boolean locked = r.get(1).value.length > 0 && r.get(1).value[0] != 0;
                int boot = r.get(2).intValue();
                if (!locked || boot != 0) return new Result(false, "unlocked-phone");
            }
            return new Result(true, "ok");
        } catch (Exception e) {
            return new Result(false, "unreadable");
        }
    }

    /** Value (the content of the EXPLICIT tag) of a context-specific tag in an AuthorizationList. */
    static byte[] find(List<Der> list, int tag) {
        for (Der d : list) if (d.cls == 2 && d.tag == tag) return d.value;
        return null;
    }

    /** Just enough DER to walk the attestation record. */
    static final class Der {
        int cls, tag; boolean constructed; byte[] value;

        static Der read(byte[] b, int off) { return readAt(b, new int[]{off}); }

        static Der readAt(byte[] b, int[] pos) {
            int p = pos[0];
            Der d = new Der();
            int t = b[p++] & 0xff;
            d.cls = t >> 6;
            d.constructed = (t & 0x20) != 0;
            int tag = t & 0x1f;
            if (tag == 0x1f) {
                tag = 0;
                int x;
                do { x = b[p++] & 0xff; tag = (tag << 7) | (x & 0x7f); } while ((x & 0x80) != 0);
            }
            d.tag = tag;
            int len = b[p++] & 0xff;
            if ((len & 0x80) != 0) {
                int n = len & 0x7f; len = 0;
                for (int i = 0; i < n; i++) len = (len << 8) | (b[p++] & 0xff);
            }
            d.value = Arrays.copyOfRange(b, p, p + len);
            pos[0] = p + len;
            return d;
        }

        List<Der> children() {
            List<Der> out = new ArrayList<>();
            int[] pos = {0};
            while (pos[0] < value.length) out.add(readAt(value, pos));
            return out;
        }

        int intValue() {
            int v = 0;
            for (byte x : value) v = (v << 8) | (x & 0xff);
            return v;
        }
    }
}
