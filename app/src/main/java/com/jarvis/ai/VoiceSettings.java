package com.jarvis.ai;

/** Safe, bounded settings for the on-device Android text-to-speech engine. */
final class VoiceSettings {
    static final float DEFAULT_SPEED = 0.92f;
    static final float DEFAULT_PITCH = 0.72f;

    private VoiceSettings() { }

    static float clampSpeed(float value) {
        if (Float.isNaN(value) || Float.isInfinite(value)) return DEFAULT_SPEED;
        return Math.max(0.70f, Math.min(1.20f, value));
    }

    static float clampPitch(float value) {
        if (Float.isNaN(value) || Float.isInfinite(value)) return DEFAULT_PITCH;
        return Math.max(0.55f, Math.min(1.20f, value));
    }
}
