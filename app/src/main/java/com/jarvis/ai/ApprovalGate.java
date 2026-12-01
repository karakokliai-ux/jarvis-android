package com.jarvis.ai;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;

/**
 * In-memory, action-bound confirmation gate.
 * This is a safety foundation only: it does not authenticate the owner,
 * execute Android actions, or survive process death. Callers must fail closed
 * unless a matching request is explicitly approved and consumed once.
 */
public final class ApprovalGate {
    private static final long DEFAULT_TTL_MS = 60_000L;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, PendingApproval> pending = new HashMap<>();

    public static final class PendingApproval {
        public final String requestId;
        public final String actionDescription;
        public final long expiresAtMillis;
        private PendingApproval(String requestId, String actionDescription, long expiresAtMillis) {
            this.requestId = requestId;
            this.actionDescription = actionDescription;
            this.expiresAtMillis = expiresAtMillis;
        }
    }

    public synchronized PendingApproval request(String actionDescription, long nowMillis) {
        if (actionDescription == null || actionDescription.trim().isEmpty()) {
            throw new IllegalArgumentException("Action description is required");
        }
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        StringBuilder id = new StringBuilder();
        for (byte value : bytes) id.append(String.format("%02x", value));
        PendingApproval request = new PendingApproval(id.toString(), actionDescription.trim(), nowMillis + DEFAULT_TTL_MS);
        pending.put(request.requestId, request);
        return request;
    }

    public synchronized boolean approve(String requestId, String typedConfirmation, long nowMillis) {
        PendingApproval request = pending.get(requestId);
        if (request == null || nowMillis > request.expiresAtMillis) {
            pending.remove(requestId);
            return false;
        }
        return "מאשר".equals(typedConfirmation);
    }

    /** Consume a previously approved request exactly once, immediately before action execution. */
    public synchronized boolean consume(String requestId, String typedConfirmation, long nowMillis) {
        if (!approve(requestId, typedConfirmation, nowMillis)) return false;
        pending.remove(requestId);
        return true;
    }

    public synchronized void cancel(String requestId) { pending.remove(requestId); }

    public synchronized void clearExpired(long nowMillis) {
        pending.entrySet().removeIf(entry -> nowMillis > entry.getValue().expiresAtMillis);
    }
}
