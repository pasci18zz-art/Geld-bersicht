package de.pasci.geld;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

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
