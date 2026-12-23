package de.pasci.geld;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.util.Calendar;

/** Die App schickt hier ihre Widget-Daten und das Hintergrundbild für das Milchglas. */
@CapacitorPlugin(name = "GeldWidget")
public class GeldWidgetPlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String data = call.getString("data");
        final Context ctx = getContext().getApplicationContext();
        if (data != null) WidgetData.save(ctx, data);
        new Thread(() -> GeldWidget.updateAll(ctx)).start();
        call.resolve();
    }

    /** Vorschau aller Widgets mit den echten Zahlen (für „Widget hinzufügen“ in den Einstellungen) */
    @PluginMethod
    public void previews(PluginCall call) {
        final Context ctx = getContext().getApplicationContext();
        new Thread(() -> {
            JSObject out = new JSObject();
            try {
                JSONObject d = WidgetData.load(ctx);
                Calendar now = Calendar.getInstance();
                for (int i = 0; i < GeldWidget.KINDS.length; i++) {
                    String k = GeldWidget.KINDS[i];
                    Bitmap b = WidgetDraw.render(k, d, 320, "neu".equals(k) ? 88 : 180, 2f, null, WidgetData.dark(ctx, d), WidgetData.hiddenUntil(d, now), WidgetData.icons(ctx, d, k), now);
                    ByteArrayOutputStream o = new ByteArrayOutputStream();
                    b.compress(Bitmap.CompressFormat.PNG, 100, o);
                    out.put(k, "data:image/png;base64," + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP));
                }
                call.resolve(out);
            } catch (Throwable e) {
                call.reject("Vorschau nicht möglich");
            }
        }).start();
    }

    /** Android fragt dann selbst, ob das Widget auf den Startbildschirm soll. */
    @PluginMethod
    public void pin(PluginCall call) {
        String kind = call.getString("kind", "konto");
        JSObject out = new JSObject();
        boolean ok = false;
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(getContext());
            if (Build.VERSION.SDK_INT >= 26 && mgr.isRequestPinAppWidgetSupported()) {
                for (int i = 0; i < GeldWidget.KINDS.length; i++) {
                    if (GeldWidget.KINDS[i].equals(kind)) ok = mgr.requestPinAppWidget(new ComponentName(getContext(), GeldWidget.CLASSES[i]), null, null);
                }
            }
        } catch (Exception ignored) {}
        out.put("ok", ok);
        call.resolve(out);
    }

    @PluginMethod
    public void setGlass(PluginCall call) {
        final String data = call.getString("data", "");
        final Context ctx = getContext().getApplicationContext();
        new Thread(() -> {
            try {
                if (data == null || data.isEmpty()) {
                    WidgetGlass.clearPicked(ctx);
                } else {
                    int comma = data.indexOf(',');
                    byte[] bytes = Base64.decode(comma >= 0 ? data.substring(comma + 1) : data, Base64.DEFAULT);
                    Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                    if (bmp == null) { call.reject("Bild nicht lesbar"); return; }
                    WidgetGlass.savePicked(ctx, bmp);
                }
                GeldWidget.updateAll(ctx);
                call.resolve();
            } catch (Exception e) {
                call.reject("Bild konnte nicht gespeichert werden");
            }
        }).start();
    }
}
