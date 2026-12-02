package com.schemathesis.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;

/** AES-GCM protection for environment values; the key exists only in the server environment. */
@Component
public class EnvironmentCipher {
    private final SecretKeySpec key;
    private final SecureRandom random = new SecureRandom();

    public EnvironmentCipher(@Value("${APP_ENV_SECRET_KEY:}") String encodedKey) {
        if (encodedKey == null || encodedKey.isBlank()) { key = null; return; }
        byte[] bytes = Base64.getDecoder().decode(encodedKey);
        if (bytes.length != 32) throw new IllegalArgumentException("APP_ENV_SECRET_KEY must contain 32 random bytes");
        key = new SecretKeySpec(bytes, "AES");
    }

    public String encrypt(String text) {
        requireKey();
        try {
            byte[] iv = new byte[12]; random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(128, iv));
            byte[] body = cipher.doFinal(text.getBytes(StandardCharsets.UTF_8));
            byte[] result = Arrays.copyOf(iv, iv.length + body.length);
            System.arraycopy(body, 0, result, iv.length, body.length);
            return Base64.getEncoder().encodeToString(result);
        } catch (Exception e) { throw new IllegalStateException("Could not encrypt environment settings", e); }
    }

    public String decrypt(String encoded) {
        requireKey();
        try {
            byte[] input = Base64.getDecoder().decode(encoded);
            if (input.length < 29) throw new IllegalArgumentException("Invalid encrypted environment settings");
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, input, 0, 12));
            return new String(cipher.doFinal(input, 12, input.length - 12), StandardCharsets.UTF_8);
        } catch (Exception e) { throw new IllegalStateException("Could not decrypt environment settings", e); }
    }

    private void requireKey() {
        if (key == null) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
            "Environment encryption key is not configured");
    }
}
