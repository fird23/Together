package com.together.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** Общие помощники виджетов: чтение сводки, даты, подписи, число строк по размеру виджета и нажатие, открывающее приложение. */
final class WidgetData {
    /** Идентификаторы строк списка в разметке widget_list. */
    static final int[] ROW_IDS = {R.id.list_row1, R.id.list_row2, R.id.list_row3, R.id.list_row4, R.id.list_row5};

    private WidgetData() {
    }

    /** Сводка, которую сайт передал приложению, или null, если её ещё нет. */
    static JSONObject summary(Context context) {
        try {
            String raw = context.getSharedPreferences(TogetherNativePlugin.PREFS, Context.MODE_PRIVATE)
                    .getString(TogetherNativePlugin.KEY_SUMMARY, null);
            if (raw != null) return new JSONObject(raw);
        } catch (Exception ignored) {
        }
        return null;
    }

    /** Строка из JSON: пустая, если поля нет или оно null (у org.json для null иначе получилось бы слово «null»). */
    static String str(JSONObject object, String key) {
        if (object == null || object.isNull(key)) return "";
        return object.optString(key, "");
    }

    /** Местная дата YYYY-MM-DD со сдвигом на offset дней. */
    static String isoOffset(int offset) {
        Calendar c = Calendar.getInstance();
        c.add(Calendar.DAY_OF_MONTH, offset);
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH));
    }

    static String shortDate(String iso) {
        String[] p = iso.split("-");
        return p.length == 3 ? p[2] + "." + p[1] : iso;
    }

    /** «Сегодня», «Завтра» или дата ДД.ММ. */
    static String when(String date) {
        if (date.equals(isoOffset(0))) return "Сегодня";
        if (date.equals(isoOffset(1))) return "Завтра";
        return shortDate(date);
    }

    static String plural(long n, String one, String few, String many) {
        long mod10 = n % 10, mod100 = n % 100;
        if (mod10 == 1 && mod100 != 11) return one;
        if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
        return many;
    }

    /** Высота виджета в dp, как её сейчас видит лаунчер (0, если неизвестна). */
    static int heightDp(AppWidgetManager manager, int widgetId) {
        Bundle options = manager.getAppWidgetOptions(widgetId);
        return options == null ? 0 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
    }

    /** Сколько строк списка помещается в виджет такой высоты: чем больше виджет, тем больше строк. */
    static int rowsFor(AppWidgetManager manager, int widgetId, int headerDp, int rowDp, int max) {
        int height = heightDp(manager, widgetId);
        if (height <= 0) return Math.min(max, 3);
        int rows = (height - headerDp - 24) / rowDp;
        return Math.max(1, Math.min(max, rows));
    }

    /** Нажатие на виджет открывает приложение. */
    static PendingIntent openApp(Context context, int requestCode) {
        Intent launch = new Intent(context, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(context, requestCode, launch, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
