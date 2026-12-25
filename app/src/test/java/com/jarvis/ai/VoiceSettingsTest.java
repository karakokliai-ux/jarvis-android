package com.jarvis.ai;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

public class VoiceSettingsTest {
    @Test
    public void clampsSpeedToSupportedRange() {
        assertEquals(0.70f, VoiceSettings.clampSpeed(0.1f), 0.0001f);
        assertEquals(1.20f, VoiceSettings.clampSpeed(2.0f), 0.0001f);
        assertEquals(1.0f, VoiceSettings.clampSpeed(1.0f), 0.0001f);
    }

    @Test
    public void clampsPitchToSupportedRange() {
        assertEquals(0.55f, VoiceSettings.clampPitch(0.1f), 0.0001f);
        assertEquals(1.20f, VoiceSettings.clampPitch(2.0f), 0.0001f);
        assertEquals(0.72f, VoiceSettings.clampPitch(0.72f), 0.0001f);
    }

    @Test
    public void restoresDefaultsForNonFiniteValues() {
        assertEquals(VoiceSettings.DEFAULT_SPEED, VoiceSettings.clampSpeed(Float.NaN), 0.0001f);
        assertEquals(VoiceSettings.DEFAULT_SPEED, VoiceSettings.clampSpeed(Float.POSITIVE_INFINITY), 0.0001f);
        assertEquals(VoiceSettings.DEFAULT_PITCH, VoiceSettings.clampPitch(Float.NaN), 0.0001f);
        assertEquals(VoiceSettings.DEFAULT_PITCH, VoiceSettings.clampPitch(Float.NEGATIVE_INFINITY), 0.0001f);
    }
}
