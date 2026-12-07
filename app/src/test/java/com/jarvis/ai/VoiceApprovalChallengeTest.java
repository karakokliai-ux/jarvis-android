package com.jarvis.ai;

import org.junit.Test;
import java.security.SecureRandom;
import static org.junit.Assert.*;

public class VoiceApprovalChallengeTest {
    @Test public void createsTwoWordChallenge() {
        String challenge = VoiceApprovalChallenge.create(new SecureRandom());
        assertEquals(2, challenge.split(" ").length);
    }

    @Test public void acceptsExactSpokenChallenge() {
        assertTrue(VoiceApprovalChallenge.matches("ארז כחול", "ארז כחול"));
        assertTrue(VoiceApprovalChallenge.matches("ארז כחול", " ארז, כחול! "));
    }

    @Test public void rejectsWrongOrMissingChallenge() {
        assertFalse(VoiceApprovalChallenge.matches("ארז כחול", "דקל ירוק"));
        assertFalse(VoiceApprovalChallenge.matches("ארז כחול", ""));
        assertFalse(VoiceApprovalChallenge.matches(null, "ארז כחול"));
        assertFalse(VoiceApprovalChallenge.matches("ארז כחול", null));
    }
}
