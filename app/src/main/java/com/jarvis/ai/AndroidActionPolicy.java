package com.jarvis.ai;

/** Strict allowlist for app-launch actions requested by the GRAVIS WebView. */
public final class AndroidActionPolicy {
    private AndroidActionPolicy() {}

    public static String labelForPackage(String packageName) {
        if (packageName == null) return null;
        switch (packageName) {
            case "com.samsung.android.dialer":
            case "com.google.android.dialer":
                return "טלפון";
            case "com.samsung.android.messaging":
            case "com.google.android.apps.messaging":
                return "הודעות";
            case "com.whatsapp":
                return "WhatsApp";
            case "com.google.android.calendar":
            case "com.samsung.android.calendar":
                return "יומן";
            case "com.google.android.apps.maps":
                return "מפות";
            case "com.android.settings":
            case "com.samsung.android.settings":
                return "הגדרות";
            default:
                return null;
        }
    }

    public static boolean isAllowed(String packageName) {
        return labelForPackage(packageName) != null;
    }

    /** Accepts ordinary international/national dial strings, not arbitrary URI schemes. */
    public static boolean isValidPhoneNumber(String phone) {
        if (phone == null) return false;
        String value = phone.trim();
        if (value.length() < 3 || value.length() > 25) return false;
        if (!value.matches("[+0-9(). \\-]+")) return false;
        int digits = value.replaceAll("[^0-9]", "").length();
        return digits >= 3 && digits <= 20;
    }

    public static boolean isValidSmsBody(String body) {
        return body != null && !body.trim().isEmpty() && body.length() <= 2000;
    }

    public static boolean isValidCalendarTitle(String title) {
        return title != null && !title.trim().isEmpty() && title.trim().length() <= 120;
    }
}
