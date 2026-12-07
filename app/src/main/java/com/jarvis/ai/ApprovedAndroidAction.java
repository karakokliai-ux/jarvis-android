package com.jarvis.ai;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Immutable, allowlisted Android actions that are safe to hand off to the user.
 * SMS actions only open a prefilled composer; they never send a message.
 * Call actions only open the dialer; they never place a call.
 */
public final class ApprovedAndroidAction {
    public enum Type { OPEN_DIALER, COMPOSE_SMS }

    public final Type type;
    public final String destination;
    public final String message;
    public final String actionId;
    public final String description;

    private ApprovedAndroidAction(Type type, String destination, String message) {
        this.type = type;
        this.destination = destination;
        this.message = message;
        this.actionId = digest(type.name() + "\n" + destination + "\n" + message);
        this.description = type == Type.OPEN_DIALER
            ? "פתיחת חייגן למספר " + destination
            : "פתיחת טיוטת SMS למספר " + destination + " עם התוכן: " + message;
    }

    public static ApprovedAndroidAction openDialer(String phoneNumber) {
        return new ApprovedAndroidAction(Type.OPEN_DIALER, validatePhone(phoneNumber), "");
    }

    public static ApprovedAndroidAction composeSms(String phoneNumber, String message) {
        String phone = validatePhone(phoneNumber);
        if (message == null || message.trim().isEmpty() || message.length() > 1000) {
            throw new IllegalArgumentException("SMS text must contain 1 to 1000 characters");
        }
        return new ApprovedAndroidAction(Type.COMPOSE_SMS, phone, message);
    }

    private static String validatePhone(String value) {
        if (value == null) throw new IllegalArgumentException("Phone number is required");
        String phone = value.trim();
        if (phone.length() < 3 || phone.length() > 32 ||
            !phone.matches("[+0-9*#(),; \\-]+")) {
            throw new IllegalArgumentException("Invalid phone number");
        }
        return phone;
    }

    private static String digest(String value) {
        try {
            byte[] bytes = MessageDigest.getInstance("SHA-256")
                .digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder result = new StringBuilder();
            for (byte item : bytes) result.append(String.format("%02x", item));
            return result.toString();
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException("SHA-256 is unavailable", impossible);
        }
    }
}
