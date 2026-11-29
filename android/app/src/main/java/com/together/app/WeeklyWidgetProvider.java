package com.together.app;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Виджет «Итоги недели»: ваши цифры за последние 7 дней. Чем выше виджет, тем больше строк. */
public class WeeklyWidgetProvider extends BaseWidgetProvider {

    @Override
    protected RemoteViews build(Context context, AppWidgetManager manager, int widgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list);
        JSONObject summary = WidgetData.summary(context);
        JSONObject week = summary == null ? null : summary.optJSONObject("week");
        int rows = WidgetData.rowsFor(manager, widgetId, 24, 22, 4);

        views.setTextViewText(R.id.list_title, "Итоги недели");
        views.setTextViewText(R.id.list_count, week == null ? "" : "7 дней");
        for (int rowId : WidgetData.ROW_IDS) views.setViewVisibility(rowId, View.GONE);
        views.setViewVisibility(R.id.list_empty, View.GONE);

        if (week == null) {
            views.setTextViewText(R.id.list_empty, "Откройте приложение, чтобы настроить виджет");
            views.setViewVisibility(R.id.list_empty, View.VISIBLE);
        } else {
            List<String> lines = new ArrayList<>();
            if (!week.isNull("habitsMe")) {
                String line = "Привычки: вы " + week.optInt("habitsMe", 0) + "%";
                if (!week.isNull("habitsPartner")) line += " · партнёр " + week.optInt("habitsPartner", 0) + "%";
                lines.add(line);
            }
            lines.add("Дел сделано: " + week.optInt("todosDone", 0));
            lines.add("Отметок настроения: " + week.optInt("moods", 0));
            lines.add("Благодарностей: " + week.optInt("gratitude", 0));
            for (int i = 0; i < lines.size() && i < rows && i < WidgetData.ROW_IDS.length; i++) {
                views.setTextViewText(WidgetData.ROW_IDS[i], lines.get(i));
                views.setViewVisibility(WidgetData.ROW_IDS[i], View.VISIBLE);
            }
        }
        views.setOnClickPendingIntent(R.id.list_root, WidgetData.openApp(context, 14));
        return views;
    }
}
