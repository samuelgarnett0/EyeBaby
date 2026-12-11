package app.eyebaby.tracker;

import com.getcapacitor.BridgeActivity;

/** Plugins only the Play Store app has: the store marker and Google Play Billing. */
final class FlavorSetup {
    private FlavorSetup() {}
    static void register(BridgeActivity a) {
        a.registerPlugin(StoreBuildPlugin.class);
        a.registerPlugin(BillingPlugin.class);
    }
}
