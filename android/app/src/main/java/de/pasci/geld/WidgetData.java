package de.pasci.geld;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/** Daten für die Widgets (von der App geschickt) und die Verstecken-Zeitfenster. */
final class WidgetData {
    private static final String PREFS = "geld_widget";

    private WidgetData() {}

    static SharedPreferences prefs(Context ctx) { return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static void save(Context ctx, String json) { prefs(ctx).edit().putString("data", json).apply(); }

    static JSONObject load(Context ctx) {
        try { return new JSONObject(prefs(ctx).getString("data", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    /** Kategorie-Symbole (kommen als kleine Bilder aus der App) bzw. die vier Symbole zum Eintragen */
    static Map<String, Bitmap> icons(Context ctx, JSONObject d, String kind) {
        Map<String, Bitmap> out = new HashMap<>();
        if ("neu".equals(kind)) {
            int[] res = { R.drawable.ic_w_out, R.drawable.ic_w_in, R.drawable.ic_tile_lidl, R.drawable.ic_w_back };
            for (int i = 0; i < res.length; i++) {
                Drawable dr = ctx.getDrawable(res[i]);
                if (dr == null) continue;
                Bitmap b = Bitmap.createBitmap(96, 96, Bitmap.Config.ARGB_8888);
                dr.setBounds(0, 0, 96, 96);
                dr.draw(new Canvas(b));
                out.put("act_" + WidgetDraw.ACTIONS[i], b);
            }
            return out;
        }
        JSONObject ic = d.optJSONObject("icons");
        if (ic == null) return out;
        for (Iterator<String> it = ic.keys(); it.hasNext(); ) {
            String k = it.next();
            try {
                byte[] raw = Base64.decode(ic.optString(k, ""), Base64.DEFAULT);
                Bitmap b = BitmapFactory.decodeByteArray(raw, 0, raw.length);
                if (b != null) out.put(k, b);
            } catch (Exception ignored) {}
        }
        return out;
    }

    static boolean dark(Context ctx, JSONObject d) {
        String t = d.optString("theme", "auto");
        if ("dark".equals(t)) return true;
        if ("light".equals(t)) return false;
        int ui = ctx.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return ui == Configuration.UI_MODE_NIGHT_YES;
    }

    /** "07:45" → 465 Minuten, sonst -1 */
    private static int minutes(String hm) {
        try {
            String[] p = hm.split(":");
            return Integer.parseInt(p[0].trim()) * 60 + Integer.parseInt(p[1].trim());
        } catch (Exception e) { return -1; }
    }

    private static JSONArray windows(JSONObject d, Calendar day) {
        JSONObject hw = d.optJSONObject("hideWin");
        if (hw == null) return null;
        int js = day.get(Calendar.DAY_OF_WEEK) - 1; // wie in JavaScript: 0 = Sonntag
        return hw.optJSONArray(String.valueOf(js));
    }

    /** Ende des aktuellen Verstecken-Fensters ("15:30") oder null, wenn gerade nichts versteckt ist. */
    static String hiddenUntil(JSONObject d, Calendar now) {
        if (!d.optBoolean("privacy", false)) return null;
        JSONArray ws = windows(d, now);
        if (ws == null) return null;
        int t = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        for (int i = 0; i < ws.length(); i++) {
            JSONArray w = ws.optJSONArray(i);
            if (w == null || w.length() < 2) continue;
            int a = minutes(w.optString(0)), b = minutes(w.optString(1));
            if (a >= 0 && b >= 0 && a <= t && t < b) return w.optString(1);
        }
        return null;
    }

    /** Nächster Zeitpunkt (ms), an dem ein Fenster beginnt oder endet; 0 = keiner. */
    static long nextBoundary(JSONObject d, long nowMs) {
        if (!d.optBoolean("privacy", false)) return 0;
        long best = 0;
        for (int k = 0; k < 8; k++) {
            Calendar day = Calendar.getInstance();
            day.setTimeInMillis(nowMs);
            day.add(Calendar.DAY_OF_YEAR, k);
            JSONArray ws = windows(d, day);
            if (ws == null) continue;
            for (int i = 0; i < ws.length(); i++) {
                JSONArray w = ws.optJSONArray(i);
                if (w == null || w.length() < 2) continue;
                for (int j = 0; j < 2; j++) {
                    int m = minutes(w.optString(j));
                    if (m < 0) continue;
                    Calendar at = (Calendar) day.clone();
                    at.set(Calendar.HOUR_OF_DAY, m / 60);
                    at.set(Calendar.MINUTE, m % 60);
                    at.set(Calendar.SECOND, 0);
                    at.set(Calendar.MILLISECOND, 0);
                    long ms = at.getTimeInMillis();
                    if (ms > nowMs + 1000 && (best == 0 || ms < best)) best = ms;
                }
            }
            if (best != 0 && k > 0) break;
        }
        return best;
    }
}
