package com.jarvis.ai;

import org.junit.Test;

import static org.junit.Assert.*;

public class ApprovalGateTest {
    @Test
    public void consumesApprovalOnlyOnceForMatchingAction() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("sms:42", "שליחת הודעה", 1_000L);

        assertTrue(gate.consume(request.requestId, "sms:42", "מאשר", 1_001L));
        assertFalse(gate.consume(request.requestId, "sms:42", "מאשר", 1_002L));
    }

    @Test
    public void rejectsDifferentActionEvenWhenConfirmationIsCorrect() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("sms:42", "שליחת הודעה", 1_000L);

        assertFalse(gate.consume(request.requestId, "sms:99", "מאשר", 1_001L));
        assertFalse(gate.consume(request.requestId, "sms:42", "מאשר", 1_002L));
    }

    @Test
    public void rejectsWrongConfirmationWithoutConsumingRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("call:123", "ביצוע שיחה", 1_000L);

        assertFalse(gate.consume(request.requestId, "call:123", "כן", 1_001L));
        assertTrue(gate.consume(request.requestId, "call:123", "מאשר", 1_002L));
    }

    @Test
    public void expiresAtExactDeadline() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:1", "פעולה", 1_000L);

        assertFalse(gate.consume(request.requestId, "action:1", "מאשר", request.expiresAtMillis));
    }

    @Test
    public void cancellationInvalidatesRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("action:1", "פעולה", 1_000L);

        gate.cancel(request.requestId);

        assertFalse(gate.consume(request.requestId, "action:1", "מאשר", 1_001L));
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
