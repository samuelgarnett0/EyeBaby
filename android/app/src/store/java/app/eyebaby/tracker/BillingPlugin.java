package app.eyebaby.tracker;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * EveryCoo Pro through Google Play Billing (Billing Library 8): one non-consumable product, "pro_lifetime".
 * No server: Play itself is the record of who owns Pro, so the app asks Play on launch, on resume and on
 * "Restore purchase". Promo codes redeemed in the Play Store show up the same way.
 */
@CapacitorPlugin(name = "Billing")
public class BillingPlugin extends Plugin implements PurchasesUpdatedListener {
    static final String PRODUCT = "pro_lifetime";

    private BillingClient client;
    private ProductDetails details;
    private final List<Object[]> waiting = new ArrayList<>();   // {PluginCall, Runnable}
    private boolean connecting = false;

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    /** Runs then() once connected to Play, or fails the call. */
    private void ready(PluginCall call, Runnable then) {
        if (client.isReady()) { then.run(); return; }
        synchronized (waiting) {
            waiting.add(new Object[] { call, then });
            if (connecting) return;
            connecting = true;
        }
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(BillingResult r) {
                List<Object[]> todo;
                synchronized (waiting) { todo = new ArrayList<>(waiting); waiting.clear(); connecting = false; }
                boolean ok = r.getResponseCode() == BillingClient.BillingResponseCode.OK;
                for (Object[] t : todo) {
                    if (ok) ((Runnable) t[1]).run();
                    else ((PluginCall) t[0]).reject(text(r), String.valueOf(r.getResponseCode()));
                }
            }
            @Override public void onBillingServiceDisconnected() {
                List<Object[]> todo;
                synchronized (waiting) { todo = new ArrayList<>(waiting); waiting.clear(); connecting = false; }
                for (Object[] t : todo) ((PluginCall) t[0]).reject("Couldn't reach Google Play", "disconnected");
            }
        });
    }

    private static String text(BillingResult r) {
        String m = r.getDebugMessage();
        return (m == null || m.isEmpty()) ? "Google Play billing error " + r.getResponseCode() : m;
    }

    @PluginMethod
    public void info(PluginCall call) {
        JSObject o = new JSObject();
        o.put("debug", BuildConfig.DEBUG);
        o.put("product", PRODUCT);
        call.resolve(o);
    }

    private void loadDetails(PluginCall call, Runnable then) {
        if (details != null) { then.run(); return; }
        QueryProductDetailsParams p = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build()))
            .build();
        client.queryProductDetailsAsync(p, (r, res) -> {
            List<ProductDetails> list = res == null ? null : res.getProductDetailsList();
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK || list == null || list.isEmpty()) {
                call.reject(r.getResponseCode() == BillingClient.BillingResponseCode.OK ? "Pro isn't available in the Play Store yet" : text(r), "unavailable");
                return;
            }
            details = list.get(0);
            then.run();
        });
    }

    /** The price as Play shows it in the user's currency, e.g. "£9.99". */
    @PluginMethod
    public void product(PluginCall call) {
        ready(call, () -> loadDetails(call, () -> {
            JSObject o = new JSObject();
            ProductDetails.OneTimePurchaseOfferDetails offer = details.getOneTimePurchaseOfferDetails();
            o.put("price", offer == null ? null : offer.getFormattedPrice());
            o.put("title", details.getName());
            call.resolve(o);
        }));
    }

    private PluginCall buying;

    @PluginMethod
    public void buy(PluginCall call) {
        ready(call, () -> loadDetails(call, () -> getActivity().runOnUiThread(() -> {
            BillingFlowParams p = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                    BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details).build()))
                .build();
            BillingResult r = client.launchBillingFlow(getActivity(), p);
            if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) { bridge.saveCall(call); buying = call; }
            else if (r.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) restoreInto(call);
            else call.reject(text(r), String.valueOf(r.getResponseCode()));
        })));
    }

    /** Asks Play which purchases this Google account owns ("Restore purchase", launch, resume, promo codes). */
    @PluginMethod
    public void restore(PluginCall call) {
        ready(call, () -> restoreInto(call));
    }

    private void restoreInto(PluginCall call) {
        client.queryPurchasesAsync(
            QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
            (r, purchases) -> {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject(text(r), String.valueOf(r.getResponseCode())); return; }
                call.resolve(summarise(purchases));
            });
    }

    /** Owned / pending for pro_lifetime, acknowledging new purchases (Play refunds them after 3 days otherwise). */
    private JSObject summarise(List<Purchase> purchases) {
        boolean owned = false, pending = false;
        if (purchases != null) {
            for (Purchase p : purchases) {
                if (!p.getProducts().contains(PRODUCT)) continue;
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    owned = true;
                    if (!p.isAcknowledged()) {
                        client.acknowledgePurchase(
                            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(),
                            ack -> {});
                    }
                } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                    pending = true;
                }
            }
        }
        JSObject o = new JSObject();
        o.put("owned", owned);
        o.put("pending", pending);
        return o;
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> purchases) {
        PluginCall call = buying;
        buying = null;
        int code = r.getResponseCode();
        JSObject o = code == BillingClient.BillingResponseCode.OK ? summarise(purchases) : new JSObject();
        if (code == BillingClient.BillingResponseCode.OK) notifyListeners("purchase", o);
        if (call == null) return;
        if (code == BillingClient.BillingResponseCode.OK) call.resolve(o);
        else if (code == BillingClient.BillingResponseCode.USER_CANCELED) { o.put("cancelled", true); call.resolve(o); }
        else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) restoreInto(call);
        else call.reject(text(r), String.valueOf(code));
        bridge.releaseCall(call);
    }
}
