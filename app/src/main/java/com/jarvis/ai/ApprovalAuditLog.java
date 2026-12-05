package com.jarvis.ai;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.MessageDigest;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Encrypted, append-only local audit events.
 * Action identifiers are hashed; descriptions and spoken content are never stored.
 */
public final class ApprovalAuditLog {
    private static final String KEY_ALIAS = "gravis_approval_audit_v1";
    private static final String FILE_NAME = "approval_audit.enc";
    private static final int GCM_TAG_BITS = 128;

    private ApprovalAuditLog() {}

    public static synchronized void append(Context context, String actionId, String outcome)
            throws Exception {
        if (context == null || actionId == null || outcome == null) {
            throw new IllegalArgumentException("Audit event fields are required");
        }
        JSONObject event = new JSONObject();
        event.put("timestampUtcMillis", System.currentTimeMillis());
        event.put("actionHash", sha256(actionId));
        event.put("outcome", outcome);

        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
        byte[] iv = cipher.getIV();
        byte[] encrypted = cipher.doFinal(event.toString().getBytes(StandardCharsets.UTF_8));
        byte[] record = new byte[iv.length + encrypted.length];
        System.arraycopy(iv, 0, record, 0, iv.length);
        System.arraycopy(encrypted, 0, record, iv.length, encrypted.length);

        File file = new File(context.getNoBackupFilesDir(), FILE_NAME);
        try (FileOutputStream output = new FileOutputStream(file, true)) {
            output.write(Base64.encode(record, Base64.NO_WRAP));
            output.write('\n');
            output.getFD().sync();
        }
    }

    private static SecretKey getOrCreateKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return ((KeyStore.SecretKeyEntry) keyStore.getEntry(KEY_ALIAS, null)).getSecretKey();
        }
        KeyGenerator generator = KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setKeySize(256)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setRandomizedEncryptionRequired(true)
            .build());
        return generator.generateKey();
    }

    private static String sha256(String value) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256")
            .digest(value.getBytes(StandardCharsets.UTF_8));
        StringBuilder hex = new StringBuilder(digest.length * 2);
        for (byte b : digest) hex.append(String.format("%02x", b & 0xff));
        return hex.toString();
    }
}
