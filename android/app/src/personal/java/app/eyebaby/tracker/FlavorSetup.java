package app.eyebaby.tracker;

import com.getcapacitor.BridgeActivity;

/** Plugins only the personal (sideloaded) app has: the GitHub self-updater. */
final class FlavorSetup {
    private FlavorSetup() {}
    static void register(BridgeActivity a) {
        a.registerPlugin(UpdaterPlugin.class);
    }
}
