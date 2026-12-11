package app.eyebaby.tracker;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(FileInboxPlugin.class);
        registerPlugin(SleepSoundPlugin.class);
        registerPlugin(CoverScreenPlugin.class);
        registerPlugin(InviteReferrerPlugin.class);
        registerPlugin(ReferralTokenPlugin.class);
        registerPlugin(ClockAlarmPlugin.class);
        registerPlugin(DriveAuthPlugin.class);
        registerPlugin(ScreenPlugin.class);
        FlavorSetup.register(this);   // personal: self-updater · store: Play Billing, no updater
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        FileInboxPlugin.receive(this, getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        FileInboxPlugin.receive(this, intent);
    }
}
