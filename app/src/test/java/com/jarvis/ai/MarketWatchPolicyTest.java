package com.jarvis.ai;

import org.junit.Test;
import static org.junit.Assert.*;

public class MarketWatchPolicyTest {
    @Test public void acceptsCommonUsAndTaseStyleSymbols() {
        assertTrue(MarketWatchPolicy.isValidSymbol("AAPL"));
        assertTrue(MarketWatchPolicy.isValidSymbol("BRK.B"));
        assertFalse(MarketWatchPolicy.isValidSymbol("TEVA.TA"));
    }
    @Test public void rejectsInvalidSymbolsAndThresholds() {
        assertFalse(MarketWatchPolicy.isValidSymbol("AAPL/BUY"));
        assertFalse(MarketWatchPolicy.isValidSymbol(""));
        assertFalse(MarketWatchPolicy.isValidThreshold(0));
        assertFalse(MarketWatchPolicy.isValidThreshold(Double.NaN));
        assertFalse(MarketWatchPolicy.isValidThreshold(Double.POSITIVE_INFINITY));
    }
    @Test public void detectsBothAlertDirectionsAtInclusiveThreshold() {
        assertTrue(MarketWatchPolicy.isTriggered("below", 100, 100));
        assertTrue(MarketWatchPolicy.isTriggered("below", 95, 100));
        assertFalse(MarketWatchPolicy.isTriggered("below", 105, 100));
        assertTrue(MarketWatchPolicy.isTriggered("above", 100, 100));
        assertTrue(MarketWatchPolicy.isTriggered("above", 105, 100));
        assertFalse(MarketWatchPolicy.isTriggered("above", 95, 100));
    }
    @Test public void oscillationAroundTargetDoesNotRearm() {
        assertFalse(MarketWatchPolicy.shouldRearm("above", 99.9, 100));
        assertTrue(MarketWatchPolicy.shouldRearm("above", 99.4, 100));
        assertFalse(MarketWatchPolicy.shouldRearm("below", 100.1, 100));
        assertTrue(MarketWatchPolicy.shouldRearm("below", 100.6, 100));
    }
    @Test public void cooldownBlocksRepeatAlerts() {
        long now = 100000000L;
        assertTrue(MarketWatchPolicy.shouldAlert("above", 101, 100, false, 0, now));
        assertFalse(MarketWatchPolicy.shouldAlert("above", 101, 100, false, now - 60000, now));
        assertTrue(MarketWatchPolicy.shouldAlert("above", 101, 100, false, now - MarketWatchPolicy.ALERT_COOLDOWN_MS, now));
        assertFalse(MarketWatchPolicy.shouldAlert("above", 101, 100, true, 0, now));
    }
}
