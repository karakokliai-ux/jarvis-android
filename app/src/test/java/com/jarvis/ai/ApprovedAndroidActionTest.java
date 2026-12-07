package com.jarvis.ai;

import org.junit.Test;
import static org.junit.Assert.*;

public class ApprovedAndroidActionTest {
    @Test
    public void smsActionIdBindsRecipientAndExactMessage() {
        ApprovedAndroidAction first = ApprovedAndroidAction.composeSms("0501234567", "שלום");
        ApprovedAndroidAction same = ApprovedAndroidAction.composeSms("0501234567", "שלום");
        ApprovedAndroidAction changedText = ApprovedAndroidAction.composeSms("0501234567", "שלום!");
        ApprovedAndroidAction changedRecipient = ApprovedAndroidAction.composeSms("0501234568", "שלום");

        assertEquals(first.actionId, same.actionId);
        assertNotEquals(first.actionId, changedText.actionId);
        assertNotEquals(first.actionId, changedRecipient.actionId);
    }

    @Test
    public void dialerAndSmsAreDifferentActions() {
        ApprovedAndroidAction dialer = ApprovedAndroidAction.openDialer("0501234567");
        ApprovedAndroidAction sms = ApprovedAndroidAction.composeSms("0501234567", "היי");

        assertNotEquals(dialer.actionId, sms.actionId);
        assertEquals(ApprovedAndroidAction.Type.OPEN_DIALER, dialer.type);
        assertEquals(ApprovedAndroidAction.Type.COMPOSE_SMS, sms.type);
    }

    @Test
    public void acceptsMaximumSmsBodyAndBindsItToApprovalDescription() {
        String body = new String(new char[1000]).replace('\0', 'x');
        ApprovedAndroidAction action = ApprovedAndroidAction.composeSms("0501234567", body);
        assertTrue(action.description.contains(body));
        assertEquals(64, action.actionId.length());
    }

    @Test(expected = IllegalArgumentException.class)
    public void rejectsInvalidPhoneNumber() {
        ApprovedAndroidAction.openDialer("05012abc");
    }

    @Test(expected = IllegalArgumentException.class)
    public void rejectsEmptySmsBody() {
        ApprovedAndroidAction.composeSms("0501234567", "  ");
    }

    @Test(expected = IllegalArgumentException.class)
    public void rejectsOversizedSmsBody() {
        ApprovedAndroidAction.composeSms("0501234567", new String(new char[1001]).replace('\0', 'x'));
    }
}
