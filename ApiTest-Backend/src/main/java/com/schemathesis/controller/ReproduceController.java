package com.schemathesis.controller;

import com.schemathesis.service.ReproduceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/reproduce")
@RequiredArgsConstructor
public class ReproduceController {
    private final ReproduceService service;

    @PostMapping
    public ReproduceService.Result reproduce(@RequestBody ReproduceService.Request request) {
        return service.execute(request);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalidRequest(IllegalArgumentException e) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", e.getMessage()));
    }
}
