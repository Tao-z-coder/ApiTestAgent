package com.schemathesis.service;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class ReproduceServiceTest {
    @Test
    void executesActualRequestAndReturnsResponse() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/inspect", exchange -> {
            String body = exchange.getRequestMethod() + ":" + exchange.getRequestHeaders().getFirst("X-Test-Token");
            byte[] bytes = body.getBytes(java.nio.charset.StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "text/plain");
            exchange.sendResponseHeaders(418, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/inspect";
            var result = new ReproduceService().execute(
                new ReproduceService.Request("GET", url, Map.of("X-Test-Token", "fixture-secret"), null));
            assertEquals(418, result.status());
            assertEquals("GET:fixture-secret", result.body());
            assertTrue(result.headers().containsKey("content-type"));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void rejectsNonHttpUrlsAndUnsupportedMethods() {
        var service = new ReproduceService();
        assertThrows(IllegalArgumentException.class,
            () -> service.execute(new ReproduceService.Request("GET", "file:///etc/passwd", Map.of(), null)));
        assertThrows(IllegalArgumentException.class,
            () -> service.execute(new ReproduceService.Request("CONNECT", "http://127.0.0.1:1", Map.of(), null)));
    }
}
