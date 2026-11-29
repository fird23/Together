package com.together.app;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** Виджет «Огонёк»: сколько дней подряд вы отмечаете привычки. Маленький: значок и число, а подсказка появляется, если растянуть. */
public class FlameWidgetProvider extends BaseWidgetProvider {

    @Override
    protected RemoteViews build(Context context, AppWidgetManager manager, int widgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_flame);
        JSONObject summary = WidgetData.summary(context);
        JSONObject streak = summary == null ? null : summary.optJSONObject("streak");
        boolean roomy = WidgetData.heightDp(manager, widgetId) >= 70;

        if (streak == null) {
            views.setTextViewText(R.id.flame_days, "—");
            views.setTextViewText(R.id.flame_label, "Откройте приложение");
            views.setViewVisibility(R.id.flame_hint, View.GONE);
        } else {
            int days = streak.optInt("days", 0);
            boolean fresh = WidgetData.isoOffset(0).equals(WidgetData.str(streak, "date"));
            boolean done = fresh && streak.optBoolean("doneToday", false);
            views.setTextViewText(R.id.flame_days, String.valueOf(days));
            views.setTextViewText(R.id.flame_label, days == 0
                    ? "серии пока нет"
                    : WidgetData.plural(days, "день подряд", "дня подряд", "дней подряд"));
            if (roomy && fresh) {
                views.setTextViewText(R.id.flame_hint, done ? "Сегодня отмечено ✓" : "Отметьте привычку, чтобы не потерять серию");
                views.setViewVisibility(R.id.flame_hint, View.VISIBLE);
            } else {
                views.setViewVisibility(R.id.flame_hint, View.GONE);
            }
        }
        views.setOnClickPendingIntent(R.id.flame_root, WidgetData.openApp(context, 11));
        return views;
    }
}
