package de.pasci.geld;

import android.content.Intent;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import com.getcapacitor.BridgeActivity;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShareInPlugin.class);
        registerPlugin(BonOcrPlugin.class);
        registerPlugin(GeldWidgetPlugin.class);
        registerPlugin(AppPrivacyPlugin.class);
        registerPlugin(HomeWallpaperPlugin.class);
        super.onCreate(savedInstanceState);
        AppPrivacyPlugin.apply(this, AppPrivacyPlugin.isOn(this));
        readShared(getIntent());
        fromWidget(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        readShared(intent);
        fromWidget(intent);
    }

    /** Beim Antippen des Widgets meldet der Launcher dessen Position: damit sitzt das Milchglas genau. */
    private void fromWidget(Intent intent) {
        if (intent == null || !intent.hasExtra(GeldWidget.EXTRA_WIDGET)) return;
        int id = intent.getIntExtra(GeldWidget.EXTRA_WIDGET, -1);
        Rect r = intent.getSourceBounds();
        if (id < 0 || r == null) return;
        int[] part = intent.getIntArrayExtra(GeldWidget.EXTRA_PART);
        if (part != null && part.length == 4) { // nur ein Feld angetippt: daraus das ganze Widget ausrechnen
            int pw = r.width(), ph = r.height(), l = r.left - part[0] * pw, t = r.top - part[1] * ph;
            r = new Rect(l, t, l + part[2] * pw, t + part[3] * ph);
        }
        WidgetGlass.saveBounds(this, id, r);
        new Thread(() -> GeldWidget.updateAll(getApplicationContext())).start();
    }

    /** „Teilen → Geld“: Bild lesen und als data-URL bereitlegen (die App holt es beim Öffnen ab) */
    private void readShared(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String type = intent.getType();
        if (type == null || !type.startsWith("image/")) return;
        Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (uri == null) return;
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > 15 * 1024 * 1024) return; // zu groß
            }
            ShareInPlugin.pending = "data:" + type + ";base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) {
            // nicht lesbar → ignorieren
        }
        intent.setAction(Intent.ACTION_MAIN);
    }
}
