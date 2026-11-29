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
import android.os.Build;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.Calendar;

/** Widget „Geld“: Kontostand mit Milchglas. In den Verstecken-Zeiten verdeckt, danach wieder sichtbar. */
public class GeldWidget extends AppWidgetProvider {
    static final String ACTION_TICK = "de.pasci.geld.WIDGET_TICK";
    static final String EXTRA_WIDGET = "geld_widget";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) draw(ctx, mgr, id);
        scheduleNext(ctx);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle opts) {
        draw(ctx, mgr, id);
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
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, GeldWidget.class));
        for (int id : ids) draw(ctx, mgr, id);
        if (ids.length > 0) scheduleNext(ctx);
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

    static void draw(Context ctx, AppWidgetManager mgr, int id) {
        try {
            JSONObject d = WidgetData.load(ctx);
            boolean dark = WidgetData.dark(ctx, d);
            String hidUntil = WidgetData.hiddenUntil(d, Calendar.getInstance());
            float[] sz = sizeDp(ctx, mgr, id);
            float dens = ctx.getResources().getDisplayMetrics().density;
            float scale = Math.min(dens, 2.5f);
            scale = Math.min(scale, 1100f / Math.max(sz[0], sz[1])); // RemoteViews-Bilder nicht zu groß
            Bitmap glass = WidgetGlass.render(ctx, id, dark, WidgetDraw.RADIUS_DP);
            Bitmap img = WidgetDraw.render(d, sz[0], sz[1], scale, glass, dark, hidUntil);
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_canvas);
            v.setImageViewBitmap(R.id.img, img);
            v.setContentDescription(R.id.img, hidUntil != null ? "Geld, Beträge versteckt" : "Geld, Kontostand " + WidgetDraw.eur(d.optLong("bal", 0)));
            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            open.putExtra(EXTRA_WIDGET, id);
            PendingIntent pi = PendingIntent.getActivity(ctx, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            v.setOnClickPendingIntent(R.id.root, pi);
            mgr.updateAppWidget(id, v);
        } catch (Throwable ignored) {}
    }

    /** Wecker auf den nächsten Beginn bzw. das nächste Ende eines Verstecken-Fensters stellen. */
    static void scheduleNext(Context ctx) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(ctx, GeldWidget.class).setAction(ACTION_TICK);
            PendingIntent pi = PendingIntent.getBroadcast(ctx, 4711, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.cancel(pi);
            long next = WidgetData.nextBoundary(WidgetData.load(ctx), System.currentTimeMillis());
            if (next <= 0) return;
            long at = next + 1500;
            boolean exact = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms();
            if (exact) am.setExactAndAllowWhileIdle(AlarmManager.RTC, at, pi);
            else am.setAndAllowWhileIdle(AlarmManager.RTC, at, pi);
        } catch (Throwable ignored) {}
    }
}
