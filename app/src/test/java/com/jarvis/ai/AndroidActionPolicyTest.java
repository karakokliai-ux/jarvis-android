package com.jarvis.ai;

import org.junit.Test;
import static org.junit.Assert.*;

public class AndroidActionPolicyTest {
    @Test
    public void allowsOnlyExplicitlySupportedPackages() {
        assertTrue(AndroidActionPolicy.isAllowed("com.samsung.android.dialer"));
        assertTrue(AndroidActionPolicy.isAllowed("com.whatsapp"));
        assertTrue(AndroidActionPolicy.isAllowed("com.google.android.apps.maps"));
    }

    @Test
    public void rejectsUnknownOrNullPackages() {
        assertFalse(AndroidActionPolicy.isAllowed("com.example.malicious"));
        assertFalse(AndroidActionPolicy.isAllowed(null));
    }

    @Test
    public void returnsSafeDisplayLabels() {
        assertEquals("טלפון", AndroidActionPolicy.labelForPackage("com.google.android.dialer"));
        assertEquals("WhatsApp", AndroidActionPolicy.labelForPackage("com.whatsapp"));
        assertNull(AndroidActionPolicy.labelForPackage("com.example.app"));
    }
}
