package de.pasci.geld;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;
import java.util.Map;

/**
 * Zeichnet die Widgets komplett als Bild. Alle Maße sind in dp, der Canvas ist skaliert.
 * Arten: konto · monat · plan · offen · budget · neu
 */
final class WidgetDraw {
    static final float RADIUS_DP = 24f;
    static final String[] ACTIONS = { "ausgabe", "einnahme", "lidl", "zahlung" };
    static final String[] ACTION_LABELS = { "Ausgabe", "Einnahme", "Lidl", "Bekommen" };
    private static final int[] ACTION_COLORS = { 0xFFD9622B, 0xFF1E7D4E, 0xFF2F6FD6, 0xFF8A5BD6 };
    private static final String[] MONTHS = { "Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember" };
    private static final String[] WD = { "So", "Mo", "Di", "Mi", "Do", "Fr", "Sa" };

    private static final Typeface BOLD = Typeface.create("sans-serif", Typeface.BOLD);
    private static final Typeface MED = Typeface.create("sans-serif-medium", Typeface.NORMAL);
    private static final Typeface REG = Typeface.create("sans-serif", Typeface.NORMAL);

    private final Canvas c;
    private final JSONObject d;
    private final float w, h, pad;
    private final boolean dark, hidden;
    private final String hidUntil;
    private final long limit;
    private final Map<String, Bitmap> icons;
    private final Calendar now;
    private final int text, sub, accent, neg, track;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);

    private WidgetDraw(Canvas c, JSONObject d, float w, float h, boolean dark, String hidUntil, Map<String, Bitmap> icons, Calendar now) {
        this.c = c; this.d = d; this.w = w; this.h = h; this.dark = dark; this.hidUntil = hidUntil; this.icons = icons; this.now = now;
        hidden = hidUntil != null;
        limit = d.optLong("limit", 0);
        pad = h < 90 || w < 150 ? 12 : 16;
        text = dark ? 0xFFEEF6F0 : 0xFF0E1C14;
        sub = dark ? 0xFFB6C6BC : 0xFF42544A;
        accent = dark ? 0xFF5CC38C : 0xFF17683F;
        neg = dark ? 0xFFFF8A80 : 0xFFB92D23;
        track = dark ? 0x29FFFFFF : 0x1F0E1C14;
    }

    /** @param hidUntil Ende des Verstecken-Fensters (z. B. "15:30") oder null, wenn alles sichtbar ist */
    static Bitmap render(String kind, JSONObject d, float wDp, float hDp, float s, Bitmap glass, boolean dark, String hidUntil, Map<String, Bitmap> icons, Calendar now) {
        int W = Math.max(2, Math.round(wDp * s)), H = Math.max(2, Math.round(hDp * s));
        Bitmap out = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        RectF all = new RectF(0, 0, W, H);
        float r = RADIUS_DP * s;
        Paint bg = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
        if (glass != null) {
            c.drawBitmap(glass, null, all, bg);
        } else {
            bg.setColor(dark ? 0xF0121D17 : 0xF5F4FAF6);
            c.drawRoundRect(all, r, r, bg);
            bg.setStyle(Paint.Style.STROKE);
            bg.setStrokeWidth(Math.max(1f, s / 2));
            bg.setColor(dark ? 0x26FFFFFF : 0x1A0E1C14);
            c.drawRoundRect(new RectF(0.5f, 0.5f, W - 0.5f, H - 0.5f), r, r, bg);
        }
        c.save();
        c.scale(s, s);
        WidgetDraw x = new WidgetDraw(c, d, wDp, hDp, dark, hidUntil, icons, now);
        switch (kind) {
            case "monat": x.month(); break;
            case "plan": x.plans(); break;
            case "offen": x.people(); break;
            case "budget": x.budget(); break;
            case "neu": x.actions(); break;
            default: x.account(); break;
        }
        c.restore();
        return out;
    }

    /* ================= Kontostand ================= */
    private void account() {
        if (!d.optBoolean("set", false)) { message("Kontostand", "Kontostand in der App einrichten"); return; }
        long bal = d.optLong("bal", 0);
        String big = hidden ? "•••,•• €" : eur(bal);
        int col = hidden ? sub : bal < 0 ? neg : text;
        String konto = "Konto " + (hidden ? "•••" : eur(d.optLong("online", 0))), bar = "Bar " + (hidden ? "•••" : eur(d.optLong("bar", 0)));
        long[] m = monthOf(0);
        long rest = m[0] - m[1];
        if (h < 140) { // flach: links der Kontostand, rechts der Monat
            boolean two = w >= 270;
            float lw = two ? (w - 2 * pad) * 0.56f : w - 2 * pad;
            boolean third = h >= 88;
            float size = Math.min(third ? 28 : 26, h * 0.36f), block = 12 + size + (third ? 20 : 2), y = (h - block) / 2 + 10;
            t("Kontostand", pad, y, 12, BOLD, accent, lw);
            if (hidden && !two) right("bis " + hidUntil, w - pad, y, 11, MED, sub, lw - 76);
            y += size + 3;
            fitted(big, pad, y, size, MED, col, lw);
            if (third) t(konto + " · " + bar, pad, y + 19, 12, REG, sub, lw);
            if (!two) return;
            float x = pad + lw + 14, step = Math.min(22, (h - 20) / 3), y0 = h / 2 - step + 4.5f;
            line(x - 8, h * 0.2f, x - 8, h * 0.8f);
            if (hidden) { t("versteckt", x, h / 2 - 3, 13, MED, sub, w - pad - x); t("bis " + hidUntil, x, h / 2 + 14, 13, MED, sub, w - pad - x); return; }
            pair("Rein", sum(m[0]), x, y0, accent);
            pair("Raus", sum(m[1]), x, y0 + step, text);
            pair("Übrig", eur(rest), x, y0 + 2 * step, rest < 0 ? neg : text);
            return;
        }
        head("Kontostand", monthName(0));
        float size = Math.min(38, h * 0.2f), y = pad + 20 + size;
        fitted(big, pad, y, size, MED, col, w - 2 * pad);
        y += 20;
        boolean narrow = w < 215;
        if (narrow) { t(konto, pad, y, 13, REG, sub, w - 2 * pad); y += 17; t(bar, pad, y, 13, REG, sub, w - 2 * pad); }
        else t(konto + "   ·   " + bar, pad, y, 13, REG, sub, w - 2 * pad);
        y += 14;
        JSONArray rec = d.optJSONArray("recent");
        float need = narrow ? 24 : 44;
        boolean list = rec != null && rec.length() > 0 && h - pad - y - need >= 52;
        float by = list ? y : Math.max(y, h - pad - need);
        if (h - pad - y >= need - 2) {
            if (narrow) pairWide("Übrig", hidden ? "•••" : eur(rest), pad, by + 17, hidden ? sub : rest < 0 ? neg : text);
            else {
                line(pad, by, w - pad, by);
                float cw = (w - 2 * pad) / 3;
                stat("Rein", hidden ? "•••" : sum(m[0]), pad, by, cw - 6, hidden ? sub : accent);
                stat("Raus", hidden ? "•••" : sum(m[1]), pad + cw, by, cw - 6, hidden ? sub : text);
                stat("Übrig", hidden ? "•••" : eur(rest), pad + 2 * cw, by, cw, hidden ? sub : rest < 0 ? neg : text);
            }
        }
        if (!list) return;
        y = by + need + 8;
        line(pad, y, w - pad, y);
        y += 4;
        int n = rows(h - pad + 4 - y, 34, rec.length());
        float rh = Math.min(42, (h - pad + 4 - y) / Math.max(1, n));
        for (int i = 0; i < n; i++) {
            JSONObject o = rec.optJSONObject(i);
            if (o == null) continue;
            long a = o.optLong("a", 0);
            float cy = y + rh * (i + 0.5f);
            if (!narrow) icon(o, pad, cy, 24);
            float x = narrow ? pad : pad + 33;
            float aw = right(mask(a, false) ? "•••" : signed(a), w - pad, cy + 4.5f, 13.5f, MED, mask(a, false) ? sub : a > 0 ? accent : text, w * 0.45f);
            t(o.optString("t", ""), x, cy + 4.5f, 13.5f, REG, text, w - pad - x - aw - 8);
        }
    }

    /* ================= Monat: Ausgaben mit den letzten sechs Monaten ================= */
    private void month() {
        if (!ready("Ausgaben")) return;
        long[] m = monthOf(0);
        String big = hidden ? "•••,•• €" : sum(m[1]);
        long rest = m[0] - m[1];
        String s1 = "Rein " + (hidden ? "•••" : sum(m[0])), s2 = "Übrig " + (hidden ? "•••" : eur(rest));
        if (h < 140) {
            boolean two = w >= 250;
            float lw = two ? (w - 2 * pad) * 0.52f : w - 2 * pad;
            boolean third = h >= 88;
            float size = Math.min(28, h * 0.36f), y = (h - (12 + size + (third ? 20 : 2))) / 2 + 10;
            t(hidden ? "Raus · versteckt bis " + hidUntil : "Raus im " + monthName(0), pad, y, 12, BOLD, accent, lw);
            y += size + 3;
            fitted(big, pad, y, size, MED, hidden ? sub : text, lw);
            if (third) t(s2, pad, y + 19, 12.5f, REG, !hidden && rest < 0 ? neg : sub, lw);
            if (two) bars(pad + lw + 12, 12, w - pad, h - 10);
            return;
        }
        head("Raus im " + monthName(0), "");
        float size = Math.min(34, h * 0.18f), y = pad + 20 + size;
        fitted(big, pad, y, size, MED, hidden ? sub : text, w - 2 * pad);
        y += 20;
        if (w < 215) { t(s1, pad, y, 13, REG, sub, w - 2 * pad); y += 17; t(s2, pad, y, 13, REG, !hidden && rest < 0 ? neg : sub, w - 2 * pad); }
        else {
            t(s1 + "   ·   ", pad, y, 13, REG, sub, w - 2 * pad);
            float x = pad + p.measureText(s1 + "   ·   ");
            t(s2, x, y, 13, REG, !hidden && rest < 0 ? neg : sub, w - pad - x);
        }
        if (h - pad - y >= 58) bars(pad, y + 14, w - pad, h - pad + 4);
    }

    private void bars(float l, float top, float r, float bot) {
        int n = 6;
        long max = 1;
        for (int i = 0; i < n; i++) max = Math.max(max, monthOf(i - n + 1)[1]);
        float cw = (r - l) / n, bw = Math.min(30, cw * 0.62f), base = bot - 15, room = base - top;
        for (int i = 0; i < n; i++) {
            long v = monthOf(i - n + 1)[1];
            boolean cur = i == n - 1;
            float bh = hidden ? 8 : v <= 0 ? 3 : Math.max(5, room * v / max), cx = l + cw * (i + 0.5f), rr = Math.min(6, Math.min(bw, bh) / 2);
            p.setColor(cur && !hidden ? accent : dark ? 0x4DFFFFFF : 0x3317683F);
            c.drawRoundRect(new RectF(cx - bw / 2, base - bh, cx + bw / 2, base), rr, rr, p);
            String ml = monthName(i - n + 1).substring(0, cw < 27 ? 1 : 3);
            font(11, cur ? BOLD : REG, cur ? text : sub);
            c.drawText(ml, cx - p.measureText(ml) / 2, bot - 1, p);
        }
    }

    /* ================= Als Nächstes ================= */
    private void plans() {
        if (!ready("Als Nächstes")) return;
        JSONArray a = d.optJSONArray("plans");
        int total = Math.max(d.optInt("plansN", 0), a == null ? 0 : a.length());
        if (a == null || a.length() == 0) { message("Als Nächstes", "Gerade ist nichts geplant"); return; }
        float top = listHead("Als Nächstes"), room = h - pad + 4 - top;
        int n = rows(room, 40, a.length());
        float rh = Math.min(52, room / n);
        if (top < 20) top = (h - rh * n) / 2;
        for (int i = 0; i < n; i++) {
            JSONObject o = a.optJSONObject(i);
            if (o == null) continue;
            long v = o.optLong("a", 0);
            int left = daysTo(o.optString("d", ""));
            boolean late = left < 0 && !o.optBoolean("auto", false);
            boolean mk = mask(v, false);
            row(o, top + rh * i, rh, o.optString("t", ""), due(o), late ? neg : sub, mk ? "•••" : signed(v), mk ? sub : v > 0 ? accent : text);
        }
        more(total - n);
    }

    /* ================= Bekomme ich noch ================= */
    private void people() {
        if (!ready("Bekomme ich noch")) return;
        JSONArray a = d.optJSONArray("people");
        if (a == null || a.length() == 0) { message("Bekomme ich noch", "Niemand schuldet dir etwas"); return; }
        int total = Math.max(d.optInt("peopleN", 0), a.length());
        String big = hidden ? "•••,•• €" : eur(d.optLong("owed", 0));
        int col = hidden ? sub : text;
        float top, l = pad;
        if (h < 140) {
            boolean two = w >= 270;
            float lw = two ? (w - 2 * pad) * 0.44f : w - 2 * pad, size = Math.min(28, h * 0.36f), y = (h - (14 + size + (two ? 0 : 18))) / 2 + 11;
            t("Bekomme ich noch", pad, y, 12, BOLD, accent, lw);
            y += size + 3;
            fitted(big, pad, y, size, MED, col, lw);
            if (!two) { t(names(a, total), pad, y + 19, 12.5f, REG, sub, lw); return; }
            l = pad + lw + 16;
            line(l - 9, h * 0.2f, l - 9, h * 0.8f);
            int n = rows(h - 14, 28, a.length());
            float rh = Math.min(36, (h - 14) / n);
            top = (h - rh * n) / 2;
            for (int i = 0; i < n; i++) person(a.optJSONObject(i), l, top + rh * i, rh, 24);
            return;
        }
        head("Bekomme ich noch", "");
        float size = Math.min(32, h * 0.17f);
        fitted(big, pad, pad + 20 + size, size, MED, col, w - 2 * pad);
        top = pad + 20 + size + 12;
        line(pad, top, w - pad, top);
        top += 3;
        float room = h - pad + 5 - top;
        int n = rows(room, 30, a.length());
        float rh = Math.min(46, room / n);
        for (int i = 0; i < n; i++) person(a.optJSONObject(i), l, top + rh * i, rh, Math.min(30, rh - 7));
        more(total - n);
    }

    private void person(JSONObject o, float l, float y, float rh, float av) {
        if (o == null) return;
        float cy = y + rh / 2;
        p.setColor(color(o.optString("c", ""), accent));
        c.drawCircle(l + av / 2, cy, av / 2, p);
        String ini = o.optString("ini", "");
        font(av * (ini.length() > 2 ? 0.3f : ini.length() > 1 ? 0.37f : 0.44f), BOLD, 0xFFFFFFFF);
        c.drawText(ini, l + av / 2 - p.measureText(ini) / 2, cy + p.getTextSize() * 0.36f, p);
        float aw = right(hidden ? "•••" : eur(o.optLong("a", 0)), w - pad, cy + 4.5f, 14, MED, hidden ? sub : text, w * 0.4f);
        t(o.optString("n", ""), l + av + 10, cy + 4.5f, 14, REG, text, w - pad - l - av - 10 - aw - 10);
    }

    private static String names(JSONArray a, int total) {
        StringBuilder b = new StringBuilder();
        int n = Math.min(2, a.length());
        for (int i = 0; i < n; i++) { JSONObject o = a.optJSONObject(i); if (o != null) b.append(i > 0 ? ", " : "").append(o.optString("n", "")); }
        return total > n ? b + " +" + (total - n) : b.toString();
    }

    /* ================= Budget und Sparziele ================= */
    private void budget() {
        if (!ready("Budget")) return;
        JSONArray b = d.optJSONArray("budgets"), g = d.optJSONArray("goals");
        JSONObject calc = shift() == 0 ? d.optJSONObject("calc") : null;
        int nb = b == null ? 0 : b.length(), ng = g == null ? 0 : g.length(), nc = calc == null ? 0 : 1, all = nc + nb + ng;
        if (all == 0) { message("Budget", "Noch kein Budget festgelegt"); return; }
        float top = listHead("Budget"), room = h - pad + 4 - top;
        int n = rows(room, 42, all);
        float rh = Math.min(56, room / n);
        if (top < 20) top = (h - rh * n) / 2;
        for (int i = 0; i < n; i++) {
            float y = top + rh * i;
            if (i < nc) {
                long left = calc.optLong("left", 0);
                bar(calc, y, rh, w < 215 ? "Frei" : "Frei zum Ausgeben", left < 0 ? amt(-left) + " drüber" : amt(left), left < 0, calc.optLong("free", 0) - left, calc.optLong("free", 0), accent);
            } else if (i < nc + nb) {
                JSONObject o = b.optJSONObject(i - nc);
                long lim = o.optLong(shift() == 0 ? "b" : "bn", 0), used = shift() == 0 ? o.optLong("u", 0) : 0, left = lim - used;
                bar(o, y, rh, o.optString("t", ""), left < 0 ? amt(-left) + " drüber" : "noch " + amt(left), left < 0, used, lim, color(o.optString("c", ""), accent));
            } else {
                JSONObject o = g.optJSONObject(i - nc - nb);
                long s = o.optLong("s", 0), z = Math.max(1, o.optLong("g", 1));
                bar(o, y, rh, o.optString("t", ""), Math.min(100, Math.round(s * 100.0 / z)) + " %", false, s, z, color(o.optString("c", ""), accent));
            }
        }
        more(all - n);
    }

    private void bar(JSONObject o, float y, float rh, String title, String val, boolean over, long v, long max, int col) {
        boolean narrow = w < 215;
        float cy = y + rh / 2, ic = 30, x = narrow ? pad : pad + ic + 10;
        if (!narrow) icon(o, pad, cy, ic);
        else val = over ? "−" + val.replace(" drüber", "") : val.replace("noch ", "");
        float aw = right(val, w - pad, cy, 13, MED, over ? neg : sub, (w - pad - x) * 0.6f);
        t(title, x, cy, 14, MED, text, w - pad - x - aw - 8);
        float by = cy + 8, len = w - pad - x, part = max <= 0 ? 1 : Math.max(0, Math.min(1, v / (float) max));
        p.setColor(track);
        c.drawRoundRect(new RectF(x, by, x + len, by + 6), 3, 3, p);
        if (part > 0) { p.setColor(over ? neg : col); c.drawRoundRect(new RectF(x, by, x + Math.max(6, len * part), by + 6), 3, 3, p); }
    }

    /* ================= Schnell eintragen ================= */
    static boolean grid(float wDp, float hDp) { return wDp < 230 && hDp >= 120; }

    private void actions() {
        int cols = grid(w, h) ? 2 : 4, rowsN = 4 / cols;
        float cw = w / cols, ch = h / rowsN, dia = Math.max(26, Math.min(52, Math.min(ch - 34, cw - 18)));
        boolean label = ch >= 62 && cw >= 64;
        for (int i = 0; i < 4; i++) {
            float cx = cw * (i % cols + 0.5f), cy = ch * (i / cols + 0.5f), iy = label ? cy - 9 : cy;
            int col = dark ? mix(ACTION_COLORS[i], 0xFFFFFFFF, 0.42f) : ACTION_COLORS[i];
            p.setColor((col & 0x00FFFFFF) | (dark ? 0x33000000 : 0x26000000));
            c.drawCircle(cx, iy, dia / 2, p);
            Bitmap b = icons.get("act_" + ACTIONS[i]);
            if (b != null) tint(b, cx, iy, dia * 0.5f, col);
            if (!label) continue;
            font(12, MED, text);
            String s = fit(ACTION_LABELS[i], cw - 6);
            c.drawText(s, cx - p.measureText(s) / 2, iy + dia / 2 + 16, p);
        }
    }

    /* ================= Bausteine ================= */
    /** Es sind Daten der neuen Version da? Sonst einmal die App öffnen. */
    private boolean ready(String title) {
        if (d.optJSONArray("months") != null) return true;
        message(title, "Einmal die App öffnen");
        return false;
    }

    private void message(String title, String msg) {
        float y = h / 2 - 5;
        t(title, pad, y, 13, BOLD, accent, w - 2 * pad);
        font(14, REG, text);
        if (p.measureText(msg) <= w - 2 * pad || h < 80) { t(msg, pad, y + 20, 14, REG, text, w - 2 * pad); return; }
        int cut = msg.length() / 2, a = msg.lastIndexOf(' ', cut), b = msg.indexOf(' ', cut), at = b >= 0 && (a < 0 || b - cut < cut - a) ? b : a;
        if (at < 0) { t(msg, pad, y + 20, 14, REG, text, w - 2 * pad); return; }
        t(msg.substring(0, at), pad, y + 20, 14, REG, text, w - 2 * pad);
        t(msg.substring(at + 1), pad, y + 38, 14, REG, text, w - 2 * pad);
    }

    /** Kopfzeile: links der Name, rechts ein Zusatz bzw. „bis 15:30 versteckt“ */
    private void head(String title, String extra) {
        String e = hidden ? (w < 215 ? "bis " + hidUntil : "versteckt bis " + hidUntil) : extra;
        font(12, MED, sub);
        float ew = e.isEmpty() ? 0 : Math.min(p.measureText(e), (w - 2 * pad) * 0.6f), tw;
        font(13, BOLD, accent);
        tw = p.measureText(title);
        if (ew > 0 && tw + ew + 10 > w - 2 * pad) ew = 0; // lieber der ganze Name als ein halber Zusatz
        if (ew > 0) right(e, w - pad, pad + 11, 12, MED, sub, ew + 1);
        t(title, pad, pad + 11, 13, BOLD, accent, w - 2 * pad - (ew > 0 ? ew + 10 : 0));
        headEnd = w - pad - ew;
        headTitle = pad + tw;
    }
    private float headEnd, headTitle;

    /** Kopf für Listen; in flachen Widgets entfällt er, damit eine Zeile ganz passt. */
    private float listHead(String title) {
        if (h < 84) return pad - 6;
        head(title, "");
        return pad + 19;
    }

    private void more(int n) {
        if (n <= 0 || hidden || h < 84) return;
        String s = "+" + n + " mehr";
        font(12, MED, sub);
        if (headTitle + 12 + p.measureText(s) > w - pad) s = "+" + n;
        if (headTitle + 12 + p.measureText(s) > w - pad) return;
        right(s, w - pad, pad + 11, 12, MED, sub, w);
    }

    private static int rows(float room, float min, int n) { return Math.max(1, Math.min(n, (int) Math.floor(room / min))); }

    private void row(JSONObject o, float y, float rh, String title, String subt, int subCol, String val, int valCol) {
        float cy = y + rh / 2, ic = 32, x = pad + ic + 10;
        if (w < 215) { // schmal: Name über die ganze Breite, darunter Tag und Betrag
            t(title, pad, cy - 2.5f, 14, MED, text, w - 2 * pad);
            float vw = right(val, w - pad, cy + 14, 13, MED, valCol, (w - 2 * pad) * 0.6f);
            t(subt, pad, cy + 14, 12, REG, subCol, w - 2 * pad - vw - 6);
            return;
        }
        icon(o, pad, cy, ic);
        float aw = right(val, w - pad, cy + 5, 14, MED, valCol, (w - 2 * pad) * 0.42f);
        float room = w - pad - x - aw - 8;
        t(title, x, cy - 2.5f, 14, MED, text, room);
        t(subt, x, cy + 13.5f, 12, REG, subCol, room);
    }

    /** Kategorie-Symbol auf getönter Fläche; Fotos (Logos) füllen die Fläche. */
    private void icon(JSONObject o, float x, float cy, float size) {
        int col = color(o.optString("c", ""), accent);
        if (dark) col = mix(col, 0xFFFFFFFF, 0.25f);
        RectF r = new RectF(x, cy - size / 2, x + size, cy + size / 2);
        float rr = size * 0.32f;
        Bitmap b = icons.get(o.optString("ic", ""));
        if (b != null && o.optBoolean("ph", false)) {
            Path cl = new Path();
            cl.addRoundRect(r, rr, rr, Path.Direction.CW);
            c.save();
            c.clipPath(cl);
            p.setColor(0xFFFFFFFF);
            c.drawBitmap(b, null, r, p);
            c.restore();
            return;
        }
        p.setColor((col & 0x00FFFFFF) | (dark ? 0x3D000000 : 0x2B000000));
        c.drawRoundRect(r, rr, rr, p);
        if (b != null) tint(b, x + size / 2, cy, size * 0.56f, col);
        else { p.setColor(col); c.drawCircle(x + size / 2, cy, size * 0.14f, p); }
    }

    private void tint(Bitmap b, float cx, float cy, float size, int col) {
        p.setColor(0xFFFFFFFF);
        p.setColorFilter(new android.graphics.PorterDuffColorFilter(col, android.graphics.PorterDuff.Mode.SRC_IN));
        c.drawBitmap(b, null, new RectF(cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2), p);
        p.setColorFilter(null);
    }

    private void stat(String label, String val, float x, float y, float max, int col) {
        t(label, x, y + 18, 12, REG, sub, max);
        fitted(val, x, y + 37, 15, MED, col, max);
    }

    /** „Rein   412 €“ in der rechten Hälfte */
    private void pair(String label, String val, float x, float y, int col) {
        t(label, x, y, 12.5f, REG, sub, 40);
        right(val, w - pad, y, 13, MED, col, w - pad - x - 38);
    }

    private void pairWide(String label, String val, float x, float y, int col) {
        t(label, x, y, 13, REG, sub, 60);
        right(val, w - pad, y, 14, MED, col, w - pad - x - 42);
    }

    private void line(float x1, float y1, float x2, float y2) {
        p.setColor(track);
        p.setStrokeWidth(1);
        c.drawLine(x1, y1, x2, y2, p);
    }

    private void font(float size, Typeface f, int col) { p.setTypeface(f); p.setTextSize(size); p.setColor(col); }

    private void t(String s, float x, float y, float size, Typeface f, int col, float max) {
        font(size, f, col);
        c.drawText(fit(s, max), x, y, p);
    }

    /** Rechtsbündig; Beträge werden kleiner statt abgeschnitten. Gibt die Breite zurück. */
    private float right(String s, float x, float y, float size, Typeface f, int col, float max) {
        font(size, f, col);
        while (p.measureText(s) > max && size > 9) { size -= 0.5f; p.setTextSize(size); }
        String q = fit(s, max);
        float tw = p.measureText(q);
        c.drawText(q, x - tw, y, p);
        return tw;
    }

    private void fitted(String s, float x, float y, float size, Typeface f, int col, float max) {
        font(size, f, col);
        while (p.measureText(s) > max && size > 9) { size -= 0.5f; p.setTextSize(size); }
        c.drawText(s, x, y, p);
    }

    /** Text kürzen, bis er passt. */
    private String fit(String s, float max) {
        if (s == null || max <= 0) return "";
        if (p.measureText(s) <= max) return s;
        while (s.length() > 1 && p.measureText(s.trim() + "…") > max) s = s.substring(0, s.length() - 1);
        return s.trim() + "…";
    }

    private static int color(String s, int def) {
        try { return Color.parseColor(s) | 0xFF000000; } catch (Exception e) { return def; }
    }

    private static int mix(int a, int b, float t) {
        int r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t), g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t), u = Math.round((a & 255) * (1 - t) + (b & 255) * t);
        return 0xFF000000 | (r << 16) | (g << 8) | u;
    }

    /* ---------- Beträge ---------- */
    static String eur(long v) {
        String s = String.format(Locale.GERMANY, "%,.2f €", Math.abs(v) / 100.0);
        return v < 0 ? "−" + s : s;
    }
    private static String signed(long v) { return v > 0 ? "+" + eur(v) : eur(v); }
    /** Summen ab 10.000 € ohne Cent */
    private static String sum(long v) { return Math.abs(v) >= 1000000 ? String.format(Locale.GERMANY, "%,d €", Math.round(v / 100.0)) : eur(v); }
    private boolean mask(long v, boolean force) { return hidden && (force || Math.abs(v) > limit); }
    private String amt(long v) { return mask(v, false) ? "•••" : eur(v); }

    /* ---------- Datum: immer von heute aus, auch wenn die App länger zu war ---------- */
    private static int idx(Calendar k) { return k.get(Calendar.YEAR) * 12 + k.get(Calendar.MONTH); }
    /** Monate, die seit dem letzten Öffnen der App vergangen sind */
    private int shift() {
        try {
            String k = d.optString("mk", "");
            return Math.max(0, idx(now) - (Integer.parseInt(k.substring(0, 4)) * 12 + Integer.parseInt(k.substring(5, 7)) - 1));
        } catch (Exception e) { return 0; }
    }
    /** {rein, raus} im Monat mit Abstand off zu heute (0 = dieser Monat) */
    private long[] monthOf(int off) {
        JSONArray a = d.optJSONArray("months");
        if (a == null) return off == 0 ? new long[] { d.optLong("inc", 0), d.optLong("out", 0) } : new long[] { 0, 0 };
        JSONObject o = a.optJSONObject(a.length() - 1 + off + shift());
        return o == null ? new long[] { 0, 0 } : new long[] { o.optLong("i", 0), o.optLong("o", 0) };
    }
    private String monthName(int off) { return MONTHS[((idx(now) + off) % 12 + 12) % 12]; }

    private static Calendar day(String ds) {
        Calendar k = Calendar.getInstance();
        k.clear();
        k.set(Integer.parseInt(ds.substring(0, 4)), Integer.parseInt(ds.substring(5, 7)) - 1, Integer.parseInt(ds.substring(8, 10)), 12, 0, 0);
        return k;
    }
    private int daysTo(String ds) {
        try {
            Calendar t = (Calendar) now.clone();
            t.set(Calendar.HOUR_OF_DAY, 12); t.set(Calendar.MINUTE, 0); t.set(Calendar.SECOND, 0); t.set(Calendar.MILLISECOND, 0);
            return Math.round((day(ds).getTimeInMillis() - t.getTimeInMillis()) / 864e5f);
        } catch (Exception e) { return 9999; }
    }
    private String due(JSONObject o) {
        String ds = o.optString("d", "");
        int n = daysTo(ds);
        if (n == 9999) return "ohne Datum";
        boolean kurz = w < 215;
        if (n <= 0 && o.optBoolean("auto", false)) return kurz ? "automatisch" : "wird automatisch gebucht";
        if (n == 0) return kurz ? "heute" : "heute fällig";
        if (n == 1) return "morgen";
        if (n == -1) return kurz ? "gestern" : "seit gestern fällig";
        if (n < 0) return kurz ? "vor " + -n + " T." : "seit " + -n + " Tagen fällig";
        if (n < 7) return "in " + n + " Tagen";
        Calendar k = day(ds);
        String m = MONTHS[k.get(Calendar.MONTH)];
        return WD[k.get(Calendar.DAY_OF_WEEK) - 1] + ", " + k.get(Calendar.DAY_OF_MONTH) + ". " + (m.length() > 4 ? m.substring(0, 3) + "." : m) + (n >= 300 ? " " + k.get(Calendar.YEAR) : "");
    }
}
