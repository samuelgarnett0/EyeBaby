package app.eyebaby.tracker;

import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Registered only in the "store" build, so the web app can tell it's the Play Store version. */
@CapacitorPlugin(name = "StoreBuild")
public class StoreBuildPlugin extends Plugin {}
