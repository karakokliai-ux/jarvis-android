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
}
