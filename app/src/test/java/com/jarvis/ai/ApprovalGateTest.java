package com.jarvis.ai;

import org.junit.Test;

import static org.junit.Assert.*;

public class ApprovalGateTest {
    @Test
    public void consumesApprovalOnlyOnce() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("שליחת הודעה", 1_000L);

        assertTrue(gate.consume(request.requestId, "מאשר", 1_001L));
        assertFalse(gate.consume(request.requestId, "מאשר", 1_002L));
    }

    @Test
    public void rejectsWrongConfirmationWithoutConsumingRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("ביצוע פעולה", 1_000L);

        assertFalse(gate.consume(request.requestId, "כן", 1_001L));
        assertTrue(gate.consume(request.requestId, "מאשר", 1_002L));
    }

    @Test
    public void expiresAtExactDeadline() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("פעולה", 1_000L);

        assertFalse(gate.consume(request.requestId, "מאשר", request.expiresAtMillis));
    }

    @Test
    public void cancellationInvalidatesRequest() {
        ApprovalGate gate = new ApprovalGate();
        ApprovalGate.PendingApproval request = gate.request("פעולה", 1_000L);

        gate.cancel(request.requestId);

        assertFalse(gate.consume(request.requestId, "מאשר", 1_001L));
    }

    @Test(expected = IllegalArgumentException.class)
    public void rejectsEmptyActionDescription() {
        new ApprovalGate().request("  ", 1_000L);
    }
}
