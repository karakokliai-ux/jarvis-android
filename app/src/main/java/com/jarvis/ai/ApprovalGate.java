package com.jarvis.ai;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Map;

/**
 * In-memory, action-bound approval gate.
 * Owner authentication is supplied only by the trusted Android biometric callback.
 * This class does not execute actions or survive process death.
 */
public final class ApprovalGate {
    private static final long DEFAULT_TTL_MS = 60_000L;
    private static final int MAX_PENDING_APPROVALS = 10;
    private static final int MAX_DESCRIPTION_LENGTH = 1500;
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

    public synchronized PendingApproval request(String actionId, String actionDescription, long nowElapsedMillis) {
        if (actionId == null || actionId.trim().isEmpty() || actionId.length() > 100) {
            throw new IllegalArgumentException("A valid action ID is required");
        }
        if (actionDescription == null || actionDescription.trim().isEmpty() ||
            actionDescription.length() > MAX_DESCRIPTION_LENGTH) {
            throw new IllegalArgumentException("A valid action description is required");
        }
        clearExpired(nowElapsedMillis);
        if (pending.size() >= MAX_PENDING_APPROVALS) {
            throw new IllegalStateException("Too many pending approval requests");
        }
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        StringBuilder id = new StringBuilder();
        for (byte value : bytes) id.append(String.format("%02x", value));
        long expiresAt = nowElapsedMillis > Long.MAX_VALUE - DEFAULT_TTL_MS
            ? Long.MAX_VALUE : nowElapsedMillis + DEFAULT_TTL_MS;
        PendingApproval request = new PendingApproval(
            id.toString(), actionId.trim(), actionDescription.trim(), expiresAt);
        pending.put(request.requestId, request);
        return request;
    }

    /**
     * Consume only after the AndroidX BiometricPrompt reports authentication success.
     * The request is action-bound, time-limited, and single-use.
     */
    public synchronized boolean consume(String requestId, String actionId,
                                        boolean ownerAuthenticated, long nowElapsedMillis) {
        PendingApproval request = pending.get(requestId);
        if (request == null) return false;
        if (nowElapsedMillis >= request.expiresAtMillis ||
            actionId == null || !request.actionId.equals(actionId) ||
            !ownerAuthenticated) {
            pending.remove(requestId);
            return false;
        }
        pending.remove(requestId);
        return true;
    }

    public synchronized void cancel(String requestId) { pending.remove(requestId); }

    public synchronized void clearExpired(long nowElapsedMillis) {
        pending.entrySet().removeIf(entry -> nowElapsedMillis >= entry.getValue().expiresAtMillis);
    }

    /** Invalidate every outstanding request when the owning activity is destroyed. */
    public synchronized void clearAll() { pending.clear(); }
}
