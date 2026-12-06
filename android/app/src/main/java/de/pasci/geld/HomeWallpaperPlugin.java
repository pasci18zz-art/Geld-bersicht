package de.pasci.geld;

import android.app.Activity;
import android.app.WallpaperManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.BitmapDrawable;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.Settings;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;

/**
 * Das Hintergrundbild vom Startbildschirm als Hintergrund in der App.
 * Android gibt es ab Version 11 nur heraus, wenn die App „Zugriff auf alle Dateien“ hat –
 * deshalb fragt die App danach und liest damit ausschließlich das Hintergrundbild.
 */
@CapacitorPlugin(name = "HomeWallpaper")
public class HomeWallpaperPlugin extends Plugin {
    private static boolean allowed() {
        return Build.VERSION.SDK_INT < 30 || Environment.isExternalStorageManager();
    }

    @PluginMethod
    public void get(final PluginCall call) {
        final Context ctx = getContext().getApplicationContext();
        new Thread(() -> {
            JSObject ret = new JSObject();
            if (!allowed()) {
                ret.put("need", "permission");
            } else {
                try {
                    Drawable d = WallpaperManager.getInstance(ctx).getDrawable();
                    if (d == null) ret.put("error", "live");
                    else ret.put("data", toData(d));
                } catch (SecurityException e) {
                    ret.put("need", "permission");
                } catch (Throwable e) {
                    ret.put("error", String.valueOf(e.getMessage()));
                }
            }
            if (!ret.has("data") && new File(ctx.getFilesDir(), "glass_wallpaper.jpg").exists()) ret.put("widget", true);
            call.resolve(ret);
        }).start();
    }

    /** Das Bild, das schon fürs Glas im Widget gewählt wurde */
    @PluginMethod
    public void fromWidget(final PluginCall call) {
        final Context ctx = getContext().getApplicationContext();
        new Thread(() -> {
            File f = new File(ctx.getFilesDir(), "glass_wallpaper.jpg");
            Bitmap bmp = f.exists() ? BitmapFactory.decodeFile(f.getAbsolutePath()) : null;
            if (bmp == null) { call.reject("kein Bild"); return; }
            JSObject ret = new JSObject();
            ret.put("data", encode(bmp));
            call.resolve(ret);
        }).start();
    }

    @PluginMethod
    public void openSettings(PluginCall call) {
        Activity a = getActivity();
        if (a == null) { call.reject("keine Activity"); return; }
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                a.startActivity(new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION, Uri.parse("package:" + a.getPackageName())));
            } else {
                a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName())));
            }
        } catch (Exception e) {
            try {
                if (Build.VERSION.SDK_INT >= 30) a.startActivity(new Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION));
            } catch (Exception e2) { call.reject("geht nicht"); return; }
        }
        call.resolve();
    }

    private static String toData(Drawable d) {
        Bitmap bmp = null;
        if (d instanceof BitmapDrawable) bmp = ((BitmapDrawable) d).getBitmap();
        if (bmp == null) {
            int w = d.getIntrinsicWidth(); int h = d.getIntrinsicHeight();
            if (w <= 0 || h <= 0) { w = 1080; h = 2340; }
            float sc = Math.min(1f, 1440f / Math.max(w, h));
            w = Math.max(1, Math.round(w * sc)); h = Math.max(1, Math.round(h * sc));
            bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(bmp);
            d.setBounds(0, 0, w, h);
            d.draw(c);
        }
        return encode(bmp);
    }

    private static String encode(Bitmap bmp) {
        float sc = Math.min(1f, 1440f / Math.max(bmp.getWidth(), bmp.getHeight()));
        if (sc < 1f) bmp = Bitmap.createScaledBitmap(bmp, Math.max(1, Math.round(bmp.getWidth() * sc)), Math.max(1, Math.round(bmp.getHeight() * sc)), true);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        bmp.compress(Bitmap.CompressFormat.JPEG, 86, out);
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }
}
