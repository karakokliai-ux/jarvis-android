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
    private static final int MAX_PENDING_APPROVALS = 10;
    private final SecureRandom random = new SecureRandom();
    private final Map<String, PendingApproval> pending = new HashMap<>();

    public static final class PendingApproval {
        public final String requestId;
        public final String actionId;
        public final String actionDescription;
        public final long expiresAtMillis;

        private PendingApproval(String requestId, String actionId,
                                String actionDescription, long expiresAtMillis) {
            this.requestId = requestId;
            this.actionId = actionId;
            this.actionDescription = actionDescription;
            this.expiresAtMillis = expiresAtMillis;
        }
    }

    public synchronized PendingApproval request(String actionId, String actionDescription, long nowMillis) {
        if (actionId == null || actionId.trim().isEmpty() || actionId.length() > 100) {
            throw new IllegalArgumentException("A valid action ID is required");
        }
        if (actionDescription == null || actionDescription.trim().isEmpty() ||
            actionDescription.length() > 500) {
            throw new IllegalArgumentException("A valid action description is required");
        }
        clearExpired(nowMillis);
        if (pending.size() >= MAX_PENDING_APPROVALS) {
            throw new IllegalStateException("Too many pending approval requests");
        }
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        StringBuilder id = new StringBuilder();
        for (byte value : bytes) id.append(String.format("%02x", value));
        PendingApproval request = new PendingApproval(
            id.toString(), actionId.trim(), actionDescription.trim(), nowMillis + DEFAULT_TTL_MS);
        pending.put(request.requestId, request);
        return request;
    }

    private synchronized boolean approve(String requestId, String actionId,
                                        String actionDescription, String typedConfirmation,
                                        long nowMillis) {
        PendingApproval request = pending.get(requestId);
        if (request == null || nowMillis >= request.expiresAtMillis ||
            actionId == null || !request.actionId.equals(actionId) ||
            actionDescription == null ||
            !request.actionDescription.equals(actionDescription.trim())) {
            pending.remove(requestId);
            return false;
        }
        return "מאשר".equals(typedConfirmation);
    }

    /** Validate the exact action and confirmation, then consume this request exactly once. */
    public synchronized boolean consume(String requestId, String actionId,
                                        String actionDescription, String typedConfirmation,
                                        long nowMillis) {
        if (!approve(requestId, actionId, actionDescription, typedConfirmation, nowMillis)) return false;
        pending.remove(requestId);
        return true;
    }

    public synchronized void cancel(String requestId) { pending.remove(requestId); }

    public synchronized void clearExpired(long nowMillis) {
        pending.entrySet().removeIf(entry -> nowMillis >= entry.getValue().expiresAtMillis);
    }

    /** Invalidate every outstanding request when the owning activity is destroyed. */
    public synchronized void clearAll() { pending.clear(); }
}
