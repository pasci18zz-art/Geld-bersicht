package de.pasci.geld;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;

/** Widget „Kontostand“ und Grundlage für alle anderen Widgets. In den Verstecken-Zeiten verdeckt, danach wieder sichtbar. */
public class GeldWidget extends AppWidgetProvider {
    static final String ACTION_TICK = "de.pasci.geld.WIDGET_TICK";
    static final String EXTRA_WIDGET = "geld_widget";
    static final String EXTRA_PART = "geld_part"; // welches Feld angetippt wurde: {Spalte, Zeile, Spalten, Zeilen}

    static final String[] KINDS = { "konto", "monat", "plan", "offen", "budget", "neu" };
    static final Class<?>[] CLASSES = { GeldWidget.class, WidgetMonat.class, WidgetPlan.class, WidgetOffen.class, WidgetBudget.class, WidgetNeu.class };

    /** Was dieses Widget zeigt (siehe WidgetDraw) */
    String kind() { return "konto"; }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) draw(ctx, mgr, id, kind());
        scheduleNext(ctx);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        WidgetGlass.resized(ctx, id, opts);
        draw(ctx, mgr, id, kind());
    }

    @Override
    public void onDeleted(Context ctx, int[] ids) {
        for (int id : ids) WidgetGlass.forget(ctx, id);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (ACTION_TICK.equals(intent.getAction())) updateAll(ctx);
    }

    static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        boolean any = false;
        for (int k = 0; k < KINDS.length; k++) {
            int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, CLASSES[k]));
            for (int id : ids) { draw(ctx, mgr, id, KINDS[k]); any = true; }
        }
        if (any) scheduleNext(ctx);
    }

    /** Größe in dp: genaue Position (nach Antippen), sonst aus den Widget-Optionen. */
    static float[] sizeDp(Context ctx, AppWidgetManager mgr, int id) {
        DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
        Rect b = WidgetGlass.boundsOf(ctx, id);
        if (b != null && b.width() > 0 && b.height() > 0) return new float[] { b.width() / dm.density, b.height() / dm.density };
        Bundle o = mgr.getAppWidgetOptions(id);
        boolean land = dm.widthPixels > dm.heightPixels;
        int w = o.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        if (w <= 0) w = 250;
        if (h <= 0) h = 150;
        return new float[] { w, h };
    }

    static void draw(Context ctx, AppWidgetManager mgr, int id, String kind) {
        try {
            JSONObject d = WidgetData.load(ctx);
            boolean dark = WidgetData.dark(ctx, d);
            Calendar now = Calendar.getInstance();
            String hidUntil = WidgetData.hiddenUntil(d, now);
            float[] sz = sizeDp(ctx, mgr, id);
            float dens = ctx.getResources().getDisplayMetrics().density;
            float scale = Math.min(dens, 2.5f);
            scale = Math.min(scale, 1100f / Math.max(sz[0], sz[1])); // RemoteViews-Bilder nicht zu groß
            Bitmap glass = WidgetGlass.render(ctx, id, dark, WidgetDraw.RADIUS_DP);
            Bitmap img = WidgetDraw.render(kind, d, sz[0], sz[1], scale, glass, dark, hidUntil, WidgetData.icons(ctx, d, kind), now);
            RemoteViews v;
            if ("neu".equals(kind)) {
                boolean grid = WidgetDraw.grid(sz[0], sz[1]);
                v = new RemoteViews(ctx.getPackageName(), grid ? R.layout.widget_actions_grid : R.layout.widget_actions);
                int[] parts = { R.id.a0, R.id.a1, R.id.a2, R.id.a3 };
                int cols = grid ? 2 : 4;
                for (int i = 0; i < parts.length; i++) {
                    v.setOnClickPendingIntent(parts[i], open(ctx, id, "geld://" + WidgetDraw.ACTIONS[i], new int[] { i % cols, i / cols, cols, 4 / cols }));
                }
            } else {
                v = new RemoteViews(ctx.getPackageName(), R.layout.widget_canvas);
                v.setContentDescription(R.id.img, describe(kind, d, hidUntil != null));
                v.setOnClickPendingIntent(R.id.root, open(ctx, id, uri(kind), null));
            }
            v.setImageViewBitmap(R.id.img, img);
            mgr.updateAppWidget(id, v);
        } catch (Throwable ignored) {}
    }

    /** Wohin das Antippen führt; der Kontostand öffnet einfach die App. */
    private static String uri(String kind) {
        switch (kind) {
            case "monat": return "geld://statistik";
            case "plan": return "geld://geplant";
            case "offen": return "geld://zahlung";
            case "budget": return "geld://budget";
            default: return null;
        }
    }

    private static String describe(String kind, JSONObject d, boolean hidden) {
        switch (kind) {
            case "monat": return "Ausgaben im Monat";
            case "plan": return "Als Nächstes geplant";
            case "offen": return "Geld, das du noch bekommst";
            case "budget": return "Budget und Sparziele";
            default: return hidden ? "Geld, Beträge versteckt" : "Geld, Kontostand " + WidgetDraw.eur(d.optLong("bal", 0));
        }
    }

    private static PendingIntent open(Context ctx, int id, String uri, int[] part) {
        Intent i = new Intent(ctx, MainActivity.class);
        if (uri != null) i.setAction(Intent.ACTION_VIEW).setData(Uri.parse(uri));
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra(EXTRA_WIDGET, id);
        if (part != null) i.putExtra(EXTRA_PART, part);
        return PendingIntent.getActivity(ctx, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Wecker auf den nächsten Beginn bzw. das nächste Ende eines Verstecken-Fensters stellen – spätestens auf Mitternacht („heute fällig“, neuer Monat). */
    static void scheduleNext(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(ctx, GeldWidget.class).setAction(ACTION_TICK);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 4711, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.cancel(pi);
            long next = WidgetData.nextBoundary(WidgetData.load(ctx), System.currentTimeMillis());
            Calendar mid = Calendar.getInstance();
            mid.add(Calendar.DAY_OF_YEAR, 1);
            mid.set(Calendar.HOUR_OF_DAY, 0); mid.set(Calendar.MINUTE, 0); mid.set(Calendar.SECOND, 2);
            if (next <= 0 || next > mid.getTimeInMillis()) next = mid.getTimeInMillis();
            long at = next + 1500;
            boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC, at, pi);
        } catch (Throwable ignored) {}
    }
}
