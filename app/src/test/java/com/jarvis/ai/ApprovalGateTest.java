package com.jarvis.ai;

import org.junit.Test;

import static org.junit.Assert.*;

public class ApprovalGateTest {
    @Test
    public void consumesApprovalOnlyOnceForMatchingAuthenticatedAction() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("sms:42", "הכנת הודעה", 1_000L);

        assertTrue(gate.consume(request.requestId, "sms:42", true, 1_001L));
        assertFalse(gate.consume(request.requestId, "sms:42", true, 1_002L));
    }

    @Test
    public void rejectsDifferentActionAndInvalidatesRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("sms:42", "הכנת הודעה", 1_000L);

        assertFalse(gate.consume(request.requestId, "sms:99", true, 1_001L));
        assertFalse(gate.consume(request.requestId, "sms:42", true, 1_002L));
    }

    @Test
    public void rejectsUnauthenticatedAttemptAndInvalidatesRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("call:123", "פתיחת חייגן", 1_000L);

        assertFalse(gate.consume(request.requestId, "call:123", false, 1_001L));
        assertFalse(gate.consume(request.requestId, "call:123", true, 1_002L));
    }

    @Test
    public void expiresAtExactDeadline() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:1", "פעולה", 1_000L);

        assertFalse(gate.consume(request.requestId, "action:1", true, request.expiresAtMillis));
    }

    @Test
    public void cancellationInvalidatesRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:1", "פעולה", 1_000L);

        gate.cancel(request.requestId);

        assertFalse(gate.consume(request.requestId, "action:1", true, 1_001L));
    }

    @Test
    public void expiredRequestsAreRemovedBeforeNewRequestsAreAdded() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval first = gate.request("action:old", "פעולה ישנה", 1_000L);

        ApprovalGate.PendingApproval next = gate.request("action:new", "פעולה חדשה", first.expiresAtMillis);

        assertNotNull(next);
        assertFalse(gate.consume(first.requestId, "action:old", true, first.expiresAtMillis));
        assertTrue(gate.consume(next.requestId, "action:new", true, first.expiresAtMillis + 1));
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

        assertFalse(gate.consume(first.requestId, "action:1", true, 1_001L));
        assertFalse(gate.consume(second.requestId, "action:2", true, 1_001L));
    }

    @Test
    public void expiryDoesNotOverflowAtMaximumTimestamp() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:max", "פעולה", Long.MAX_VALUE - 5L);

        assertEquals(Long.MAX_VALUE, request.expiresAtMillis);
        assertFalse(gate.consume(request.requestId, "action:max", true, Long.MAX_VALUE));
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
