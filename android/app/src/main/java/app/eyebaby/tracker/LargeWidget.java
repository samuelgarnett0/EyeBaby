package app.eyebaby.tracker;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

/** Bigger widget: eight quick-log buttons plus the latest feed, nappy and sleep. */
public class LargeWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context ctx, AppWidgetManager m, int[] ids) {
        for (int id : ids) WidgetRenderer.render(ctx, m, id, true);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager m, int id, Bundle options) {
        WidgetRenderer.render(ctx, m, id, true);
    }
}
