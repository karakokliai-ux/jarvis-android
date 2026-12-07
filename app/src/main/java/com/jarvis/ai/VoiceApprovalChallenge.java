package com.jarvis.ai;

import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.Locale;

/** Fresh spoken challenge to confirm intent; deliberately not a speaker-authentication system. */
public final class VoiceApprovalChallenge {
    private static final String[][] WORDS = {
        {"ארז", "ברוש", "דקל", "זית", "אורן", "אלה"},
        {"כחול", "ירוק", "כסף", "זהב", "לבן", "סגול"}
    };

    private VoiceApprovalChallenge() {}

    public static String create(SecureRandom random) {
        if (random == null) throw new IllegalArgumentException("SecureRandom is required");
        return WORDS[0][random.nextInt(WORDS[0].length)] + " " +
            WORDS[1][random.nextInt(WORDS[1].length)];
    }

    public static boolean matches(String expected, String spoken) {
        return expected != null && spoken != null &&
            normalize(expected).equals(normalize(spoken));
    }

    private static String normalize(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFKC)
            .toLowerCase(Locale.ROOT)
            .replaceAll("[^\\p{L}\\p{N}]+", " ")
            .trim()
            .replaceAll("\\s+", " ");
    }
}
