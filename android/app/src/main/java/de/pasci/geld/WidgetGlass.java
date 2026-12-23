package de.pasci.geld;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffXfermode;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.WindowManager;

import java.io.File;
import java.io.FileOutputStream;

/**
 * Milchglas für das Widget (wie im F1 Manager). Android kann hinter Widgets nicht weichzeichnen, deshalb:
 * das gewählte Hintergrundbild auf Bildschirmgröße bringen, weichzeichnen, den Ausschnitt hinter dem
 * Widget herausschneiden und als Bild unter das Widget legen. Die genaue Position meldet der Launcher,
 * sobald man das Widget einmal antippt.
 */
final class WidgetGlass {
    private static final int SCALE = 4;   // auf 1/4 verkleinert weichzeichnen = schnell
    private static final int RADIUS = 9;  // ≈ 36 px Unschärfe auf dem Bildschirm
    private static final String PICKED = "glass_wallpaper.jpg";
    private static final String BLUR = "glass_blur.png";

    private WidgetGlass() {}

    static boolean hasPicked(Context ctx) { return new File(ctx.getFilesDir(), PICKED).exists(); }

    static void savePicked(Context ctx, Bitmap bmp) throws Exception {
        try (FileOutputStream out = new FileOutputStream(new File(ctx.getFilesDir(), PICKED))) {
            bmp.compress(Bitmap.CompressFormat.JPEG, 88, out);
        }
        WidgetData.prefs(ctx).edit().putString("glass_sig", "").apply();
    }

    static void clearPicked(Context ctx) {
        new File(ctx.getFilesDir(), PICKED).delete();
        new File(ctx.getFilesDir(), BLUR).delete();
        WidgetData.prefs(ctx).edit().putString("glass_sig", "").apply();
    }

    static void saveBounds(Context ctx, int id, Rect r) {
        if (r == null || r.width() <= 0) return;
        WidgetData.prefs(ctx).edit().putString("bounds_" + id, r.left + "," + r.top + "," + r.right + "," + r.bottom).apply();
    }

    static void forget(Context ctx, int id) { WidgetData.prefs(ctx).edit().remove("bounds_" + id).remove("opt_" + id).apply(); }

    /** Größe geändert: die gemerkte Stelle stimmt nicht mehr (bis zum nächsten Antippen gilt wieder die Größe vom Launcher). */
    static void resized(Context ctx, int id, Bundle o) {
        if (o == null) return;
        String sig = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) + "x" + o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
        String old = WidgetData.prefs(ctx).getString("opt_" + id, null);
        if (old != null && !old.equals(sig)) forget(ctx, id);
        WidgetData.prefs(ctx).edit().putString("opt_" + id, sig).apply();
    }

    static Rect boundsOf(Context ctx, int id) {
        String b = WidgetData.prefs(ctx).getString("bounds_" + id, null);
        if (b == null) return null;
        try {
            String[] p = b.split(",");
            return new Rect(Integer.parseInt(p[0]), Integer.parseInt(p[1]), Integer.parseInt(p[2]), Integer.parseInt(p[3]));
        } catch (Exception e) { return null; }
    }

    private static Rect bounds(Context ctx, int id, int sw, int sh) {
        Rect r = boundsOf(ctx, id);
        if (r != null) return r;
        // Noch unbekannt: Größe aus den Widget-Optionen, Position grob oben in der Mitte
        Bundle o = AppWidgetManager.getInstance(ctx).getAppWidgetOptions(id);
        float dens = ctx.getResources().getDisplayMetrics().density;
        int w = Math.round(o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 300) * dens);
        int h = Math.round(o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 160) * dens);
        int l = (sw - w) / 2, t = sh / 3 - h / 2;
        return new Rect(l, t, l + w, t + h);
    }

    @SuppressWarnings("deprecation")
    private static int[] screen(Context ctx) {
        DisplayMetrics m = new DisplayMetrics();
        WindowManager wm = (WindowManager) ctx.getSystemService(Context.WINDOW_SERVICE);
        wm.getDefaultDisplay().getRealMetrics(m);
        int w = Math.min(m.widthPixels, m.heightPixels), h = Math.max(m.widthPixels, m.heightPixels);
        return new int[] { w, h };
    }

    /** Weichgezeichneter Bildschirm in 1/4 Größe, zwischengespeichert. */
    private static Bitmap blurredScreen(Context ctx) {
        File f = new File(ctx.getFilesDir(), PICKED);
        if (!f.exists()) return null;
        int[] s = screen(ctx);
        String sig = f.lastModified() + "|" + s[0] + "x" + s[1];
        File cache = new File(ctx.getFilesDir(), BLUR);
        if (sig.equals(WidgetData.prefs(ctx).getString("glass_sig", "")) && cache.exists()) {
            Bitmap b = BitmapFactory.decodeFile(cache.getAbsolutePath());
            if (b != null) return b;
        }
        BitmapFactory.Options op = new BitmapFactory.Options();
        op.inSampleSize = 2;
        Bitmap src = BitmapFactory.decodeFile(f.getAbsolutePath(), op);
        if (src == null) return null;
        int w = Math.max(1, s[0] / SCALE), h = Math.max(1, s[1] / SCALE);
        Bitmap small = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(small);
        float sc = Math.max((float) w / src.getWidth(), (float) h / src.getHeight()); // wie der Launcher: füllen, mittig
        int dw = Math.round(src.getWidth() * sc), dh = Math.round(src.getHeight() * sc);
        int dx = (w - dw) / 2, dy = (h - dh) / 2;
        c.drawBitmap(src, null, new Rect(dx, dy, dx + dw, dy + dh), new Paint(Paint.FILTER_BITMAP_FLAG));
        boxBlur(small, RADIUS);
        boxBlur(small, RADIUS);
        boxBlur(small, RADIUS);
        try (FileOutputStream out = new FileOutputStream(cache)) {
            small.compress(Bitmap.CompressFormat.PNG, 100, out);
            WidgetData.prefs(ctx).edit().putString("glass_sig", sig).apply();
        } catch (Exception ignored) {}
        return small;
    }

    /** Glas-Bild für ein Widget (abgerundet, getönt, mit Glanz und feinem Rand) oder null. */
    static Bitmap render(Context ctx, int id, boolean dark, float radiusDp) {
        try {
            Bitmap scr = blurredScreen(ctx);
            if (scr == null) return null;
            int[] s = screen(ctx);
            Rect b = bounds(ctx, id, s[0], s[1]);
            Rect src = new Rect(b.left / SCALE, b.top / SCALE, b.right / SCALE, b.bottom / SCALE);
            if (!src.intersect(0, 0, scr.getWidth(), scr.getHeight()) || src.width() <= 1 || src.height() <= 1) return null;
            float dens = ctx.getResources().getDisplayMetrics().density;
            int ow = Math.max(2, b.width() / 2), oh = Math.max(2, b.height() / 2);
            Bitmap out = Bitmap.createBitmap(ow, oh, Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(out);
            float r = radiusDp * dens / 2;
            RectF all = new RectF(0, 0, ow, oh);
            Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
            c.drawRoundRect(all, r, r, p);
            p.setXfermode(new PorterDuffXfermode(PorterDuff.Mode.SRC_IN));
            c.drawBitmap(scr, src, all, p);
            p.setXfermode(null);
            // Tönung wie die Karten in der App (grünlich-weiß bzw. dunkel)
            p.setColor(dark ? 0x990F1A14 : 0xA6F2FAF5);
            c.drawRoundRect(all, r, r, p);
            // Glanz von oben
            p.setShader(new LinearGradient(0, 0, 0, oh * 0.6f, dark ? 0x22FFFFFF : 0x40FFFFFF, 0x00FFFFFF, Shader.TileMode.CLAMP));
            c.drawRoundRect(all, r, r, p);
            p.setShader(null);
            // feiner Rand
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(Math.max(1f, dens / 2));
            p.setColor(dark ? 0x2EFFFFFF : 0xC0FFFFFF);
            c.drawRoundRect(new RectF(0.5f, 0.5f, ow - 0.5f, oh - 0.5f), r, r, p);
            return out;
        } catch (Throwable e) {
            return null;
        }
    }

    private static void boxBlur(Bitmap bmp, int rad) {
        int w = bmp.getWidth(), h = bmp.getHeight();
        int[] px = new int[w * h], tmp = new int[w * h];
        bmp.getPixels(px, 0, w, 0, 0, w, h);
        pass(px, tmp, w, h, rad, true);
        pass(tmp, px, w, h, rad, false);
        bmp.setPixels(px, 0, w, 0, 0, w, h);
    }

    private static void pass(int[] in, int[] out, int w, int h, int rad, boolean horiz) {
        int len = horiz ? w : h, lines = horiz ? h : w, div = rad * 2 + 1;
        for (int l = 0; l < lines; l++) {
            int ta = 0, tr = 0, tg = 0, tb = 0;
            for (int i = -rad; i <= rad; i++) {
                int c = in[idx(l, clampI(i, len), w, horiz)];
                ta += c >>> 24; tr += (c >> 16) & 255; tg += (c >> 8) & 255; tb += c & 255;
            }
            for (int i = 0; i < len; i++) {
                out[idx(l, i, w, horiz)] = ((ta / div) << 24) | ((tr / div) << 16) | ((tg / div) << 8) | (tb / div);
                int add = in[idx(l, clampI(i + rad + 1, len), w, horiz)], rem = in[idx(l, clampI(i - rad, len), w, horiz)];
                ta += (add >>> 24) - (rem >>> 24);
                tr += ((add >> 16) & 255) - ((rem >> 16) & 255);
                tg += ((add >> 8) & 255) - ((rem >> 8) & 255);
                tb += (add & 255) - (rem & 255);
            }
        }
    }

    private static int clampI(int v, int len) { return v < 0 ? 0 : (v >= len ? len - 1 : v); }
    private static int idx(int line, int i, int w, boolean horiz) { return horiz ? line * w + i : i * w + line; }
}
