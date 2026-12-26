package com.jarvis.ai;

import java.util.Locale;
import java.util.regex.Pattern;

public final class MarketWatchPolicy {
    private static final Pattern SYMBOL = Pattern.compile("^[A-Z0-9.-]{1,15}$");
    public static final long ALERT_COOLDOWN_MS = 6L * 60L * 60L * 1000L;
    public static final double REARM_BAND = 0.005;

    private MarketWatchPolicy() { }

    public static boolean isValidSymbol(String symbol) {
        if (symbol == null) return false;
        String normalized = symbol.trim().toUpperCase(Locale.ROOT);
        return SYMBOL.matcher(normalized).matches() && !normalized.endsWith(".TA");
    }

    public static boolean isValidThreshold(double threshold) {
        return Double.isFinite(threshold) && threshold > 0;
    }

    public static boolean isTriggered(String direction, double price, double target) {
        if (!Double.isFinite(price) || !isValidThreshold(target)) return false;
        if ("above".equals(direction)) return price >= target;
        if ("below".equals(direction)) return price <= target;
        return false;
    }

    /** Rearm only after price moves 0.5% back beyond target, so oscillation cannot re-alert. */
    public static boolean shouldRearm(String direction, double price, double target) {
        if (!Double.isFinite(price) || !isValidThreshold(target)) return false;
        if ("above".equals(direction)) return price <= target * (1.0 - REARM_BAND);
        if ("below".equals(direction)) return price >= target * (1.0 + REARM_BAND);
        return false;
    }

    public static boolean shouldAlert(String direction, double price, double target,
                                      boolean alerted, long lastAlertAtMs, long nowMs) {
        if (alerted || !isTriggered(direction, price, target)) return false;
        return lastAlertAtMs <= 0 || nowMs - lastAlertAtMs >= ALERT_COOLDOWN_MS;
    }
}
