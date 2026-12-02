package com.schemathesis.service;

import org.junit.jupiter.api.Test;

import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class EnvironmentCipherTest {
    @Test
    void encryptsWithFreshIvAndRejectsTampering() {
        byte[] key = new byte[32];
        for (int i = 0; i < key.length; i++) key[i] = (byte) (i + 1);
        EnvironmentCipher cipher = new EnvironmentCipher(Base64.getEncoder().encodeToString(key));
        String value = "Bearer test-only-value";
        String first = cipher.encrypt(value);
        String second = cipher.encrypt(value);
        assertNotEquals(first, second);
        assertFalse(first.contains(value));
        assertEquals(value, cipher.decrypt(first));
        byte[] damaged = Base64.getDecoder().decode(first);
        damaged[damaged.length - 1] ^= 1;
        assertThrows(IllegalStateException.class, () -> cipher.decrypt(Base64.getEncoder().encodeToString(damaged)));
    }
}
