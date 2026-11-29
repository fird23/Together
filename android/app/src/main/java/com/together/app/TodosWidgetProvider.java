package com.together.app;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** Виджет «Дела»: невыполненные дела (ваши и общие), ближайшие по сроку первыми. Чем выше виджет, тем больше дел в нём видно. */
public class TodosWidgetProvider extends BaseWidgetProvider {

    @Override
    protected RemoteViews build(Context context, AppWidgetManager manager, int widgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_list);
        JSONObject summary = WidgetData.summary(context);
        JSONObject todos = summary == null ? null : summary.optJSONObject("todos");
        int rows = WidgetData.rowsFor(manager, widgetId, 24, 22, WidgetData.ROW_IDS.length);
        String today = WidgetData.isoOffset(0);

        views.setTextViewText(R.id.list_title, "Дела");
        for (int rowId : WidgetData.ROW_IDS) views.setViewVisibility(rowId, View.GONE);
        views.setViewVisibility(R.id.list_empty, View.GONE);
        views.setTextViewText(R.id.list_count, "");

        if (todos == null) {
            views.setTextViewText(R.id.list_empty, "Откройте приложение, чтобы настроить виджет");
            views.setViewVisibility(R.id.list_empty, View.VISIBLE);
        } else {
            int open = todos.optInt("open", 0);
            views.setTextViewText(R.id.list_count, open > 0 ? String.valueOf(open) : "");
            JSONArray items = todos.optJSONArray("items");
            int count = items == null ? 0 : items.length();
            if (count == 0) {
                views.setTextViewText(R.id.list_empty, "Дел нет ✓");
                views.setViewVisibility(R.id.list_empty, View.VISIBLE);
            }
            for (int i = 0; i < count && i < rows && i < WidgetData.ROW_IDS.length; i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null) continue;
                String due = WidgetData.str(item, "due");
                String prefix = due.isEmpty() ? "• " : (due.compareTo(today) < 0 ? "! " : WidgetData.when(due) + " · ");
                views.setTextViewText(WidgetData.ROW_IDS[i], prefix + WidgetData.str(item, "title"));
                views.setViewVisibility(WidgetData.ROW_IDS[i], View.VISIBLE);
            }
        }
        views.setOnClickPendingIntent(R.id.list_root, WidgetData.openApp(context, 12));
        return views;
    }
}
