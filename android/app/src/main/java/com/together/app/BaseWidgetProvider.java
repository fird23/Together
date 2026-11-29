package com.together.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.widget.RemoteViews;

/**
 * Основа отдельных виджетов (огонёк, дела, календарь, настроение, итоги недели). Каждый виджет рисуется из одной и той же
 * сводки, которую сайт передаёт приложению, и перерисовывается при изменении размера, чтобы показывать больше или меньше строк.
 */
public abstract class BaseWidgetProvider extends AppWidgetProvider {

    /** Собирает вид виджета с номером widgetId. */
    protected abstract RemoteViews build(Context context, AppWidgetManager manager, int widgetId);

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            manager.updateAppWidget(id, build(context, manager, id));
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int appWidgetId, Bundle newOptions) {
        manager.updateAppWidget(appWidgetId, build(context, manager, appWidgetId));
        super.onAppWidgetOptionsChanged(context, manager, appWidgetId, newOptions);
    }

    private static final Class<?>[] PROVIDERS = {
            TogetherWidgetProvider.class, FlameWidgetProvider.class, TodosWidgetProvider.class,
            CalendarWidgetProvider.class, MoodWidgetProvider.class, WeeklyWidgetProvider.class,
    };

    /** Просит все виджеты приложения перерисоваться (после новой сводки от сайта). */
    static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (Class<?> provider : PROVIDERS) {
            int[] ids = manager.getAppWidgetIds(new ComponentName(context, provider));
            if (ids == null || ids.length == 0) continue;
            Intent intent = new Intent(context, provider);
            intent.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            context.sendBroadcast(intent);
        }
    }

    /** Какой виджет предложить добавить: together, flame, todos, calendar, mood, weekly. */
    static Class<?> providerFor(String kind) {
        if ("flame".equals(kind)) return FlameWidgetProvider.class;
        if ("todos".equals(kind)) return TodosWidgetProvider.class;
        if ("calendar".equals(kind)) return CalendarWidgetProvider.class;
        if ("mood".equals(kind)) return MoodWidgetProvider.class;
        if ("weekly".equals(kind)) return WeeklyWidgetProvider.class;
        return TogetherWidgetProvider.class;
    }
}
