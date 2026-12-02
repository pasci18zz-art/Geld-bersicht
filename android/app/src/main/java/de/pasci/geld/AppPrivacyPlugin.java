package de.pasci.geld;

import android.app.Activity;
import android.content.Context;
import android.os.Build;
import android.view.WindowManager;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Vorschaubild in „Zuletzt verwendet“ verdecken, damit dort kein Kontostand zu sehen ist. */
@CapacitorPlugin(name = "AppPrivacy")
public class AppPrivacyPlugin extends Plugin {
    static final String PREFS = "geld_privacy";

    static boolean isOn(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("recents", true); }

    /** Ab Android 13 nur das Vorschaubild ausblenden (Screenshots gehen weiter), davor das ganze Fenster schützen. */
    static void apply(Activity a, boolean on) {
        if (a == null) return;
        if (Build.VERSION.SDK_INT >= 33) {
            a.setRecentsScreenshotEnabled(!on);
        } else if (on) {
            a.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        } else {
            a.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
    }

    @PluginMethod
    public void setHidden(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", true));
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("recents", on).apply();
        final Activity a = getActivity();
        if (a != null) a.runOnUiThread(() -> apply(a, on));
        call.resolve();
    }
}
