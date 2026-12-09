package com.jarvis.ai;

import org.junit.Test;

import static org.junit.Assert.*;

public class ApprovalGateTest {
    @Test
    public void consumesApprovalOnlyOnceForMatchingAction() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("sms:42", "שליחת הודעה", 1_000L);

        assertTrue(gate.consume(request.requestId, "sms:42", "שליחת הודעה", "מאשר", 1_001L));
        assertFalse(gate.consume(request.requestId, "sms:42", "שליחת הודעה", "מאשר", 1_002L));
    }

    @Test
    public void rejectsDifferentActionEvenWhenConfirmationIsCorrect() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("sms:42", "שליחת הודעה", 1_000L);

        assertFalse(gate.consume(request.requestId, "sms:99", "שליחת הודעה", "מאשר", 1_001L));
        assertFalse(gate.consume(request.requestId, "sms:42", "שליחת הודעה", "מאשר", 1_002L));
    }

    @Test
    public void rejectsChangedActionDescription() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("sms:42", "שליחת הודעה", 1_000L);

        assertFalse(gate.consume(request.requestId, "sms:42", "שינוי פרטי פעולה", "מאשר", 1_001L));
        assertFalse(gate.consume(request.requestId, "sms:42", "שליחת הודעה", "מאשר", 1_002L));
    }

    @Test
    public void wrongConfirmationBurnsOneTimeRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("call:123", "ביצוע שיחה", 1_000L);

        assertFalse(gate.consume(request.requestId, "call:123", "ביצוע שיחה", "כן", 1_001L));
        assertFalse(gate.consume(request.requestId, "call:123", "ביצוע שיחה", "מאשר", 1_002L));
    }

    @Test
    public void mismatchedActionBurnsOneTimeRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("call:123", "ביצוע שיחה", 1_000L);

        assertFalse(gate.consume(request.requestId, "call:999", "ביצוע שיחה", "מאשר", 1_001L));
        assertFalse(gate.consume(request.requestId, "call:123", "ביצוע שיחה", "מאשר", 1_002L));
    }

    @Test(expected = IllegalArgumentException.class)
    public void rejectsTimestampThatWouldOverflowExpiry() {
        new ApprovalGate().request("action:1", "פעולה", Long.MAX_VALUE);
    }

    @Test
    public void rejectsApprovalTimestampBeforeRequestCreation() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:clock", "פעולה", 5_000L);

        assertFalse(gate.consume(request.requestId, "action:clock", "פעולה", "מאשר", 4_999L));
        assertFalse(gate.consume(request.requestId, "action:clock", "פעולה", "מאשר", 5_001L));
    }

    @Test
    public void expiresAtExactDeadline() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:1", "פעולה", 1_000L);

        assertFalse(gate.consume(request.requestId, "action:1", "פעולה", "מאשר", request.expiresAtMillis));
    }

    @Test
    public void cancellationInvalidatesRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:1", "פעולה", 1_000L);

        gate.cancel(request.requestId);

        assertFalse(gate.consume(request.requestId, "action:1", "פעולה", "מאשר", 1_001L));
    }

    @Test
    public void expiredRequestsAreRemovedBeforeNewRequestsAreAdded() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval first = gate.request("action:old", "פעולה ישנה", 1_000L);

        ApprovalGate.PendingApproval next = gate.request("action:new", "פעולה חדשה", first.expiresAtMillis);

        assertNotNull(next);
        assertFalse(gate.consume(first.requestId, "action:old", "פעולה ישנה", "מאשר", first.expiresAtMillis));
        assertTrue(gate.consume(next.requestId, "action:new", "פעולה חדשה", "מאשר", first.expiresAtMillis + 1));
    }

    @Test
    public void refusesMoreThanTenLivePendingApprovals() {
        ApprovalGate gate = new ApprovalGate();
        for (int i = 0; i < 10; i++) {
            gate.request("action:" + i, "פעולה " + i, 1_000L);
        }
        try {
            gate.request("action:overflow", "פעולה עודפת", 1_001L);
            fail("Expected pending approval limit to be enforced");
        } catch (IllegalStateException expected) {
            assertEquals("Too many pending approval requests", expected.getMessage());
        }
    }

    @Test
    public void clearAllInvalidatesEveryOutstandingRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval first = gate.request("action:1", "פעולה 1", 1_000L);
        ApprovalGate.PendingApproval second = gate.request("action:2", "פעולה 2", 1_000L);

        gate.clearAll();

        assertFalse(gate.consume(first.requestId, "action:1", "פעולה 1", "מאשר", 1_001L));
        assertFalse(gate.consume(second.requestId, "action:2", "פעולה 2", "מאשר", 1_001L));
    }

    @Test(expected = IllegalArgumentException.class)
    public void rejectsEmptyActionId() {
        new ApprovalGate().request(" ", "פעולה", 1_000L);
    }

    @Test(expected = IllegalArgumentException.class)
    public void rejectsEmptyActionDescription() {
        new ApprovalGate().request("action:1", "  ", 1_000L);
    }
}
