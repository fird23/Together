package com.together.app;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** Виджет «Календарь»: ближайшие события на две недели. Чем выше виджет, тем больше событий в нём видно. */
public class CalendarWidgetProvider extends BaseWidgetProvider {

    @Override
    protected RemoteViews build(Context context, AppWidgetManager manager, int widgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list);
        JSONObject summary = WidgetData.summary(context);
        JSONArray events = summary == null ? null : summary.optJSONArray("events");
        int rows = WidgetData.rowsFor(manager, widgetId, 24, 22, WidgetData.ROW_IDS.length);
        String today = WidgetData.isoOffset(0);

        views.setTextViewText(R.id.list_title, "Календарь");
        views.setTextViewText(R.id.list_count, "");
        for (int rowId : WidgetData.ROW_IDS) views.setViewVisibility(rowId, View.GONE);
        views.setViewVisibility(R.id.list_empty, View.GONE);

        if (summary == null) {
            views.setTextViewText(R.id.list_empty, "Откройте приложение, чтобы настроить виджет");
            views.setViewVisibility(R.id.list_empty, View.VISIBLE);
        } else {
            int shown = 0;
            int total = events == null ? 0 : events.length();
            for (int i = 0; i < total && shown < rows && shown < WidgetData.ROW_IDS.length; i++) {
                JSONObject event = events.optJSONObject(i);
                if (event == null) continue;
                String date = WidgetData.str(event, "date");
                if (date.isEmpty() || date.compareTo(today) < 0) continue; // событие уже прошло, пока не открывали приложение
                String time = WidgetData.str(event, "time");
                String line = WidgetData.when(date) + (time.isEmpty() ? "" : " " + time) + " · " + WidgetData.str(event, "title");
                views.setTextViewText(WidgetData.ROW_IDS[shown], line);
                views.setViewVisibility(WidgetData.ROW_IDS[shown], View.VISIBLE);
                shown++;
            }
            if (shown == 0) {
                views.setTextViewText(R.id.list_empty, "Ближайшие две недели свободны");
                views.setViewVisibility(R.id.list_empty, View.VISIBLE);
            }
        }
        views.setOnClickPendingIntent(R.id.list_root, WidgetData.openApp(context, 13));
        return views;
    }
}
