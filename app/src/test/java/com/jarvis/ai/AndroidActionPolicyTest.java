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
    public void validatesPhoneNumbersWithoutAllowingUriInjection() {
        assertTrue(AndroidActionPolicy.isValidPhoneNumber("+972 50-123-4567"));
        assertTrue(AndroidActionPolicy.isValidPhoneNumber("(03) 555-1234"));
        assertFalse(AndroidActionPolicy.isValidPhoneNumber("smsto:123"));
        assertFalse(AndroidActionPolicy.isValidPhoneNumber("tel:123"));
        assertFalse(AndroidActionPolicy.isValidPhoneNumber("12"));
        assertFalse(AndroidActionPolicy.isValidPhoneNumber(null));
    }

    @Test
    public void validatesSmsBodyAndCalendarTitle() {
        assertTrue(AndroidActionPolicy.isValidSmsBody("שלום"));
        assertFalse(AndroidActionPolicy.isValidSmsBody("  "));
        assertTrue(AndroidActionPolicy.isValidSmsBody(new String(new char[350]).replace((char) 0, 'x')));
        assertFalse(AndroidActionPolicy.isValidSmsBody(new String(new char[351]).replace((char) 0, 'x')));
        assertTrue(AndroidActionPolicy.isValidCalendarTitle("פגישה"));
        assertFalse(AndroidActionPolicy.isValidCalendarTitle(" "));
        assertFalse(AndroidActionPolicy.isValidCalendarTitle(new String(new char[121]).replace((char) 0, 'x')));
    }

    @Test
    public void returnsSafeDisplayLabels() {
        assertEquals("טלפון", AndroidActionPolicy.labelForPackage("com.google.android.dialer"));
        assertEquals("WhatsApp", AndroidActionPolicy.labelForPackage("com.whatsapp"));
        assertNull(AndroidActionPolicy.labelForPackage("com.example.app"));
    }
}
