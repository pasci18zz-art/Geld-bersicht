package de.pasci.geld;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Locale;

/** Zeichnet das Widget komplett als Bild: Kontostand, Konto/Bar, dein Monat, letzte Buchungen. */
final class WidgetDraw {
    private WidgetDraw() {}

    static final float RADIUS_DP = 24f;

    static String eur(long c) {
        String s = String.format(Locale.GERMANY, "%,.2f €", Math.abs(c) / 100.0);
        return c < 0 ? "−" + s : s;
    }

    static String signed(long c) {
        return (c >= 0 ? "+" : "−") + String.format(Locale.GERMANY, "%,.2f €", Math.abs(c) / 100.0);
    }

    /**
     * @param hidUntil Ende des Verstecken-Fensters (z. B. "15:30") oder null, wenn alles sichtbar ist
     */
    static Bitmap render(JSONObject d, float wDp, float hDp, float s, Bitmap glass, boolean dark, String hidUntil) {
        int W = Math.max(2, Math.round(wDp * s)), H = Math.max(2, Math.round(hDp * s));
        Bitmap out = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        RectF all = new RectF(0, 0, W, H);
        float r = RADIUS_DP * s;
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        if (glass != null) {
            c.drawBitmap(glass, null, all, bg);
        } else {
            bg.setColor(dark ? 0xEB121D17 : 0xF0F4FAF6);
            c.drawRoundRect(all, r, r, bg);
            bg.setStyle(Paint.Style.STROKE);
            bg.setStrokeWidth(Math.max(1f, s / 2));
            bg.setColor(dark ? 0x26FFFFFF : 0x1A0E1C14);
            c.drawRoundRect(new RectF(0.5f, 0.5f, W - 0.5f, H - 0.5f), r, r, bg);
        }

        int text = dark ? 0xFFE9F3EC : 0xFF0E1C14;
        int sub = dark ? 0xFFA9BCB1 : 0xFF4B5D52;
        int accent = dark ? 0xFF5CC38C : 0xFF1E7D4E;
        int neg = dark ? 0xFFF0695F : 0xFFC8372D;
        int chip = dark ? 0x1FFFFFFF : 0x14113322;

        boolean hidden = hidUntil != null;
        boolean set = d.optBoolean("set", false);
        long limit = d.optLong("limit", 0);
        float pad = 16 * s;
        float right = W - pad;
        Typeface bold = Typeface.create("sans-serif", Typeface.BOLD);
        Typeface med = Typeface.create("sans-serif-medium", Typeface.NORMAL);
        Typeface reg = Typeface.create("sans-serif", Typeface.NORMAL);

        // Kopf: „Geld“ links, Monat bzw. „versteckt bis …“ rechts
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTypeface(bold);
        p.setTextSize(13 * s);
        p.setColor(accent);
        float y = pad + 12 * s;
        c.drawText("Geld", pad, y, p);
        p.setTypeface(med);
        p.setTextSize(12 * s);
        p.setColor(sub);
        String head = hidden ? "versteckt bis " + hidUntil : d.optString("month", "");
        p.setTextAlign(Paint.Align.RIGHT);
        c.drawText(fit(p, head, right - pad - 60 * s), right, y, p);
        p.setTextAlign(Paint.Align.LEFT);

        // Kontostand groß
        String big = !set ? "Einrichten" : hidden ? "•••,•• €" : eur(d.optLong("bal", 0));
        p.setTypeface(med);
        float size = Math.min(36f, Math.max(20f, hDp * 0.26f)) * s;
        p.setTextSize(size);
        while (p.measureText(big) > W - 2 * pad && size > 14 * s) { size -= s; p.setTextSize(size); }
        p.setColor(hidden ? sub : (d.optLong("bal", 0) < 0 ? neg : text));
        y += 10 * s + size;
        c.drawText(big, pad, y, p);

        // Konto · Bar
        if (hDp >= 100 && set) {
            p.setTypeface(reg);
            p.setTextSize(12.5f * s);
            p.setColor(sub);
            y += 20 * s;
            String k = "Konto " + (hidden ? "•••" : eur(d.optLong("online", 0)));
            String b = "Bar " + (hidden ? "•••" : eur(d.optLong("bar", 0)));
            c.drawText(fit(p, k + "   ·   " + b, W - 2 * pad), pad, y, p);
        }

        // Dein Monat: Plus/Minus als Chip
        if (hDp >= 150 && set) {
            long res = d.optLong("res", 0);
            String label = (res >= 0 ? "Plus " : "Minus ") + (hidden ? "•••" : signed(res));
            String mon = d.optString("month", "");
            p.setTypeface(bold);
            p.setTextSize(12.5f * s);
            float tw = p.measureText(label);
            y += 14 * s;
            RectF chipR = new RectF(pad, y, pad + tw + 20 * s, y + 26 * s);
            Paint cp = new Paint(Paint.ANTI_ALIAS_FLAG);
            cp.setColor(hidden ? chip : ((res >= 0 ? accent : neg) & 0x00FFFFFF) | 0x24000000);
            c.drawRoundRect(chipR, 13 * s, 13 * s, cp);
            p.setColor(hidden ? sub : (res >= 0 ? accent : neg));
            c.drawText(label, pad + 10 * s, y + 17.5f * s, p);
            p.setTypeface(reg);
            p.setColor(sub);
            p.setTextSize(12 * s);
            c.drawText(fit(p, "im " + mon, right - chipR.right - 8 * s), chipR.right + 8 * s, y + 17.5f * s, p);
            y += 26 * s;
        }

        // Letzte Buchungen, so viele wie Platz ist
        JSONArray rec = d.optJSONArray("recent");
        if (hDp >= 190 && set && rec != null && rec.length() > 0) {
            y += 12 * s;
            Paint line = new Paint(Paint.ANTI_ALIAS_FLAG);
            line.setColor(dark ? 0x1FFFFFFF : 0x1A0E1C14);
            line.setStrokeWidth(Math.max(1f, s / 2));
            c.drawLine(pad, y, right, y, line);
            float rowH = 30 * s;
            for (int i = 0; i < rec.length(); i++) {
                if (y + rowH > H - pad + 4 * s) break;
                JSONObject t = rec.optJSONObject(i);
                if (t == null) continue;
                long a = t.optLong("a", 0);
                float cy = y + rowH / 2 + 2 * s;
                Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG);
                try { dot.setColor(android.graphics.Color.parseColor(t.optString("c", "#1E7D4E"))); } catch (Exception e) { dot.setColor(accent); }
                c.drawCircle(pad + 4 * s, cy, 4 * s, dot);
                String amt = hidden && (limit == 0 || Math.abs(a) > limit) ? "•••" : signed(a);
                p.setTypeface(med);
                p.setTextSize(13 * s);
                p.setColor(hidden ? sub : (a < 0 ? text : accent));
                p.setTextAlign(Paint.Align.RIGHT);
                float aw = p.measureText(amt);
                c.drawText(amt, right, cy + 4.5f * s, p);
                p.setTextAlign(Paint.Align.LEFT);
                p.setTypeface(reg);
                p.setColor(text);
                c.drawText(fit(p, t.optString("t", ""), right - aw - pad - 22 * s), pad + 16 * s, cy + 4.5f * s, p);
                y += rowH;
            }
        }
        return out;
    }

    /** Text kürzen, bis er passt. */
    private static String fit(Paint p, String t, float max) {
        if (t == null) return "";
        if (max <= 0) return "";
        if (p.measureText(t) <= max) return t;
        String s = t;
        while (s.length() > 1 && p.measureText(s + "…") > max) s = s.substring(0, s.length() - 1);
        return s + "…";
    }
}
