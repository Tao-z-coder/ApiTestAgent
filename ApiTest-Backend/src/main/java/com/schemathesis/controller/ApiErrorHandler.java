package com.schemathesis.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestControllerAdvice
public class ApiErrorHandler {
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidInput(IllegalArgumentException error) {
        String message = error.getMessage();
        boolean knownSchemaError = message != null && (
            message.startsWith("Schema ") || message.startsWith("Invalid schema") ||
            message.startsWith("Invalid OpenAPI") || message.startsWith("OpenAPI") ||
            message.startsWith("Only .json"));

            
        return ResponseEntity.badRequest().body(Map.of("error",
            knownSchemaError ? message.substring(0, Math.min(message.length(), 200)) : "Invalid request data"));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> responseStatus(ResponseStatusException error) {
        String message = error.getReason() != null ? error.getReason() : error.getStatusCode().toString();
        return ResponseEntity.status(error.getStatusCode()).body(Map.of("error", message));
    }
}
