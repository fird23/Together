package com.together.app;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** Виджет «Настроение»: ваше настроение сегодня и настроение партнёра. Подписи эмоций появляются, если растянуть по высоте. */
public class MoodWidgetProvider extends BaseWidgetProvider {

    @Override
    protected RemoteViews build(Context context, AppWidgetManager manager, int widgetId) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_mood);
        JSONObject summary = WidgetData.summary(context);
        JSONObject mood = summary == null ? null : summary.optJSONObject("mood");
        boolean roomy = WidgetData.heightDp(manager, widgetId) >= 70;
        boolean fresh = mood != null && WidgetData.isoOffset(0).equals(WidgetData.str(mood, "date"));

        JSONObject me = fresh ? mood.optJSONObject("me") : null;
        JSONObject partner = fresh ? mood.optJSONObject("partner") : null;
        boolean hasPartner = summary != null && summary.optString("names", "").contains("♥");

        views.setTextViewText(R.id.mood_me_name, "Вы");
        fill(views, R.id.mood_me_emoji, R.id.mood_me_label, me, roomy);

        String partnerName = mood == null ? "Партнёр" : WidgetData.str(mood, "partnerName");
        views.setTextViewText(R.id.mood_partner_name, partnerName.isEmpty() ? "Партнёр" : partnerName);
        fill(views, R.id.mood_partner_emoji, R.id.mood_partner_label, partner, roomy);
        views.setViewVisibility(R.id.mood_partner_box, hasPartner || mood == null ? View.VISIBLE : View.GONE);

        views.setOnClickPendingIntent(R.id.mood_root, WidgetData.openApp(context, 15));
        return views;
    }

    /** Эмодзи и подпись настроения; если отметки сегодня нет, прочерк. */
    private static void fill(RemoteViews views, int emojiId, int labelId, JSONObject moodOfPerson, boolean roomy) {
        if (moodOfPerson == null) {
            views.setTextViewText(emojiId, "—");
            views.setTextViewText(labelId, "не отмечено");
        } else {
            views.setTextViewText(emojiId, WidgetData.str(moodOfPerson, "emoji"));
            views.setTextViewText(labelId, WidgetData.str(moodOfPerson, "label"));
        }
        views.setViewVisibility(labelId, roomy ? View.VISIBLE : View.GONE);
    }
}
