package com.jarvis.ai;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.content.ContextCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;

public class MarketWatchWorker extends Worker {
    public static final String PREFS_NAME = "gravis";
    public static final String PREF_KEY = "market_watchlist_json";
    private static final String CHANNEL_ID = "gravis_market_watch";
    private static final String API_BASE = "https://jarvis-android-cyan.vercel.app/api/finance?type=quote&symbol=";

    public MarketWatchWorker(Context context, WorkerParameters params) {
        super(context, params);
    }

    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            MarketWatchScheduler.sync(context, false);
            return Result.success();
        }

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(PREF_KEY, "[]");
        final JSONArray items;
        try {
            items = new JSONArray(raw);
        } catch (Exception error) {
            return Result.failure();
        }
        if (items.length() == 0) return Result.success();

        boolean changed = false;
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item == null) continue;
            String symbol = item.optString("symbol", "").trim().toUpperCase(java.util.Locale.ROOT);
            String direction = item.optString("direction", "");
            double target = item.optDouble("threshold", Double.NaN);
            if (!MarketWatchPolicy.isValidSymbol(symbol) ||
                !MarketWatchPolicy.isValidThreshold(target) ||
                !("above".equals(direction) || "below".equals(direction))) continue;

            try {
                if (System.currentTimeMillis() - item.optLong("lastFetchAt", 0L) < 10L * 60L * 1000L) continue; item.put("lastFetchAt", System.currentTimeMillis()); changed = true; JSONObject response = fetchQuote(symbol);
                JSONObject quote = response.optJSONObject("quote");
                if (!response.optBoolean("available", false) || quote == null) continue;
                double price = quote.optDouble("current", Double.NaN);
                if (!Double.isFinite(price) || price <= 0) continue;
                String retrievedAt = response.optString("retrievedAt", "");
                long retrievedMillis = Instant.parse(retrievedAt).toEpochMilli();
                if (System.currentTimeMillis() - retrievedMillis > 30L * 60L * 1000L) continue;

                boolean triggered = MarketWatchPolicy.isTriggered(direction, price, target);
                boolean wasAlerted = item.optBoolean("alerted", false);
                if (MarketWatchPolicy.shouldAlert(direction, price, target, wasAlerted, item.optLong("lastAlertAt", 0L), System.currentTimeMillis())) {
                    boolean sent = postNotification(context, symbol, price, target,
                        response.optString("provider", "ספק נתונים"));
                    item.put("alerted", sent); if (sent) item.put("lastAlertAt", System.currentTimeMillis());
                } else {
                    item.put("alerted", wasAlerted && !MarketWatchPolicy.shouldRearm(direction, price, target));
                }
                item.put("lastPrice", price);
                item.put("provider", response.optString("provider", ""));
                item.put("retrievedAt", retrievedAt);
                item.put("lastError", "");
                changed = true;
            } catch (Exception error) {
                try {
                    item.put("lastError", "quote_unavailable");
                    changed = true;
                } catch (Exception ignored) {
                    // Skip malformed watchlist entries without failing the entire worker.
                }
            }
        }

        if (changed) prefs.edit().putString(PREF_KEY, items.toString()).apply();
        return Result.success();
    }

    private JSONObject fetchQuote(String symbol) throws Exception {
        String encoded = URLEncoder.encode(symbol, StandardCharsets.UTF_8.name());
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(API_BASE + encoded).openConnection();
            connection.setRequestMethod("GET");
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(10000);
            connection.setUseCaches(false);
            int code = connection.getResponseCode();
            InputStream stream = code >= 200 && code < 300
                ? connection.getInputStream() : connection.getErrorStream();
            if (stream == null) throw new IllegalStateException("Quote response was empty");
            StringBuilder body = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) body.append(line);
            }
            if (code != 200) throw new IllegalStateException("Quote endpoint returned HTTP " + code);
            return new JSONObject(body.toString());
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private boolean postNotification(Context context, String symbol, double price, double target, String provider) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID, "GRAVIS market alerts", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Price-target alerts from the GRAVIS watchlist");
            manager.createNotificationChannel(channel);
        }

        Intent openIntent = new Intent(context, WebShellActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(context, symbol.hashCode(), openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String body = symbol + " נסחר במחיר " + String.format(java.util.Locale.US, "%.4f", price) +
            " USD. יעד ההתראה: " + String.format(java.util.Locale.US, "%.4f", target) +
            " USD. מקור: " + provider + ". הנתון עשוי להיות מושהה.";
        Notification notification = new Notification.Builder(context, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setContentTitle("GRAVIS · התראת מחיר " + symbol)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body))
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setOnlyAlertOnce(true)
            .build();
        manager.notify(symbol.hashCode(), notification);
        return true;
    }
}
