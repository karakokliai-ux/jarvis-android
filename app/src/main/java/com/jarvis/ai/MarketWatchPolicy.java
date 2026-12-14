package com.jarvis.ai;

import java.util.Locale;
import java.util.regex.Pattern;

public final class MarketWatchPolicy {
    private static final Pattern SYMBOL = Pattern.compile("^[A-Z0-9.-]{1,15}$");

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
}
